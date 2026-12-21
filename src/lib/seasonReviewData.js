// Data for "your season in review" (src/lib/seasonReview.js): every racer's review for a season, with the
// League news comments when the viewer is signed in (comments are members-only). Used by Admin › Newsletter
// (to build each member's copy) and the newsletter page (to preview anyone's).
import { useEffect, useMemo, useState } from "react";
import { sb, q } from "./supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useLeagueData } from "../context/LeagueDataContext";
import { compute } from "./standings";
import { headToHead } from "./rivals";
import { NEWS } from "./news";
import { newsletterEmail } from "./newsletters";
import { seasonReview, reviewIssue } from "./seasonReview";

// Every story's comments, as { story, userId, body, likes, deleted, at }: null while loading, false when
// signed out (comments are members-only, so a review then leaves its comments part out).
export function useAllComments(enabled = true) {
  const { user } = useAuth();
  const { version } = useLeagueData();
  const [comments, setComments] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    if (!user) { setComments(false); return undefined; }
    let live = true;
    Promise.all(NEWS.map((s) => q(sb.rpc("story_comments", { p_story: s.slug }))
      .then((rows) => (rows || []).map((r) => ({ story: s.slug, userId: r.user_id, body: r.body, likes: r.likes || 0, deleted: !!r.deleted, at: r.created_at, attachments: r.attachments || [] })))
      .catch(() => [])))
      .then((lists) => { if (live) setComments(lists.flat()); });
    return () => { live = false; };
  }, [enabled, user, version]);
  return comments;
}

// [{ player, review }] for everyone who raced in the season, in standings order; null while loading.
export function useSeasonReviews(season, enabled = true) {
  const { state } = useLeagueData();
  const comments = useAllComments(enabled);
  return useMemo(() => {
    if (!enabled || !state || comments == null) return null;
    const m = compute(state, { season });
    const h = headToHead(m);
    return m.ranked.concat(m.unranked)
      .map((s) => s.player)
      .map((player) => ({ player, review: seasonReview({ m, h, players: state.players, player, comments: comments || null, season, league: state.league }) }))
      .filter((x) => x.review);
  }, [enabled, state, comments, season]);
}

// One racer's copy of a personal issue: { subject, html, text }.
export function reviewCopy(issue, review, opts) {
  return newsletterEmail(reviewIssue(review, issue), opts);
}
