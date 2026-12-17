import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import Typography from "@mui/material/Typography";
import { useAuth } from "../context/AuthContext";
import { useFlash } from "../context/FlashContext";

// Shown on any page after opening a password reset link (AuthContext's `recovery`), until a new
// password is saved or the racer chooses to keep their old one.
export default function SetPasswordDialog() {
  const { user, recovery, updatePassword, cancelRecovery } = useAuth();
  const flash = useFlash();
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    if (pw.length < 6) { setError("Use at least 6 characters."); return; }
    if (pw !== again) { setError("The two passwords don't match."); return; }
    setBusy(true); setError("");
    try {
      await updatePassword(pw);
      setPw(""); setAgain("");
      flash("Password updated. You're signed in.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!(user && recovery)} maxWidth="xs" fullWidth>
      <form onSubmit={save}>
        <DialogTitle>Choose a new password</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2 }}>
          <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
            For <b>{user && user.email}</b>. You'll use it to sign in from now on.
          </Typography>
          <TextField
            label="New password" type="password" value={pw} onChange={(e) => setPw(e.target.value)}
            autoComplete="new-password" inputProps={{ minLength: 6 }} helperText="At least 6 characters." autoFocus required
          />
          <TextField
            label="Type it again" type="password" value={again} onChange={(e) => setAgain(e.target.value)}
            autoComplete="new-password" required
          />
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={cancelRecovery} disabled={busy}>Keep my old password</Button>
          <Button type="submit" variant="contained" disabled={busy}>{busy ? "Saving…" : "Save password"}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
