// Live rating preview for the Join page: where a racer's skill rating would land if the cup being raced
// finished with the places entered so far. Pure; tested in tests/rating-preview-lib.test.js.
//
// It doesn't have a formula of its own: it finishes the live cup in a copy of the league state and runs
// that through seasonRatings() (rating.js's rateSeason), the same path compute() uses for the standings,
// so the preview is the number the standings will show once the cup is finished with those results.
//
// Racers enter their places one race at a time, so others may be a race behind or ahead. The preview
// compares race for race: only the races this racer has a place in count, and only against league racers
// who have entered every one of those races. Anyone still to enter one is left out (and named in `waiting`)
// until they do, so a racer who's a race behind doesn't look like an easy win.

import { RACE_POINTS } from "./constants";
import { currentSeason, rankByFor, seasonRatings } from "./standings";
import { ratingSettings } from "./rating";

// A finishing place from the Finish picker, or null when it's empty or not a real place.
export function validPlace(v) {
  if (v === "" || v == null) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= RACE_POINTS.length ? n : null;
}

// st: normalize()d league state. cup: the live cup. playerId: whose rating. places: { [race]: place } for
// that racer, as shown in the Finish pickers (unsaved picks included; "" or missing = no place).
// Returns { status, current, projected, delta, races, against, waiting }:
//   status: "off"      not shown (unknown racer, or the season is ranked by points percentage)
//           "playoffs" the cup is after the regular season, so it can't move ratings
//           "empty"    no place picked yet
//           "alone"    nobody else has entered these races yet
//           "ok"       projected is set
//   current: the rating now (before this cup); projected/delta: after it ("ok" only)
//   races: the races counted; against: player ids compared with; waiting: ids in the cup still to enter one.
export function ratingPreview(st, cup, playerId, places) {
  const off = { status: "off", current: null, projected: null, delta: null, races: [], against: [], waiting: [] };
  if (!st || !cup || !playerId || !st.players.some((p) => p.id === playerId)) return off;
  const season = Number(cup.season) || currentSeason(st.league);
  if (rankByFor(st.league, season) !== "rating") return off;

  const current = seasonRatings(st, season).players.get(playerId).rating;
  const base = { ...off, current };
  if ((Number(cup.week) || 1) > ratingSettings(st.league).weeks) return { ...base, status: "playoffs" };

  const mine = {};
  Object.keys(places || {}).forEach((r) => {
    const place = validPlace(places[r]);
    if (place) mine[Number(r)] = RACE_POINTS[place - 1];
  });
  const races = Object.keys(mine).map(Number).sort((a, b) => a - b);
  if (!races.length) return { ...base, status: "empty" };

  const known = new Set(st.players.map((p) => p.id));
  const others = new Map(); // player id → { race: points }
  (st.races || []).forEach((r) => {
    if (r.cupId !== cup.id || r.playerId === playerId || !known.has(r.playerId)) return;
    if (!others.has(r.playerId)) others.set(r.playerId, {});
    others.get(r.playerId)[r.race] = Number(r.points) || 0;
  });
  const sum = (pts) => races.reduce((a, n) => a + pts[n], 0);
  const against = [], waiting = [], results = [{ rid: "preview", p: playerId, pts: sum(mine) }];
  others.forEach((pts, id) => {
    if (races.every((n) => n in pts)) { against.push(id); results.push({ rid: "preview-" + id, p: id, pts: sum(pts) }); }
    else waiting.push(id);
  });
  if (!against.length) return { ...base, status: "alone", races, waiting };

  // The cup as finish_cup would record it; a copy, so nothing in the real state changes.
  const finished = { ...cup, status: "complete", results };
  const what = { ...st, cups: st.cups.map((c) => (c.id === cup.id ? finished : c)) };
  const projected = seasonRatings(what, season).players.get(playerId).rating;
  return { ...base, status: "ok", projected, delta: projected - current, races, against, waiting };
}
