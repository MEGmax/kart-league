// Comments on a League news story, from story_comments() (signed-in members only; schema v14/v15/v20): replies,
// likes/dislikes (and who gave them), @tags, and pictures/GIFs (src/lib/commentMedia.js). Refetched whenever the league data reloads, so new comments arrive over realtime
// like everything else. Also your replies and tags for the profile (useCommentActivity).
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { sb, q } from "./supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useLeagueData } from "../context/LeagueDataContext";
import { mediaPaths, mediaUrls, removeMedia } from "./commentMedia";

const mapRow = (r) => ({
  id: r.id, parentId: r.parent_id || null, body: r.body || "", at: r.created_at, userId: r.user_id || null,
  name: r.display_name || "Racer", color: r.color, playerId: r.player_id || null, mine: !!r.mine,
  deleted: !!r.deleted, likes: r.likes || 0, dislikes: r.dislikes || 0, myVote: r.my_vote || 0,
  attachments: Array.isArray(r.attachments) ? r.attachments : [],
  voters: Array.isArray(r.voters) ? r.voters.map((v) => ({ userId: v.user_id, name: v.name || "Racer", value: v.value, playerId: v.player_id || null })) : [],
});

// Stored pictures get a signed URL (`url`); GIPHY ones already have theirs.
async function withUrls(rows) {
  const paths = rows.flatMap((c) => mediaPaths(c.attachments));
  if (!paths.length) return rows;
  const urls = await mediaUrls(paths).catch(() => ({}));
  return rows.map((c) => (c.attachments.length
    ? { ...c, attachments: c.attachments.map((a) => (a.path ? { ...a, url: urls[a.path] || null } : a)) }
    : c));
}

// Pure: top-level comments in order, each with its replies in order. A reply whose comment is missing is
// shown on its own (it can't happen with the schema, but the page shouldn't lose it).
export function threads(rows) {
  const roots = [];
  const byId = new Map();
  for (const c of rows || []) if (!c.parentId) { const t = { ...c, replies: [] }; roots.push(t); byId.set(c.id, t); }
  for (const c of rows || []) if (c.parentId) {
    const t = byId.get(c.parentId);
    if (t) t.replies.push(c); else roots.push({ ...c, replies: [] });
  }
  return roots;
}

// Pure: a comment's counts after you vote `next` (1, -1 or 0) where you had voted `c.myVote`; with `me`
// ({ userId, name, playerId }), the list of who voted too (you go first, as the newest).
export function afterVote(c, next, me) {
  const likes = c.likes - (c.myVote === 1 ? 1 : 0) + (next === 1 ? 1 : 0);
  const dislikes = c.dislikes - (c.myVote === -1 ? 1 : 0) + (next === -1 ? 1 : 0);
  const out = { ...c, likes, dislikes, myVote: next };
  if (me && c.voters) {
    const rest = c.voters.filter((v) => v.userId !== me.userId);
    out.voters = next ? [{ userId: me.userId, name: me.name, playerId: me.playerId || null, value: next }, ...rest] : rest;
  }
  return out;
}

const missingFn = (e, name) => (e && e.code === "PGRST202") || new RegExp(`${name}|schema cache`, "i").test((e && e.message) || "");

// `missing` is true when the database doesn't have comments yet (schema.sql not re-run).
// storyTitle (the headline) goes with each new comment, for the email to anyone it tags (v21).
export function useStoryComments(story, storyTitle) {
  const { user } = useAuth();
  const { version } = useLeagueData();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!user || !story) { setRows(null); return undefined; }
    let live = true;
    q(sb.rpc("story_comments", { p_story: story }))
      .then((r) => withUrls((r || []).map(mapRow)))
      .then((r) => { if (live) { setRows(r); setError(""); setMissing(false); } })
      .catch((e) => {
        if (!live) return;
        if (missingFn(e, "story_comments")) setMissing(true);
        else setError("Couldn't load the comments.");
      });
    return () => { live = false; };
  }, [user, story, version, tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const post = useCallback(async (body, parent = null, attachments = []) => {
    const args = { p_story: story, p_body: body, p_parent: parent };
    if (attachments.length) args.p_attachments = attachments; // leaves older databases working for text
    if (storyTitle && /@\[[^\]\n]{1,60}\]\([0-9a-f-]{36}\)/.test(body)) args.p_story_title = storyTitle; // only a tag sends an email
    await q(sb.rpc("post_comment", args));
    refresh();
  }, [story, storyTitle, refresh]);
  const remove = useCallback(async (c) => {
    await q(sb.rpc("delete_comment", { p_id: c.id }));
    await removeMedia(mediaPaths(c.attachments)); // Storage files aren't removed by the SQL delete
    refresh();
  }, [refresh]);
  const vote = useCallback(async (id, value, me) => {
    let before = null;
    setRows((old) => old && old.map((c) => (c.id === id ? ((before = c), afterVote(c, value, me)) : c)));
    try {
      await q(sb.rpc("vote_comment", { p_id: id, p_value: value }));
    } catch (e) {
      if (before) setRows((old) => old && old.map((c) => (c.id === id ? before : c)));
      throw e;
    } finally {
      refresh();
    }
  }, [refresh]);

  return { rows, error, missing, post, remove, vote };
}

// Everyone you can tag: confirmed accounts other than you, from league_members(), by name.
let membersCache = null; // { key, promise }
export function useTaggable() {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  useEffect(() => {
    if (!user) { setList([]); return undefined; }
    let live = true;
    if (!membersCache || membersCache.key !== user.id) {
      membersCache = {
        key: user.id,
        promise: q(sb.rpc("league_members")).then((r) => (r || [])
          .filter((m) => m.user_id && m.display_name)
          .map((m) => ({ name: m.display_name, userId: m.user_id, playerId: m.player_id || null, me: !!m.is_me }))),
      };
      membersCache.promise.catch(() => { membersCache = null; });
    }
    membersCache.promise.then((all) => { if (live) setList(all.filter((m) => !m.me)); }).catch(() => {});
    return () => { live = false; };
  }, [user]);
  return list;
}

// ---- your replies and tags (the profile's update, and the badge on your picture) ----

// Pure: which activity you haven't seen, and the seen list after reading `ids` (kept to ones still listed).
export function unseen(activity, seen) {
  const s = new Set(seen || []);
  return (activity || []).filter((a) => !s.has(a.id));
}
export function markSeen(seen, ids, activity) {
  const live = new Set((activity || []).map((a) => a.id));
  return [...new Set([...(seen || []), ...ids])].filter((id) => live.has(id));
}

const SEEN = "kl.commentsSeen:";
const listeners = new Set();
const load = (key) => { try { return localStorage.getItem(key) || ""; } catch { return ""; } };
const parse = (raw) => { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; } };
function subscribe(fn) {
  listeners.add(fn);
  const onStorage = (e) => { if (!e.key || e.key.startsWith(SEEN)) fn(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
}

// One fetch per account and league reload, shared by every component that asks.
let activityCache = null; // { key, promise }
export function useCommentActivity() {
  const { user } = useAuth();
  const { version } = useLeagueData();
  const [activity, setActivity] = useState([]);
  const key = user ? SEEN + user.id : null;
  const raw = useSyncExternalStore(subscribe, () => (key ? load(key) : ""), () => "");

  useEffect(() => {
    if (!user) { setActivity([]); return undefined; }
    let live = true;
    const k = `${user.id}:${version}`;
    if (!activityCache || activityCache.key !== k) {
      activityCache = {
        key: k,
        promise: q(sb.rpc("my_comment_activity")).then((r) => (r || []).map((a) => ({
          id: a.id, story: a.story, body: a.body, at: a.created_at, name: a.display_name || "Racer", kind: a.kind,
        }))),
      };
    }
    activityCache.promise.then((a) => { if (live) setActivity(a); }).catch(() => { if (live) setActivity([]); });
    return () => { live = false; };
  }, [user, version]);

  const unread = useMemo(() => unseen(activity, parse(raw)), [activity, raw]);
  const read = useCallback((ids) => {
    if (!key) return;
    const next = markSeen(parse(load(key)), [].concat(ids), activity);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage blocked */ }
    listeners.forEach((fn) => fn());
  }, [key, activity]);

  return { unread, count: unread.length, read };
}

// "just now", "5 min ago", "3 h ago", "yesterday", then a date.
export function ago(iso, now = Date.now()) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 2 * 86400) return "yesterday";
  const d = new Date(t);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: d.getFullYear() !== new Date(now).getFullYear() ? "numeric" : undefined });
}
