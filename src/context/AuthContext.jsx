import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { sb, q, siteUrl, authErr, consumeAuthRedirect } from "../lib/supabaseClient";
import { avatarUrl } from "../lib/avatars";

const AuthContext = createContext(null);
const RECOVERY_KEY = "kl.passwordRecovery";

function mapProfile(u) {
  return {
    id: u.id, displayName: u.display_name, email: u.email, role: u.role,
    color: u.color, favoriteCharacter: u.favorite_character,
    emailCupNights: !!u.email_cup_nights,
    emailNewsletter: u.email_newsletter !== false, // on unless turned off (schema v18; missing before it)
    emailMentions: u.email_mentions !== false, // on unless turned off (schema v21)
    avatarPath: u.avatar_path || null,
    avatarCrop: u.avatar_crop || null, // { source, cx, cy, zoom }: how the picture was cut (see src/lib/avatarCrop.js)
    avatarUrl: null, // a signed URL, filled in by loadProfile
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [ready, setReady] = useState(false);
  // True after opening a password reset link, until a new password is saved; kept for the tab's life so a
  // reload doesn't lose the "choose a new password" step.
  const [recovery, setRecoveryState] = useState(() => sessionStorage.getItem(RECOVERY_KEY) === "1");
  const [linkError, setLinkError] = useState("");
  const [hasOwner, setHasOwner] = useState(true);
  const userRef = useRef(null);
  userRef.current = user;

  async function loadProfile(uid) {
    const p = await q(sb.from("profiles").select("*").eq("id", uid).maybeSingle());
    const next = p ? mapProfile(p) : null;
    if (next && next.avatarPath) next.avatarUrl = await avatarUrl(next.avatarPath);
    if (userRef.current && userRef.current.id === uid) setProfile(next);
  }

  function setRecovery(on) {
    if (on) sessionStorage.setItem(RECOVERY_KEY, "1"); else sessionStorage.removeItem(RECOVERY_KEY);
    setRecoveryState(on);
  }

  useEffect(() => {
    q(sb.rpc("league_has_owner")).then(setHasOwner).catch(() => {});
    // An email link with the session (or an error) in the hash: see takeAuthRedirect in supabaseClient.js.
    const link = consumeAuthRedirect();
    if (link && link.error) {
      setLinkError(link.code === "otp_expired" ? authErr({ code: "otp_expired" }) : link.error);
    } else if (link) {
      if (link.type === "recovery") setRecovery(true);
      sb.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
        .then(({ error }) => {
          if (error) { setRecovery(false); setLinkError("That link has expired or was already used. Ask for a new one with Forgot password."); }
        });
    }
    // A PKCE link (?code=…) the client couldn't use: Supabase removes the code once it signs in with it,
    // so one still in the URL failed, usually because it was opened in a different browser from the one
    // that asked for it (only that browser holds the code verifier).
    sb.auth.initialize().then(() => {
      const url = new URL(location.href);
      if (!url.searchParams.has("code")) return;
      url.searchParams.delete("code");
      history.replaceState(history.state, "", url.toString());
      setLinkError("That link opened in a different browser from the one that asked for it, so it couldn't sign you in here. If it confirmed your email, just sign in; for a password reset, ask for a new link.");
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      const nextUser = session ? session.user : null;
      const changed = (userRef.current && userRef.current.id) !== (nextUser && nextUser.id);
      setUser(nextUser);
      setReady(true);
      if (event === "PASSWORD_RECOVERY") { setRecovery(true); location.hash = "/account"; }
      if (event === "SIGNED_OUT") setRecovery(false);
      if (changed) setProfile(null);
      // Supabase advises not awaiting its own calls inside this callback.
      setTimeout(() => {
        if (nextUser && (changed || event === "USER_UPDATED")) loadProfile(nextUser.id);
      }, 0);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const isOwner = !!(profile && profile.role === "owner");
  const isAdmin = isOwner || !!(profile && profile.role === "admin");
  const myName = (profile && profile.displayName) || (user && (user.email || "").split("@")[0]) || "Racer";

  async function signIn(email, password) {
    return q(sb.auth.signInWithPassword({ email: email.trim(), password })).catch((e) => { throw new Error(authErr(e)); });
  }
  async function signUp(email, password, name) {
    return q(sb.auth.signUp({ email: email.trim(), password, options: { data: { display_name: name.trim() }, emailRedirectTo: siteUrl() } }))
      .catch((e) => { throw new Error(authErr(e)); });
  }
  function cancelRecovery() {
    setRecovery(false);
  }
  async function signOut() {
    return sb.auth.signOut();
  }
  async function updatePassword(pw) {
    return q(sb.auth.updateUser({ password: pw })).then(() => setRecovery(false)).catch((e) => { throw new Error(authErr(e)); });
  }
  async function refreshProfile() {
    if (user) await loadProfile(user.id);
  }

  const value = useMemo(() => ({
    user, profile, ready, recovery, linkError, hasOwner, isAdmin, isOwner, myName,
    signIn, signUp, signOut, updatePassword, cancelRecovery, refreshProfile, clearLinkError: () => setLinkError(""),
  }), [user, profile, ready, recovery, linkError, hasOwner, isAdmin, isOwner, myName]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
