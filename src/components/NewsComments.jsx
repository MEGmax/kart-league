// The comments under a League news story. Signed-in members read and post; you can delete your own, and
// admins can delete any. Signed-out visitors are asked to sign in (comments are members-only).
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import { useAuth } from "../context/AuthContext";
import { useLeagueData } from "../context/LeagueDataContext";
import { ago, useStoryComments } from "../lib/newsComments";
import { colors } from "../theme";
import RacerFace from "./RacerFace";

const MAX = 1000;

function Comment({ c, who, character, canDelete, onDelete }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function yes() {
    setBusy(true); setErr("");
    try { await onDelete(c.id); } catch (e) { setErr((e && e.message) || "Couldn't delete it."); setBusy(false); setAsking(false); }
  }
  return (
    <Box component="li" sx={{ display: "grid", gridTemplateColumns: "32px minmax(0,1fr)", columnGap: 1.5, py: 1.75, borderTop: `1px solid ${colors.line}` }}>
      <RacerFace who={who} character={character} size={32} />
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" alignItems="baseline" sx={{ columnGap: 1, flexWrap: "wrap" }}>
          <Typography sx={{ fontWeight: 700 }}>{c.name}</Typography>
          <Typography component="time" dateTime={c.at} title={new Date(c.at).toLocaleString()} sx={{ color: colors.muted, fontSize: "0.875rem" }}>{ago(c.at)}</Typography>
          {canDelete && !asking && (
            <Button size="small" onClick={() => setAsking(true)} sx={{ ml: "auto", minWidth: 0, color: colors.muted, py: 0 }}>Delete</Button>
          )}
          {asking && (
            <Stack direction="row" alignItems="center" sx={{ ml: "auto", columnGap: 0.5 }}>
              <Typography sx={{ fontSize: "0.875rem" }}>Delete this comment?</Typography>
              <Button size="small" color="error" disabled={busy} onClick={yes} sx={{ minWidth: 0, py: 0 }}>Delete</Button>
              <Button size="small" disabled={busy} onClick={() => setAsking(false)} sx={{ minWidth: 0, py: 0, color: colors.muted }}>Keep</Button>
            </Stack>
          )}
        </Stack>
        <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", mt: 0.25 }}>{c.body}</Typography>
        {err && <Typography role="alert" sx={{ color: colors.red, fontSize: "0.875rem", mt: 0.5 }}>{err}</Typography>}
      </Box>
    </Box>
  );
}

export default function NewsComments({ story, characterOf }) {
  const { user, isAdmin } = useAuth();
  const { state } = useLeagueData();
  const { rows, error, missing, post, remove } = useStoryComments(story);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [postErr, setPostErr] = useState("");
  const players = state ? state.players : [];
  const text = draft.trim();

  async function send(e) {
    if (e) e.preventDefault();
    if (!text || sending || text.length > MAX) return;
    setSending(true); setPostErr("");
    try { await post(text); setDraft(""); } catch (err) { setPostErr((err && err.message) || "Couldn't post your comment."); }
    setSending(false);
  }

  const count = rows && rows.length ? ` (${rows.length})` : "";
  return (
    <Box component="section" aria-labelledby="comments-title" sx={{ mt: 5 }}>
      <Typography id="comments-title" component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem", mb: 1 }}>Comments{count}</Typography>

      {!user ? (
        <Typography sx={{ color: colors.muted }}>
          Comments are for league members. <Link component={RouterLink} to="/account" sx={{ color: colors.link }}>Sign in</Link> to read them and join in.
        </Typography>
      ) : missing ? (
        <Typography sx={{ color: colors.muted }}>Comments aren't switched on yet.</Typography>
      ) : (
        <>
          {error && <Typography role="alert" sx={{ color: colors.red, mb: 1 }}>{error}</Typography>}
          {rows && rows.length === 0 && <Typography sx={{ color: colors.muted, mb: 1 }}>No comments yet. Start it off.</Typography>}
          {rows && rows.length > 0 && (
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, borderBottom: `1px solid ${colors.line}`, mb: 2 }}>
              {rows.map((c) => {
                const player = c.playerId ? players.find((p) => p.id === c.playerId) : null;
                return (
                  <Comment key={c.id} c={c}
                    who={player ? { ...player, userId: c.userId } : { userId: c.userId, name: c.name }}
                    character={player ? characterOf(player.id) : undefined}
                    canDelete={c.mine || isAdmin} onDelete={remove} />
                );
              })}
            </Box>
          )}
          <Box component="form" onSubmit={send}>
            <TextField
              value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a comment…" fullWidth multiline minRows={2} maxRows={8}
              inputProps={{ maxLength: MAX + 200, "aria-label": "Your comment" }}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(e); }}
              error={text.length > MAX}
              helperText={text.length > MAX - 150 ? `${text.length}/${MAX}` : " "}
            />
            {postErr && <Typography role="alert" sx={{ color: colors.red, mb: 1 }}>{postErr}</Typography>}
            <Button type="submit" variant="contained" disabled={!text || sending || text.length > MAX}>{sending ? "Posting…" : "Post comment"}</Button>
          </Box>
        </>
      )}
    </Box>
  );
}
