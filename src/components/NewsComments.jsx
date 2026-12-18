// The comments under a League news story. Signed-in members read, post, reply (one level deep), like or
// dislike (tap a count to see who), add pictures and GIFs, and tag each other with @; you can delete your own, admins any. Signed-out visitors are asked to
// sign in (comments are members-only). ?comment=<id> scrolls to one comment (links from the profile).
import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import ButtonBase from "@mui/material/ButtonBase";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import CloseIcon from "@mui/icons-material/Close";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbDownOutlinedIcon from "@mui/icons-material/ThumbDownOutlined";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import { useAuth } from "../context/AuthContext";
import { useLeagueData } from "../context/LeagueDataContext";
import { ago, threads, useCommentActivity, useStoryComments } from "../lib/newsComments";
import { parseBody } from "../lib/mentions";
import { shownSize } from "../lib/commentMedia";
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

// A comment's pictures and GIFs: one is shown at its own shape, several as a row of squares. Tapping one
// opens it full size.
function Attachments({ list }) {
  const [open, setOpen] = useState(null);
  if (!list || !list.length) return null;
  const one = list.length === 1;
  const alt = (a) => (a.kind === "giphy" ? (a.title ? `GIF: ${a.title}` : "GIF") : a.kind === "gif" ? "GIF" : "Picture");
  return (
    <>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 0.75 }}>
        {list.map((a, i) => {
          const size = one ? shownSize(a, 320, 320) : { w: 140, h: 140 };
          return (
            <ButtonBase key={i} onClick={() => a.url && setOpen(a)} aria-label={`${alt(a)}, open it bigger`}
              sx={{ width: { xs: one ? "100%" : 120, sm: size.w }, maxWidth: size.w, aspectRatio: `${size.w} / ${size.h}`, borderRadius: 1.5, overflow: "hidden", bgcolor: colors.raised }}>
              {a.url && <Box component="img" src={a.url} alt={alt(a)} loading="lazy" sx={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />}
            </ButtonBase>
          );
        })}
      </Box>
      <Dialog open={!!open} onClose={() => setOpen(null)} maxWidth="lg" aria-label={open ? alt(open) : "Picture"}
        PaperProps={{ sx: { bgcolor: "transparent", boxShadow: "none", backgroundImage: "none", m: 1 } }}>
        {open && (
          <Box sx={{ position: "relative" }}>
            <Box component="img" src={open.url} alt={alt(open)} onClick={() => setOpen(null)}
              sx={{ display: "block", maxWidth: "100%", maxHeight: "calc(100vh - 32px)", borderRadius: 1.5 }} />
            <IconButton onClick={() => setOpen(null)} aria-label="Close"
              sx={{ position: "absolute", top: 8, right: 8, bgcolor: "rgba(0,0,0,0.6)", color: "#fff", "&:hover": { bgcolor: "rgba(0,0,0,0.8)" } }}>
              <CloseIcon />
            </IconButton>
          </Box>
        )}
      </Dialog>
    </>
  );
}

// Who liked and who disliked a comment, newest first.
function Voters({ c, tab, onTab, onClose, players, characterOf }) {
  const list = (c.voters || []).filter((v) => v.value === tab);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="voters-title">
      <DialogTitle id="voters-title" sx={{ display: "flex", alignItems: "center", pr: 1, pb: 0 }}>
        <Box component="span" sx={{ flex: 1 }}>Reactions</Box>
        <IconButton onClick={onClose} aria-label="Close"><CloseIcon /></IconButton>
      </DialogTitle>
      <Tabs value={tab} onChange={(e, v) => onTab(v)} sx={{ px: 2, borderBottom: `1px solid ${colors.line}` }}>
        <Tab value={1} label={`Likes ${c.likes}`} icon={<ThumbUpIcon sx={{ fontSize: 18 }} />} iconPosition="start" sx={{ minHeight: 48 }} />
        <Tab value={-1} label={`Dislikes ${c.dislikes}`} icon={<ThumbDownIcon sx={{ fontSize: 18 }} />} iconPosition="start" sx={{ minHeight: 48 }} />
      </Tabs>
      <DialogContent sx={{ pt: 1, minHeight: 160 }}>
        {list.length === 0 && <Typography sx={{ color: colors.muted, pt: 1 }}>Nobody yet.</Typography>}
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {list.map((v) => {
            const player = v.playerId ? players.find((p) => p.id === v.playerId) : null;
            const who = player ? { ...player, userId: v.userId } : { userId: v.userId, name: v.name };
            const row = (
              <>
                <RacerFace who={who} character={player ? characterOf(player.id) : undefined} size={32} />
                <Typography sx={{ fontWeight: 600 }}>{v.name}</Typography>
              </>
            );
            return (
              <Box component="li" key={v.userId} sx={{ py: 0.75 }}>
                {player ? (
                  <Link component={RouterLink} to={`/standings/${encodeURIComponent(playerSlug(players, player))}`} underline="none" color="inherit" onClick={onClose}
                    sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>{row}</Link>
                ) : (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>{row}</Box>
                )}
              </Box>
            );
          })}
        </Box>
      </DialogContent>
    </Dialog>
  );
}

function Vote({ c, value, onVote, onShow }) {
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
      {n > 0 && (
        <ButtonBase onClick={() => onShow(value)} aria-label={`See who ${value === 1 ? "liked" : "disliked"} it (${n})`}
          sx={{ fontSize: "0.875rem", fontFamily: "inherit", color: on ? colors.link : colors.muted, fontVariantNumeric: "tabular-nums", px: 0.5, mr: 0.25, minWidth: 20, height: 28, borderRadius: 1, "&:hover": { textDecoration: "underline" } }}>
          {n}
        </ButtonBase>
      )}
    </Stack>
  );
}

function Comment({ c, players, characterOf, canDelete, onDelete, onVote, onReply, highlight, reply }) {
  const [asking, setAsking] = useState(false);
  const [voters, setVoters] = useState(0); // 1: who liked, -1: who disliked, 0: closed
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const player = c.playerId ? players.find((p) => p.id === c.playerId) : null;
  const who = player ? { ...player, userId: c.userId } : { userId: c.userId, name: c.name };
  const size = reply ? 28 : 32;

  async function yes() {
    setBusy(true); setErr("");
    try { await onDelete(c); } catch (e) { setErr((e && e.message) || "Couldn't delete it."); }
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
            {c.body && <Body body={c.body} players={players} />}
            <Attachments list={c.attachments} />
            <Stack direction="row" alignItems="center" sx={{ mt: 0.25, ml: -0.75, flexWrap: "wrap" }}>
              <Vote c={c} value={1} onVote={vote} onShow={setVoters} />
              <Vote c={c} value={-1} onVote={vote} onShow={setVoters} />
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
      {voters !== 0 && <Voters c={c} tab={voters} onTab={setVoters} onClose={() => setVoters(0)} players={players} characterOf={characterOf} />}
    </Box>
  );
}

export default function NewsComments({ story, storyTitle, characterOf }) {
  const { user, isAdmin, profile } = useAuth();
  const { state } = useLeagueData();
  const { rows, error, missing, post, remove, vote } = useStoryComments(story, storyTitle);
  const activity = useCommentActivity();
  const [replying, setReplying] = useState(null); // { root, to } — the thread and the comment replied to
  const [params] = useSearchParams();
  const focus = params.get("comment");
  const [highlight, setHighlight] = useState(null);
  const players = state ? state.players : [];
  const list = useMemo(() => threads(rows), [rows]);
  const total = rows ? rows.filter((c) => !c.deleted).length : 0;
  const myPlayer = user ? players.find((p) => (p.userId || p.user_id) === user.id) : null;
  const me = user ? { userId: user.id, name: (profile && profile.displayName) || "You", playerId: myPlayer ? myPlayer.id : null } : null;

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
      canDelete={!c.deleted && (c.mine || isAdmin)} onDelete={remove} onVote={(id, v) => vote(id, v, me)} onReply={startReply}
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
            <CommentComposer onPost={(body, atts) => post(body, null, atts)} />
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
                            onPost={async (body, atts) => { await post(body, replying.to.id, atts); setReplying(null); }} />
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
