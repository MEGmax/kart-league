import { describe, expect, it } from "vitest";
import { carryOver, expected, matchScore, rateSeason, ratingSettings } from "../src/lib/rating.js";
import { compute, normalize, seasonRatings } from "../src/lib/standings.js";
import season1 from "./fixtures/season1.json";

const byName = (m) => Object.fromEntries([...m.ranked, ...m.unranked].map((s) => [s.player.name, s]));

describe("Season 1 through the rating (the numbers in PLAN.md)", () => {
  const m = compute(normalize(season1));
  const s = byName(m);

  // PLAN.md worked on a 1500 start (gsote 1581.49, Matty G 1523, Kieran4145 1510). The start is 400 now, as
  // in chess, and Elo only sees rating gaps, so every rating is exactly 1100 lower.
  it("gives gsote 481.5, Matty G 423 and Kieran4145 410", () => {
    expect(s.gsote.rating).toBeCloseTo(481.49, 2);
    expect(Math.round(s["Matty G"].rating)).toBe(423);
    expect(Math.round(s.Kieran4145.rating)).toBe(410);
  });

  it("gives the same ratings as a 1500 start, 1100 lower", () => {
    const old = byName(compute(normalize({ ...season1, league: { ...season1.league, ratingStart: 1500 } })));
    Object.keys(s).forEach((n) => { if (s[n].rating != null) expect(old[n].rating - s[n].rating).toBeCloseTo(1100, 6); });
  });

  it("keeps Kieran4145 provisional after 4 cups, and gsote's season high is where he finished", () => {
    expect(s.Kieran4145.provisional).toBe(true);
    expect(s.gsote.provisional).toBe(false);
    expect(s.gsote.ratingHigh).toBe(s.gsote.rating);
  });

  it("scoring wins only puts gsote at 508 and Matty G at 427", () => {
    const cups = m.cups;
    const r = rateSeason(cups, season1.players, season1.league, {}, { margin: false });
    const id = (n) => season1.players.find((p) => p.name === n).id;
    expect(Math.round(r.players.get(id("gsote")).rating)).toBe(508);
    expect(Math.round(r.players.get(id("Matty G")).rating)).toBe(427);
  });

  it("measures consistency as the spread of cup points", () => {
    expect(s["JJ Siwa"].consistency).toBeCloseTo(6.8, 1);
    expect(s.Kieran4145.consistency).toBeCloseTo(14.0, 1);
  });
});

describe("one head-to-head", () => {
  it("scores a tie as ½ and a 30-point win as a full win", () => {
    expect(matchScore(40, 40)).toBe(0.5);
    expect(matchScore(55, 25)).toBe(1);
    expect(matchScore(60, 20)).toBe(1);
    expect(matchScore(25, 55)).toBe(0);
    expect(matchScore(43, 42)).toBeCloseTo(0.5 + 0.5 * (0.5 + 1 / 60));
    expect(matchScore(43, 42, 30, { margin: false })).toBe(1);
  });

  it("expects an even result between equal ratings", () => {
    expect(expected(1500, 1500)).toBe(0.5);
    expect(expected(1900, 1500)).toBeCloseTo(10 / 11);
  });
});

describe("K and carry-over", () => {
  const cup = (id, a, b) => ({ id, date: "2026-12-01", week: 1, results: [{ p: "a", pts: a }, { p: "b", pts: b }] });

  it("uses the provisional K for exactly a player's first 5 cups", () => {
    // Each cup a 30-point win for a against a fixed opponent: compare the gain in cups 5 and 6.
    const cups = [1, 2, 3, 4, 5, 6].map((i) => cup("c" + i, 50, 20));
    const r = rateSeason(cups, [], {}, {});
    const h = r.players.get("a").history;
    const gain = (i) => h[i].after - h[i].before;
    const e5 = 1 - expected(h[4].before, r.cups.get("c5").before.b);
    const e6 = 1 - expected(h[5].before, r.cups.get("c6").before.b);
    expect(gain(4)).toBeCloseTo(48 * e5);
    expect(gain(5)).toBeCloseTo(32 * e6);
    expect(r.players.get("a").provisional).toBe(false);
  });

  it("starts a returning player halfway between last season's rating and 400", () => {
    const cfg = ratingSettings({});
    expect(carryOver(500, cfg)).toBe(450);
    expect(carryOver(300, cfg)).toBe(350);
    const r = rateSeason([], [{ id: "a" }, { id: "n" }], {}, { a: 482 });
    expect(r.players.get("a").start).toBe(441);
    expect(r.players.get("n").start).toBe(400);
  });

  it("carries Season 1 into Season 2 through seasonRatings", () => {
    const st = normalize({ ...season1, league: { ...season1.league, currentSeason: 2, rankBy: "rating" } });
    const r2 = seasonRatings(st, 2);
    const gsote = season1.players.find((p) => p.name === "gsote").id;
    expect(r2.players.get(gsote).start).toBeCloseTo(440.75, 2);
  });

  it("never takes a rating below the floor of 100", () => {
    // A starts on the floor's doorstep and loses by 60 every cup: it stops at 100, and the drop recorded is
    // only what was left above it.
    const cups = [1, 2, 3, 4].map((i) => cup("c" + i, 0, 60));
    const r = rateSeason(cups, [], { ratingStart: 130 }, {});
    const a = r.players.get("a");
    expect(a.rating).toBe(100);
    expect(a.history.every((h) => h.after >= 100)).toBe(true);
    const c = r.cups.get("c1");
    expect(c.after.a - c.before.a).toBeCloseTo(c.delta.a, 9);
    expect(r.players.get("b").rating).toBeGreaterThan(130);
    expect(rateSeason(cups, [], { ratingStart: 130, ratingFloor: 0 }, {}).players.get("a").rating).toBeLessThan(100);
    expect(carryOver(50, ratingSettings({}))).toBe(225);
    expect(carryOver(50, ratingSettings({ ratingStart: 100, carryOver: 1 }))).toBe(100);
  });

  it("doesn't let playoff cups (weeks after the season) move ratings", () => {
    const r = rateSeason([cup("p", 60, 0), { ...cup("q", 60, 0), week: 6 }], [], { seasonWeeks: 5 }, {});
    expect(r.players.get("a").cp).toBe(1);
  });
});
