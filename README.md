# HB+ Google Auth (React + Supabase)

Google Sign-In restricted to company emails (`@hbplus.fit`), with a protected dashboard, role-based access (Admin / User) and user data stored in Supabase.

## Links

| | |
|---|---|
| **Live demo** | [https://hbplus-app-assignment.netlify.app](https://hbplus-app-assignment.netlify.app) |
| **GitHub repository** | [https://github.com/Abhishek07git/hbplusAuth](https://github.com/Abhishek07git/hbplusAuth) |

> Only `@hbplus.fit` accounts can sign in. Any other account, such as Gmail, sees *"Access restricted. Please login using your official domain email."*

## Table of Contents

1. [Links](#links)
2. [Features](#features)
3. [Tech Stack](#tech-stack)
4. [Project Structure](#project-structure)
5. [Setup Instructions](#setup-instructions)
6. [Authentication Flow](#authentication-flow)
7. [How Domain Restriction Works](#how-domain-restriction-works)
8. [Roles](#roles)
9. [Testing Locally Without a Company Email](#testing-locally-without-a-company-email)
10. [Security Notes](#security-notes)
11. [Deployment](#deployment)
12. [Uploading to GitHub](#uploading-to-github)
13. [Troubleshooting](#troubleshooting)

## Features

- Google Sign-In (OAuth, PKCE flow)
- Domain validation: `@hbplus.fit` is allowed, anything else (e.g. `@gmail.com`) is blocked with
  *"Access restricted. Please login using your official domain email."*
- Protected routes: `/dashboard` cannot be opened without logging in
- Logout
- Loading states while signing in and while the session is checked
- Error handling for failed or rejected logins
- Role-based access (Admin / User)
- User profiles stored in a Supabase database with Row Level Security
- Responsive, minimal UI

## Tech Stack

- React + Vite
- React Router
- Supabase (Auth + Postgres)
- Google OAuth 2.0

## Project Structure

```
hbplus-auth/
├── .env                      # your keys (not committed)
├── .env.example              # template for the keys
├── .gitignore
├── index.html
├── package.json
├── supabase/
│   └── schema.sql            # run once in Supabase SQL Editor
└── src/
    ├── main.jsx              # router + auth provider
    ├── App.jsx               # routes
    ├── index.css             # styles
    ├── lib/
    │   └── supabaseClient.js # Supabase client config
    ├── context/
    │   └── AuthContext.jsx   # session, profile, domain check, sign in/out
    ├── components/
    │   ├── ProtectedRoute.jsx
    │   └── Spinner.jsx
    └── pages/
        ├── Login.jsx
        └── Dashboard.jsx
```

## Setup Instructions

### Prerequisites

- Node.js 18 or newer (`node -v` to check)
- A [Supabase](https://supabase.com) account and project
- A Google account with access to [Google Cloud Console](https://console.cloud.google.com)

### Step 1: Get the code

Clone the repository and install the packages:

```bash
git clone https://github.com/Abhishek07git/hbplusAuth.git
cd hbplusAuth
npm install
```

Then continue with Step 2. (To build it from scratch instead, see below.)

#### Starting from scratch

Create the project and install packages


```bash
npm create vite@latest hbplus-auth -- --template react
cd hbplus-auth
npm install
npm install @supabase/supabase-js react-router-dom
```

Delete `src/App.css` and the `src/assets` folder, then add the project files shown in [Project Structure](#project-structure). In `index.html`, keep `<div id="root"></div>`.

### Step 2: Set up Google OAuth

1. Open Google Cloud Console and create (or select) a project.
2. Go to **APIs & Services → OAuth consent screen**. Choose *External*, fill in the app name and email, and save.
   While the app is in **Testing** mode, add every account you want to sign in with under **Test users**.
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
   - Application type: **Web application**
   - Authorized JavaScript origins: `http://localhost:5173` (add your production URL later)
   - Authorized redirect URIs: `https://YOUR-PROJECT.supabase.co/auth/v1/callback`
4. Copy the **Client ID** and **Client Secret**.

### Step 3: Configure Supabase Auth

1. In Supabase, open **Authentication → Providers → Google**, enable it, and paste the Client ID and Client Secret.
2. Open **Authentication → URL Configuration**:
   - Site URL: `http://localhost:5173`
   - Redirect URLs: `http://localhost:5173/login` (add your production URL too)

### Step 4: Create the database

1. Open Supabase → **SQL Editor**.
2. Paste the full contents of `supabase/schema.sql` and run it. It creates:
   - the `profiles` table with a `role` column
   - Row Level Security policies
   - a trigger that **rejects sign-ups from non-`hbplus.fit` emails**
   - a trigger that creates a profile row for each new user
3. After you have signed in once, make yourself the first admin (change the email):
   ```sql
   update public.profiles set role = 'admin' where email = 'you@hbplus.fit';
   ```

### Step 5: Add environment variables

Copy `.env.example` to `.env` and fill in the values from Supabase → **Project Settings → API**:

```
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

Use only the **anon** key in the frontend. Never use the `service_role` key.

### Step 6: Run the app

```bash
npm run dev
```

Open `http://localhost:5173`. Restart the dev server any time you change `.env`.

## Authentication Flow

```mermaid
sequenceDiagram
    actor U as User
    participant A as React App
    participant S as Supabase Auth
    participant G as Google
    participant D as Database

    U->>A: Opens /dashboard (not logged in)
    A-->>U: Redirect to /login
    U->>A: Clicks "Continue with Google"
    A->>S: signInWithOAuth (PKCE)
    S->>G: Redirect to Google sign-in
    G-->>S: Returns account + email
    S->>D: Create user in auth.users
    D->>D: Trigger checks email domain
    alt Email ends with @hbplus.fit
        D-->>S: User created, profile row added
        S-->>A: Redirect to /login with session
        A->>A: Domain check passes
        A->>D: Load profile (role)
        A-->>U: Redirect to /dashboard
    else Any other domain, e.g. @gmail.com
        D-->>S: Insert rejected
        S-->>A: Redirect with error
        A-->>U: "Access restricted. Please login using your official domain email."
    end
```

In words:

1. A logged-out visitor who opens `/dashboard` is sent to `/login` by `ProtectedRoute`.
2. Clicking **Continue with Google** starts the OAuth flow with PKCE, so no tokens are placed in the URL.
3. Google confirms the account and Supabase receives the email.
4. Supabase tries to create the user. The database trigger checks the email domain here.
5. If the domain is allowed, the session is created and the app loads the user's profile and role.
6. If the domain is not allowed, no user is created and the login page shows the restricted-access error.
7. **Sign out** clears the session and returns the user to `/login`. Going back to `/dashboard` redirects to `/login` again.

## How Domain Restriction Works

The domain rule is enforced in three layers, so removing one does not open a hole.

| Layer | Where | What it does | Can it be bypassed? |
|-------|-------|--------------|---------------------|
| 1. Account picker hint | `AuthContext.jsx` (`hd: "hbplus.fit"`) | Google's account chooser shows company accounts first | Yes. It is only a hint |
| 2. Frontend check | `AuthContext.jsx` (`isAllowedEmail`) | After login, if the email does not end with `@hbplus.fit`, the session is signed out at once and the error is shown | Yes, by someone editing browser code |
| 3. Database trigger | `supabase/schema.sql` (`enforce_allowed_domain`) | Runs before any new user is inserted into `auth.users` and raises an error for other domains | No. It runs on the server |

**Layer 3 is the real security.** A non-company account never gets created, so it cannot get a session or read any data, even if someone tampers with the React code. Layers 1 and 2 exist for a better user experience and as a safety net for users that already existed before the trigger was added.

The key pieces:

```js
// src/context/AuthContext.jsx
export const ALLOWED_DOMAIN = "hbplus.fit";

export const isAllowedEmail = (email) =>
  typeof email === "string" && email.trim().toLowerCase().endsWith(`@${ALLOWED_DOMAIN}`);
```

```sql
-- supabase/schema.sql
if lower(split_part(coalesce(new.email, ''), '@', 2)) <> 'hbplus.fit' then
  raise exception 'Access restricted. Please login using your official domain email.';
end if;
```

Notes:

- Matching is on the exact domain after the `@`, case-insensitive. `name@hbplus.fit` passes. `name@gmail.com` and `name@hbplus.fit.evil.com` do not.
- To allow more than one domain, add them to the `ALLOWED_DOMAIN` check in the frontend and to the trigger's condition in SQL.
- To change the domain, update it in **both** `AuthContext.jsx` and `schema.sql`.
- Users who exist in Supabase from before the trigger was added are still caught by layer 2, but delete them under Authentication → Users to keep things clean.

## Roles

| Role  | Access                                                       |
|-------|--------------------------------------------------------------|
| User  | Dashboard with their own profile                             |
| Admin | Dashboard plus a team table where roles can be changed       |

New users get the `user` role by default. Normal users cannot change their own role because no update policy exists for them. Only admins can update roles.

Protect an admin-only page like this:

```jsx
<Route element={<ProtectedRoute requireRole="admin" />}>
  <Route path="/admin" element={<AdminPage />} />
</Route>
```

## Testing Locally Without a Company Email

**Blocked case:** keep `ALLOWED_DOMAIN = "hbplus.fit"` and sign in with a Gmail account. You should see the error message.

**Allowed case:**

1. In `src/context/AuthContext.jsx` set `ALLOWED_DOMAIN = "gmail.com"`.
2. In the `enforce_allowed_domain` function (`supabase/schema.sql`, or re-run it in the SQL Editor), change `'hbplus.fit'` to `'gmail.com'`.
3. Sign in with Gmail. You should reach the dashboard.

Change both back to `hbplus.fit` before deploying.

### Checklist

- [ ] `/dashboard` while logged out redirects to `/login`
- [ ] Allowed account reaches the dashboard
- [ ] Refresh keeps you logged in
- [ ] Sign out returns to `/login`, and the Back button does not reopen the dashboard
- [ ] Blocked account sees the restricted-access message
- [ ] Blocked account does not appear in Supabase → Authentication → Users
- [ ] A new user gets a row in `profiles` with `role = user`
- [ ] Setting `role = 'admin'` shows the team table

## Security Notes

- PKCE flow: no access tokens appear in the URL.
- Supabase refreshes short-lived access tokens automatically.
- Row Level Security is on: users can read only their own profile, and only admins can read all profiles or change roles.
- Google's `hd` parameter only filters the account picker. The real enforcement is the database trigger.
- Never commit `.env`. It is listed in `.gitignore`.
- Supabase keeps the session in browser storage, so serve the production app with a strict Content-Security-Policy.

## Deployment

Add the two environment variables in your host's settings, and add your production URL to:

- Supabase → Authentication → URL Configuration (Site URL and Redirect URLs)
- Google Cloud → OAuth client → Authorized JavaScript origins

A single-page app needs a rewrite so `/dashboard` and `/login` serve `index.html`.

**Vercel:** create `vercel.json`

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

**Netlify:** create `public/_redirects`

```
/*  /index.html  200
```

## Uploading to GitHub

```bash
git init
git add .
git commit -m "Initial commit: Google auth with Supabase"
git branch -M main
git remote add origin https://github.com/Abhishek07git/hbplusAuth.git
git push -u origin main
```

Before pushing, run `git status` and confirm `.env` is not listed. If you ever committed it by mistake, rotate your Supabase keys.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `redirect_uri_mismatch` from Google | The redirect URI in Google Cloud must be exactly `https://YOUR-PROJECT.supabase.co/auth/v1/callback` |
| Redirected to the wrong page after login | Add the exact URL to Supabase → Redirect URLs |
| Google says "access blocked" | Add your account under *Test users* in the OAuth consent screen |
| Dashboard shows no role or team table | Run `schema.sql` and check that your row exists in `profiles` |
| Allowed account still sees the restricted error | The domain in `AuthContext.jsx` and in the SQL trigger do not match |
| Blank page, "Missing VITE_SUPABASE_URL" | Create `.env` and restart `npm run dev` |
| 404 on refresh in production | Add the SPA rewrite shown above |