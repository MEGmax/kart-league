import { describe, expect, it } from "vitest";
import { bestTracks, trackCup, trackKind, mapTally, drawTracks, trackCounts, randomInt } from "../src/lib/tracks.js";
import { TRACKS } from "../src/lib/constants.js";

const cup = (maps) => ({ maps });

describe("tracks", () => {
  it("knows each track's game cup and kind", () => {
    expect(trackCup("Coconut Mall")).toBe("Flower Cup");
    expect(trackCup("N64 Bowser's Castle")).toBe("Lightning Cup");
    expect(trackCup("My Custom Track")).toBe(null);
    expect(trackKind("Rainbow Road")).toBe("Nitro");
    expect(trackKind("GCN Peach Beach")).toBe("Retro");
  });

  it("ranks a racer's tracks by average points, counting each race", () => {
    const log = [
      { cup: cup(["A", "B", "C", "D"]), pts: 37, max: 60, races: [
        { race: 1, points: 15, position: 1 }, { race: 2, points: 4, position: 8 },
        { race: 3, points: 10, position: 3 }, { race: 4, points: 8, position: 4 },
      ] },
      { cup: cup(["B", "A", "", ""]), pts: 22, max: 60, races: [
        { race: 1, points: 10, position: 3 }, { race: 2, points: 12, position: 2 },
      ] },
    ];
    const t = bestTracks(log);
    expect(t.map((x) => x.track)).toEqual(["A", "C", "D", "B"]);
    expect(t[0]).toMatchObject({ track: "A", races: 2, avgPts: 13.5, avgPos: 1.5, wins: 1 });
    expect(t[3]).toMatchObject({ track: "B", races: 2, avgPts: 7, avgPos: 5.5 });
    // Usual is 59 points over 6 races.
    expect(t[0].vsUsual).toBeCloseTo(13.5 - 59 / 6);
  });

  it("counts a totals-only cup with known tracks as 4 races at its average, with no place", () => {
    const t = bestTracks([{ cup: cup(["A", "B", "C", "D"]), pts: 30, max: 60, races: [] }]);
    expect(t).toHaveLength(4);
    expect(t[0]).toMatchObject({ races: 1, avgPts: 7.5, avgPos: null });
  });

  it("ignores cups with unknown tracks", () => {
    expect(bestTracks([{ cup: cup([]), pts: 50, max: 60, races: [] }])).toEqual([]);
    expect(bestTracks([])).toEqual([]);
  });

  it("maps the vote tally", () => {
    expect(mapTally([{ track: "A", votes: "2", voters: [{ name: "Ben" }], mine: true }]))
      .toEqual([{ track: "A", votes: 2, voters: [{ name: "Ben" }], mine: true }]);
  });

  it("draws 4 different tracks, skipping tonight's and the ones on screen", () => {
    const today = TRACKS.slice(0, 8), current = TRACKS.slice(8, 12);
    for (let i = 0; i < 200; i++) {
      const out = drawTracks(TRACKS, { today, current });
      expect(out).toHaveLength(4);
      expect(new Set(out).size).toBe(4);
      out.forEach((t) => { expect(today).not.toContain(t); expect(current).not.toContain(t); });
    }
  });

  it("falls back when the pool is too small to skip everything", () => {
    const pool = ["A", "B", "C", "D", "E"];
    const some = drawTracks(pool, { current: ["A", "B"] });
    expect(new Set(some).size).toBe(4);
    const out = drawTracks(pool, { today: ["A"], current: ["B", "C"] });
    expect(out).toHaveLength(4);
    expect(out).not.toContain("A");
    expect(drawTracks(["A", "B"], {})).toHaveLength(2);
  });

  it("is uniform with no history and favours tracks raced less this season", () => {
    const n = 6000, hits = {};
    for (let i = 0; i < n; i++) drawTracks(TRACKS, {}).forEach((t) => { hits[t] = (hits[t] || 0) + 1; });
    const expected = (n * 4) / TRACKS.length;
    TRACKS.forEach((t) => expect(Math.abs(hits[t] - expected) / expected).toBeLessThan(0.15));

    const seasonCounts = Object.fromEntries(TRACKS.slice(0, 16).map((t) => [t, 3]));
    let fresh = 0;
    for (let i = 0; i < 1500; i++) fresh += drawTracks(TRACKS, { seasonCounts }).filter((t) => TRACKS.indexOf(t) >= 16).length;
    expect(fresh / (1500 * 4)).toBeGreaterThan(0.75);
  });

  it("puts the first pick in every slot equally often", () => {
    const first = {};
    for (let i = 0; i < 8000; i++) { const out = drawTracks(["A", "B", "C", "D"], {}); first[out[0]] = (first[out[0]] || 0) + 1; }
    ["A", "B", "C", "D"].forEach((t) => expect(Math.abs(first[t] - 2000) / 2000).toBeLessThan(0.1));
  });

  it("counts tracks raced and draws unbiased integers", () => {
    expect(trackCounts([{ maps: ["A", "B"] }, { maps: ["A", ""] }, {}])).toEqual({ A: 2, B: 1 });
    for (let i = 0; i < 500; i++) { const x = randomInt(7); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(7); }
  });
});
