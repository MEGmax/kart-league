// Comments on a League news story, from story_comments() (signed-in members only; schema v14). Refetched
// whenever the league data reloads, so new comments arrive over realtime like everything else.
import { useCallback, useEffect, useState } from "react";
import { sb, q } from "./supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useLeagueData } from "../context/LeagueDataContext";

const mapRow = (r) => ({
  id: r.id, body: r.body, at: r.created_at, userId: r.user_id, name: r.display_name || "Racer",
  color: r.color, playerId: r.player_id, mine: !!r.mine,
});

// `missing` is true when the database doesn't have comments yet (schema.sql not re-run).
export function useStoryComments(story) {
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
      .then((r) => { if (live) { setRows((r || []).map(mapRow)); setError(""); setMissing(false); } })
      .catch((e) => {
        if (!live) return;
        const m = (e && e.message) || "";
        if ((e && e.code === "PGRST202") || /story_comments|schema cache/i.test(m)) setMissing(true);
        else setError("Couldn't load the comments.");
      });
    return () => { live = false; };
  }, [user, story, version, tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const post = useCallback(async (body) => {
    await q(sb.rpc("post_comment", { p_story: story, p_body: body }));
    refresh();
  }, [story, refresh]);
  const remove = useCallback(async (id) => {
    await q(sb.rpc("delete_comment", { p_id: id }));
    setRows((old) => (old ? old.filter((c) => c.id !== id) : old));
    refresh();
  }, [refresh]);

  return { rows, error, missing, post, remove };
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
