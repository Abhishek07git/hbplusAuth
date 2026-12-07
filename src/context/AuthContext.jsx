import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";

export const ALLOWED_DOMAIN = "hbplus.fit";
export const RESTRICTED_MESSAGE =
  "Access restricted. Please login using your official domain email.";

export const isAllowedEmail = (email) =>
  typeof email === "string" && email.trim().toLowerCase().endsWith(`@${ALLOWED_DOMAIN}`);

// If the database trigger rejects a non-company account, Supabase sends the
// browser back with ?error_description=... in the URL. Read it once, at load,
// then clean the URL.
function readOAuthError() {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const description = query.get("error_description") || hash.get("error_description");
  if (!description) return null;
  window.history.replaceState({}, document.title, window.location.pathname);
  return /database error|restricted/i.test(description)
    ? RESTRICTED_MESSAGE
    : "Sign-in failed. Please try again.";
}
const initialOAuthError = readOAuthError();

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileFailed, setProfileFailed] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState(initialOAuthError);

  // 1. Session: load once, then listen. Supabase stores & refreshes tokens for us.
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setSessionLoading(false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next); // keep this callback synchronous (no awaited Supabase calls)
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id ?? null;
  const email = session?.user?.email ?? null;
  const isAuthenticated = Boolean(session) && isAllowedEmail(email);

  // 2. Domain validation + profile load whenever the signed-in user changes.
  useEffect(() => {
    if (!session) {
      setProfile(null);
      setProfileFailed(false);
      return;
    }
    if (!isAllowedEmail(email)) {
      setError(RESTRICTED_MESSAGE);
      setProfile(null);
      supabase.auth.signOut(); // kill the session immediately
      return;
    }
    let active = true;
    setProfileFailed(false);
    (async () => {
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("id, email, full_name, avatar_url, role, created_at, last_login_at")
        .eq("id", userId)
        .maybeSingle();
      if (!active) return;
      if (profileError || !data) {
        setProfileFailed(true);
      } else {
        setProfile(data);
        supabase.rpc("touch_last_login");
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    setSigningIn(true);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/login`,
        // `hd` only pre-filters Google's account picker. It is a hint, not security.
        queryParams: { hd: ALLOWED_DOMAIN, prompt: "select_account" },
      },
    });
    if (oauthError) {
      setError("We couldn't start Google sign-in. Please try again.");
      setSigningIn(false);
    }
    // On success the browser leaves the page, so signingIn stays true on purpose.
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setError(null);
  }, []);

  const loading =
    sessionLoading || (isAuthenticated && !profile && !profileFailed);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      role: profile?.role ?? "user",
      isAdmin: profile?.role === "admin",
      isAuthenticated,
      loading,
      signingIn,
      error,
      clearError: () => setError(null),
      signInWithGoogle,
      signOut,
    }),
    [session, profile, isAuthenticated, loading, signingIn, error, signInWithGoogle, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}