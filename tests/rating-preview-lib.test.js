import { describe, expect, it } from "vitest";
import { ratingPreview, validPlace } from "../src/lib/ratingPreview.js";
import { normalize, seasonRatings } from "../src/lib/standings.js";
import { RACE_POINTS } from "../src/lib/constants.js";
import season1 from "./fixtures/season1.json";

const G = "mwaak3brs8ad0e"; // gsote, the season's top rating
const M = "pd902ed855454"; // Matty G
const K = "p832786c6213d"; // Kieran4145

// Season 1 plus a cup being raced in week 4. others: { playerId: [place in race 1, 2, …] } already saved.
function live(others, week = 4) {
  const races = [];
  Object.keys(others).forEach((pid) => others[pid].forEach((pos, i) => races.push({
    cupId: "live", race: i + 1, playerId: pid, position: pos, points: RACE_POINTS[pos - 1], character: "", enteredAt: i,
  })));
  const cup = { id: "live", cup: "Star Cup", date: "2026-11-29", week, max: 60, addedAt: 99, status: "racing", maps: [], results: [] };
  const st = normalize({ ...season1, cups: [...season1.cups, cup], races: [...(season1.races || []), ...races] });
  return { st, cup: st.cups.find((c) => c.id === "live") };
}

const rating = (st, id) => seasonRatings(st, 1).players.get(id).rating;

describe("ratingPreview", () => {
  it("is the rating the standings show once the cup is finished with those places", () => {
    const { st, cup } = live({ [G]: [1, 1, 2, 1], [K]: [5, 6, 4, 8] });
    const mine = [3, 2, 1, 3];
    const p = ratingPreview(st, cup, M, { 1: 3, 2: 2, 3: 1, 4: 3 });
    expect(p.status).toBe("ok");
    expect(p.current).toBe(rating(st, M));

    // What finish_cup records: each racer's race points added up.
    const total = (places) => places.reduce((a, pos) => a + RACE_POINTS[pos - 1], 0);
    const results = [{ rid: "a", p: G, pts: total([1, 1, 2, 1]) }, { rid: "b", p: K, pts: total([5, 6, 4, 8]) }, { rid: "c", p: M, pts: total(mine) }];
    const done = { ...st, cups: st.cups.map((c) => (c.id === "live" ? { ...c, status: "complete", results } : c)) };
    expect(p.projected).toBe(rating(done, M));
    expect(p.delta).toBeCloseTo(rating(done, M) - rating(st, M), 10);
    expect(p.against.sort()).toEqual([G, K].sort());
  });

  it("drops for a poor cup and rises for a good one", () => {
    const { st, cup } = live({ [G]: [2, 2, 2, 2], [K]: [4, 4, 4, 4] });
    expect(ratingPreview(st, cup, M, { 1: 12, 2: 12, 3: 12, 4: 12 }).delta).toBeLessThan(0);
    expect(ratingPreview(st, cup, M, { 1: 1, 2: 1, 3: 1, 4: 1 }).delta).toBeGreaterThan(0);
  });

  it("shows only the current rating when nothing (or nothing real) is picked", () => {
    const { st, cup } = live({ [G]: [1] });
    for (const places of [{}, { 1: "" }, { 1: "abc" }, { 1: 0 }, { 1: 13 }, { 1: 2.5 }, { 1: null }]) {
      const p = ratingPreview(st, cup, M, places);
      expect(p.status).toBe("empty");
      expect(p.current).toBe(rating(st, M));
      expect(p.projected).toBeNull();
    }
    expect(validPlace("3")).toBe(3);
    expect(validPlace("")).toBeNull();
  });

  it("compares race for race and leaves out racers who haven't entered those races yet", () => {
    const { st, cup } = live({ [G]: [1, 1, 1, 1], [K]: [2] });
    const p = ratingPreview(st, cup, M, { 1: 3, 2: 3 });
    expect(p.races).toEqual([1, 2]);
    expect(p.against).toEqual([G]);
    expect(p.waiting).toEqual([K]);
    // gsote's races 3 and 4 don't count against Matty G yet: the same as a 2-race cup between them.
    const done = { ...st, cups: st.cups.map((c) => (c.id === "live" ? { ...c, status: "complete", results: [{ p: G, pts: 30 }, { p: M, pts: 20 }] } : c)) };
    expect(p.projected).toBe(rating(done, M));
  });

  it("waits when nobody else has entered the races yet", () => {
    const { st, cup } = live({ [K]: [2] });
    const p = ratingPreview(st, cup, M, { 1: 1, 2: 1 });
    expect(p.status).toBe("alone");
    expect(p.waiting).toEqual([K]);
    expect(p.projected).toBeNull();
  });

  it("doesn't change the league state it's given", () => {
    const { st, cup } = live({ [G]: [1, 2, 3, 4] });
    const before = JSON.stringify(st);
    ratingPreview(st, cup, M, { 1: 1, 2: 1, 3: 1, 4: 1 });
    expect(JSON.stringify(st)).toBe(before);
    expect(cup.status).toBe("racing");
  });

  it("is off when the season is ranked by points percentage or the racer isn't a player", () => {
    const { st, cup } = live({ [G]: [1] });
    expect(ratingPreview({ ...st, league: { ...st.league, rankBy: "pct" } }, cup, M, { 1: 2 }).status).toBe("off");
    expect(ratingPreview(st, cup, "nobody", { 1: 2 }).status).toBe("off");
    expect(ratingPreview(st, cup, null, { 1: 2 }).status).toBe("off");
  });

  it("says playoff cups don't move ratings", () => {
    const { st, cup } = live({ [G]: [1] }, 6);
    const p = ratingPreview(st, cup, M, { 1: 2 });
    expect(p.status).toBe("playoffs");
    expect(p.current).toBe(rating(st, M));
  });
});
