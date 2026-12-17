// The news update on your profile: the newest week's stories (one edition: the stories that share the newest
// story's season and week) that you haven't opened yet. Opening a story, or "Mark as read", ticks it off.
// What you've read is kept in this browser's localStorage, per account, so it needs no schema change; on a new
// device the latest edition shows as new once. The count is added to the badge on your profile picture.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useAuth } from "../context/AuthContext";
import { NEWS } from "./news";

// Pure: the newest edition of `news` (newest first, as NEWS is) and which of it is unread, given the slugs
// already read. `mine` (a player name) marks the stories you're in.
export function newsUpdate(news, read, mine) {
  if (!news.length) return { edition: null, stories: [], unread: [] };
  const top = news[0];
  const stories = news.filter((s) => s.season === top.season && s.week === top.week);
  const seen = new Set(read || []);
  const unread = stories
    .filter((s) => !seen.has(s.slug))
    .map((s) => ({ ...s, featuresYou: !!mine && s.racers.includes(mine) }));
  return { edition: { season: top.season, week: top.week, name: top.edition, date: top.date }, stories, unread };
}

// Pure: the read list after reading `slugs`, keeping only stories that still exist (so it stays small).
export function markRead(read, slugs, news) {
  const live = new Set(news.map((s) => s.slug));
  return [...new Set([...(read || []), ...slugs])].filter((s) => live.has(s));
}

// What the badge on your picture counts, for screen readers: unclaimed results that might be yours, new
// stories, and new replies and tags on comments.
export function badgeText(waiting, news, replies = 0) {
  const parts = [];
  if (waiting) parts.push(`${waiting} unclaimed result${waiting === 1 ? "" : "s"} might be yours`);
  if (news) parts.push(`${news} new ${news === 1 ? "story" : "stories"} in League news`);
  if (replies) parts.push(`${replies} new ${replies === 1 ? "reply or tag" : "replies and tags"} on your comments`);
  return parts.length ? parts.join(", ") : undefined;
}

const PREFIX = "kl.newsRead:";
const listeners = new Set();

function load(key) {
  try { return localStorage.getItem(key) || ""; } catch { return ""; }
}

function subscribe(fn) {
  listeners.add(fn);
  const onStorage = (e) => { if (!e.key || e.key.startsWith(PREFIX)) fn(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
}

function parse(raw) {
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; }
}

// `player` is your linked player (or null). Signed out, there's no update.
export function useNewsUpdate(player) {
  const { user } = useAuth();
  const key = user ? PREFIX + user.id : null;
  const raw = useSyncExternalStore(subscribe, () => (key ? load(key) : ""), () => "");
  const update = useMemo(() => (key ? newsUpdate(NEWS, parse(raw), player ? player.name : null) : newsUpdate([], [])), [key, raw, player]);
  const read = useCallback((slugs) => {
    if (!key) return;
    const next = markRead(parse(load(key)), [].concat(slugs), NEWS);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage blocked */ }
    listeners.forEach((fn) => fn());
  }, [key]);
  return { ...update, count: update.unread.length, read };
}
