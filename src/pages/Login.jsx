import { Navigate, useLocation } from "react-router-dom";
import { useAuth, ALLOWED_DOMAIN } from "../context/AuthContext";
import Spinner from "../components/Spinner";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export default function Login() {
  const { isAuthenticated, loading, signingIn, error, signInWithGoogle } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner fullScreen label="Checking your session…" />;
  if (isAuthenticated) return <Navigate to={location.state?.from?.pathname || "/dashboard"} replace />;

  return (
    <main className="login">
      <aside className="login-brand">
        <div className="logo">HB+</div>
        <p className="login-tagline">One place for everything your team runs on.</p>
      </aside>

      <section className="login-panel">
        <div className="login-card">
          <h1>Sign in</h1>
          <p className="muted">
            Use your <strong>@{ALLOWED_DOMAIN}</strong> Google account to continue.
          </p>

          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}

          <button className="btn-google" onClick={signInWithGoogle} disabled={signingIn} aria-busy={signingIn}>
            {signingIn ? (
              <>
                <span className="spinner spinner-sm" aria-hidden="true" />
                Redirecting to Google…
              </>
            ) : (
              <>
                <GoogleIcon />
                Continue with Google
              </>
            )}
          </button>

          <p className="fineprint">Personal Gmail accounts can't access this app.</p>
        </div>
      </section>
    </main>
  );
}