import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";

const fmt = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

function Team() {
  const [members, setMembers] = useState([]);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let active = true;
    supabase
      .from("profiles")
      .select("id, email, full_name, role, last_login_at")
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) return setState("error");
        setMembers(data);
        setState("ready");
      });
    return () => {
      active = false;
    };
  }, []);

  const setRole = async (id, role) => {
    const { error } = await supabase.from("profiles").update({ role }).eq("id", id);
    if (!error) setMembers((list) => list.map((m) => (m.id === id ? { ...m, role } : m)));
  };

  return (
    <section className="card">
      <h2>Team members</h2>
      {state === "loading" && <p className="muted">Loading team…</p>}
      {state === "error" && <p className="muted">Couldn't load team members.</p>}
      {state === "ready" && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Last sign-in</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>{m.full_name || "—"}</td>
                  <td>{m.email}</td>
                  <td>{fmt(m.last_login_at)}</td>
                  <td>
                    <select value={m.role} onChange={(e) => setRole(m.id, e.target.value)} aria-label={`Role for ${m.email}`}>
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const meta = user?.user_metadata ?? {};
  const name = profile?.full_name || meta.full_name || meta.name || user?.email;
  const avatar = profile?.avatar_url || meta.avatar_url || meta.picture;
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
  };

  return (
    <div className="shell">
      <header className="topbar">
        <div className="logo logo-sm">HB+</div>
        <div className="topbar-right">
          <span className={`badge ${isAdmin ? "badge-admin" : ""}`}>{isAdmin ? "Admin" : "User"}</span>
          <button className="btn-ghost" onClick={handleSignOut} disabled={signingOut}>
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </header>

      <main className="content">
        <h1>Welcome back, {String(name).split(" ")[0]}</h1>
        <p className="muted">You're signed in with your company account.</p>

        <section className="card profile">
          {avatar ? (
            <img className="avatar" src={avatar} alt="" referrerPolicy="no-referrer" />
          ) : (
            <div className="avatar avatar-fallback">{String(name).charAt(0).toUpperCase()}</div>
          )}
          <dl>
            <div>
              <dt>Name</dt>
              <dd>{name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user?.email}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{isAdmin ? "Admin" : "User"}</dd>
            </div>
            <div>
              <dt>Member since</dt>
              <dd>{fmt(profile?.created_at)}</dd>
            </div>
          </dl>
        </section>

        {isAdmin && <Team />}
      </main>
    </div>
  );
}