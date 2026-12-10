// The comments under a League news story. Signed-in members read, post, reply (one level deep), like or
// dislike, and tag each other with @; you can delete your own, admins any. Signed-out visitors are asked to
// sign in (comments are members-only). ?comment=<id> scrolls to one comment (links from the profile).
import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbDownOutlinedIcon from "@mui/icons-material/ThumbDownOutlined";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import { useAuth } from "../context/AuthContext";
import { useLeagueData } from "../context/LeagueDataContext";
import { ago, threads, useCommentActivity, useStoryComments } from "../lib/newsComments";
import { parseBody } from "../lib/mentions";
import { playerSlug } from "../lib/standings";
import { colors } from "../theme";
import RacerFace from "./RacerFace";
import CommentComposer from "./CommentComposer";

// The body with each @tag drawn as a name, linked to that racer's season when they have a player.
function Body({ body, players }) {
  return (
    <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", mt: 0.25 }}>
      {parseBody(body).map((part, i) => {
        if (part.text != null) return <span key={i}>{part.text}</span>;
        const p = players.find((x) => (x.userId || x.user_id) === part.tag.userId);
        return p ? (
          <Link key={i} component={RouterLink} to={`/standings/${encodeURIComponent(playerSlug(players, p))}`} sx={{ color: colors.link, fontWeight: 600 }}>@{part.tag.name}</Link>
        ) : (
          <Box key={i} component="span" sx={{ color: colors.link, fontWeight: 600 }}>@{part.tag.name}</Box>
        );
      })}
    </Typography>
  );
}

function Vote({ c, value, onVote }) {
  const on = c.myVote === value;
  const n = value === 1 ? c.likes : c.dislikes;
  const Icon = value === 1 ? (on ? ThumbUpIcon : ThumbUpOutlinedIcon) : (on ? ThumbDownIcon : ThumbDownOutlinedIcon);
  const word = value === 1 ? "Like" : "Dislike";
  return (
    <Stack direction="row" alignItems="center">
      <IconButton size="small" onClick={() => onVote(c, on ? 0 : value)} aria-pressed={on}
        aria-label={`${on ? `Take back your ${word.toLowerCase()}` : word} (${n})`}
        sx={{ color: on ? colors.link : colors.muted }}>
        <Icon sx={{ fontSize: 18 }} />
      </IconButton>
      {n > 0 && <Typography aria-hidden sx={{ fontSize: "0.875rem", color: on ? colors.link : colors.muted, fontVariantNumeric: "tabular-nums", mr: 0.5 }}>{n}</Typography>}
    </Stack>
  );
}

function Comment({ c, players, characterOf, canDelete, onDelete, onVote, onReply, highlight, reply }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const player = c.playerId ? players.find((p) => p.id === c.playerId) : null;
  const who = player ? { ...player, userId: c.userId } : { userId: c.userId, name: c.name };
  const size = reply ? 28 : 32;

  async function yes() {
    setBusy(true); setErr("");
    try { await onDelete(c.id); } catch (e) { setErr((e && e.message) || "Couldn't delete it."); }
    setBusy(false); setAsking(false);
  }
  async function vote(cc, v) {
    setErr("");
    try { await onVote(cc.id, v); } catch (e) { setErr((e && e.message) || "Couldn't save your vote."); }
  }

  return (
    <Box id={`comment-${c.id}`} sx={{
      display: "grid", gridTemplateColumns: `${size}px minmax(0,1fr)`, columnGap: 1.5, py: 1.25, scrollMarginTop: 96,
      borderRadius: 1, transition: "background-color 1.5s", bgcolor: highlight ? "rgba(127,216,255,0.10)" : "transparent",
    }}>
      {c.deleted ? <Box sx={{ width: size, height: size, borderRadius: "50%", bgcolor: colors.raised }} /> : <RacerFace who={who} character={player ? characterOf(player.id) : undefined} size={size} />}
      <Box sx={{ minWidth: 0 }}>
        {c.deleted ? (
          <Typography sx={{ color: colors.muted, fontStyle: "italic", pt: 0.5 }}>Comment deleted</Typography>
        ) : (
          <>
            <Stack direction="row" alignItems="baseline" sx={{ columnGap: 1, flexWrap: "wrap" }}>
              <Typography sx={{ fontWeight: 700 }}>{c.name}</Typography>
              <Typography component="time" dateTime={c.at} title={new Date(c.at).toLocaleString()} sx={{ color: colors.muted, fontSize: "0.875rem" }}>{ago(c.at)}</Typography>
            </Stack>
            <Body body={c.body} players={players} />
            <Stack direction="row" alignItems="center" sx={{ mt: 0.25, ml: -0.75, flexWrap: "wrap" }}>
              <Vote c={c} value={1} onVote={vote} />
              <Vote c={c} value={-1} onVote={vote} />
              <Button size="small" onClick={() => onReply(c)} sx={{ minWidth: 0, color: colors.muted, fontWeight: 700 }}>Reply</Button>
              {canDelete && !asking && (
                <Button size="small" onClick={() => setAsking(true)} sx={{ minWidth: 0, color: colors.muted }}>Delete</Button>
              )}
              {asking && (
                <Stack direction="row" alignItems="center" sx={{ columnGap: 0.5, ml: 0.5 }}>
                  <Typography sx={{ fontSize: "0.875rem" }}>Delete this comment?</Typography>
                  <Button size="small" color="error" disabled={busy} onClick={yes} sx={{ minWidth: 0 }}>Delete</Button>
                  <Button size="small" disabled={busy} onClick={() => setAsking(false)} sx={{ minWidth: 0, color: colors.muted }}>Keep</Button>
                </Stack>
              )}
            </Stack>
          </>
        )}
        {err && <Typography role="alert" sx={{ color: colors.red, fontSize: "0.875rem" }}>{err}</Typography>}
      </Box>
    </Box>
  );
}

export default function NewsComments({ story, characterOf }) {
  const { user, isAdmin } = useAuth();
  const { state } = useLeagueData();
  const { rows, error, missing, post, remove, vote } = useStoryComments(story);
  const activity = useCommentActivity();
  const [replying, setReplying] = useState(null); // { root, to } — the thread and the comment replied to
  const [params] = useSearchParams();
  const focus = params.get("comment");
  const [highlight, setHighlight] = useState(null);
  const players = state ? state.players : [];
  const list = useMemo(() => threads(rows), [rows]);
  const total = rows ? rows.filter((c) => !c.deleted).length : 0;

  // Reading a story ticks off its replies and tags on your profile.
  const { unread, read } = activity;
  useEffect(() => {
    const here = unread.filter((a) => a.story === story).map((a) => a.id);
    if (rows && here.length) read(here);
  }, [rows, unread, read, story]);

  // ?comment=<id>: scroll to it and light it up briefly.
  useEffect(() => {
    if (!focus || !rows) return undefined;
    const el = document.getElementById(`comment-${focus}`);
    if (!el) return undefined;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlight(focus);
    const t = setTimeout(() => setHighlight(null), 2500);
    return () => clearTimeout(t);
  }, [focus, rows]);

  function startReply(c) {
    const root = c.parentId || c.id;
    setReplying({ root, to: c });
  }
  const replyInitial = (to) => (to.parentId && !to.mine && to.userId
    ? { text: `@${to.name} `, picked: [{ name: to.name, userId: to.userId }] }
    : { text: "", picked: [] });

  const one = (c, reply) => (
    <Comment key={c.id} c={c} players={players} characterOf={characterOf} reply={reply}
      canDelete={!c.deleted && (c.mine || isAdmin)} onDelete={remove} onVote={vote} onReply={startReply}
      highlight={highlight === c.id} />
  );

  return (
    <Box component="section" aria-labelledby="comments-title" sx={{ mt: 5 }}>
      <Typography id="comments-title" component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem", mb: 1 }}>
        Comments{total ? ` (${total})` : ""}
      </Typography>

      {!user ? (
        <Typography sx={{ color: colors.muted }}>
          Comments are for league members. <Link component={RouterLink} to="/account" sx={{ color: colors.link }}>Sign in</Link> to read them and join in.
        </Typography>
      ) : missing ? (
        <Typography sx={{ color: colors.muted }}>Comments aren't switched on yet.</Typography>
      ) : (
        <>
          {error && <Typography role="alert" sx={{ color: colors.red, mb: 1 }}>{error}</Typography>}
          <Box sx={{ mb: 2 }}>
            <CommentComposer onPost={(body) => post(body)} />
          </Box>
          {rows && rows.length === 0 && <Typography sx={{ color: colors.muted }}>No comments yet. Start it off.</Typography>}
          {list.length > 0 && (
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, borderBottom: `1px solid ${colors.line}` }}>
              {list.map((t) => (
                <Box component="li" key={t.id} sx={{ borderTop: `1px solid ${colors.line}`, py: 0.5 }}>
                  {one(t, false)}
                  {(t.replies.length > 0 || (replying && replying.root === t.id)) && (
                    <Box sx={{ ml: { xs: 3, sm: 5.5 }, pl: { xs: 1.5, sm: 2 }, borderLeft: `2px solid ${colors.line}` }}>
                      {t.replies.map((r) => one(r, true))}
                      {replying && replying.root === t.id && (
                        <Box sx={{ py: 1 }}>
                          <CommentComposer key={replying.to.id} autoFocus minRows={1} label="Reply"
                            placeholder={replying.to.deleted ? "Write a reply…" : `Reply to ${replying.to.name}…`}
                            initial={replyInitial(replying.to)}
                            onCancel={() => setReplying(null)}
                            onPost={async (body) => { await post(body, replying.to.id); setReplying(null); }} />
                        </Box>
                      )}
                    </Box>
                  )}
                </Box>
              ))}
            </Box>
          )}
        </>
      )}
    </Box>
  );
}
