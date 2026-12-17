// How many people have read a League news story (schema v17: record_story_view, story_views). Opening a
// story counts you once: by account when signed in, otherwise by a random id this browser keeps.
import { useEffect, useState } from "react";
import { sb, q } from "./supabaseClient";
import { useAuth } from "../context/AuthContext";

const VIEWER_KEY = "kl.viewerId";

function viewerId() {
  try {
    let id = localStorage.getItem(VIEWER_KEY);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(VIEWER_KEY, id); }
    return id;
  } catch {
    return null; // storage blocked: the view isn't counted, the count still shows
  }
}

// Pure: "1 view", "23 views", "1.2k views".
export function viewsText(n) {
  if (n == null) return "";
  const num = n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, "")}k` : String(n);
  return `${num} ${n === 1 ? "view" : "views"}`;
}

// The story's number of readers, after counting you; null until it's known, or when the database doesn't
// have view counts yet (schema.sql not re-run).
export function useStoryViews(story) {
  const { user, ready } = useAuth();
  const [views, setViews] = useState(null);
  const uid = user ? user.id : null;
  useEffect(() => {
    if (!ready || !story) return;
    let live = true;
    q(sb.rpc("record_story_view", { p_story: story, p_viewer: uid ? null : viewerId() }))
      .then((n) => { if (live) setViews(Number(n)); })
      .catch(() => { if (live) setViews(null); });
    return () => { live = false; };
  }, [story, uid, ready]);
  return views;
}
