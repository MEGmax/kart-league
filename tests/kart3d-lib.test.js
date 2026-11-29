import { describe, expect, it } from "vitest";
import { buildPath, chargeStage, createSim, driftRuns, makeLap, makeRace, makeView, parkSim, render, samplePath, step } from "../src/lib/kart3d.js";
import { HEAD_BUILDS, headParts } from "../src/lib/kartHeads.js";

// Seeded so every run sees the same laps.
function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lapsOf = (style, view, n = 6) => {
  const out = [];
  for (let seed = 1; out.length < n && seed < 500; seed++) {
    const lap = makeLap(view.halfW, view.band, mulberry(seed));
    if (lap.style === style) out.push(lap);
  }
  return out;
};

describe("kart3d paths", () => {
  it("resamples a line evenly with its heading and curvature", () => {
    const path = buildPath([[0, 0], [5, 0], [10, 0]]);
    expect(path.length).toBeCloseTo(10, 1);
    const mid = samplePath(path, 5);
    expect(mid.x).toBeCloseTo(5, 1);
    expect(mid.h).toBeCloseTo(0, 5);
    expect(mid.k).toBeCloseTo(0, 5);
    expect(driftRuns(path)).toEqual([]);
  });

  it("keeps the heading continuous round a loop", () => {
    const R = 2, pts = [[-6, R], [0, R]];
    for (let k = 1; k <= 5; k++) pts.push([R * Math.sin((k * Math.PI) / 3), R * Math.cos((k * Math.PI) / 3)]);
    pts.push([0, R], [6, R]);
    const path = buildPath(pts);
    const turned = path.H[path.H.length - 1] - path.H[0];
    expect(Math.abs(turned)).toBeCloseTo(2 * Math.PI, 0);
  });

  for (const W of [375, 1280]) {
    const view = makeView(W, 170);
    for (const style of ["weave", "donut", "jump"]) {
      it(`${style} laps at ${W}px start and end off screen and stay in the band`, () => {
        const laps = lapsOf(style, view);
        expect(laps.length).toBeGreaterThan(0);
        for (const lap of laps) {
          const { X, Z } = lap.path;
          expect(Math.abs(X[0])).toBeGreaterThan(view.halfW + 2);
          expect(Math.abs(X[X.length - 1])).toBeGreaterThan(view.halfW + 2);
          expect(Math.sign(X[X.length - 1])).toBe(lap.dir);
          expect(Math.min(...Z)).toBeGreaterThan(view.band[0] - 0.3);
          expect(Math.max(...Z)).toBeLessThan(view.band[1] + 0.3);
          if (style === "jump") {
            expect(lap.runs).toEqual([]);
            expect(lap.events).toHaveLength(1);
          } else {
            expect(lap.runs.length).toBeGreaterThan(0);
          }
        }
      });
    }
  }
});

describe("kart3d race", () => {
  const roster = ["Mario", "Luigi", "Peach", "Bowser", "Yoshi", "Toad", "Wario"].map((name) => ({ name, color: "#ff0000" }));

  it("sends a pack of different racers the same way, staggered", () => {
    for (const W of [375, 1280]) {
      const view = makeView(W, 170);
      for (let seed = 1; seed < 20; seed++) {
        const karts = makeRace(view, roster, mulberry(seed));
        expect(karts.length).toBeGreaterThanOrEqual(W < 640 ? 3 : 4);
        expect(karts.length).toBeLessThanOrEqual(W < 640 ? 4 : 6);
        expect(new Set(karts.map((k) => k.who.name)).size).toBe(karts.length);
        expect(new Set(karts.map((k) => k.lap.dir)).size).toBe(1);
        karts.slice(1).forEach((k, i) => expect(k.delay).toBeGreaterThan(karts[i].delay));
      }
    }
  });

  it("falls back to a default field with no roster", () => {
    expect(makeRace(makeView(1280, 170), [], mulberry(1)).length).toBeGreaterThanOrEqual(4);
  });

  it("drifts, charges, boosts, jumps and bumps without blowing up", () => {
    const view = makeView(1280, 170);
    const sim = createSim(mulberry(7), roster);
    let maxCharge = 0, boosted = 0, flew = 0, races = 0, wasRacing = false, maxOff = 0;
    const styles = new Set();
    for (let f = 0; f < 60 * 120; f++) {
      step(sim, 1 / 60, view);
      if (sim.racing && !wasRacing) races++;
      wasRacing = sim.racing;
      expect(sim.parts.length).toBeLessThanOrEqual(900);
      for (const k of sim.karts) {
        if (!k.started || k.done) continue;
        styles.add(k.lap.style);
        if (k.drift) maxCharge = Math.max(maxCharge, k.drift.t);
        if (k.boost > 0) boosted++;
        if (k.y > 0.5) flew++;
        maxOff = Math.max(maxOff, Math.abs(k.off));
        for (const key of ["x", "z", "psi", "pitch", "roll", "hb", "beta", "y", "off"]) expect(Number.isFinite(k[key])).toBe(true);
        expect(Math.abs(k.pitch)).toBeLessThan(0.8);
        expect(Math.abs(k.roll)).toBeLessThan(0.8);
        expect(k.y).toBeGreaterThanOrEqual(0);
        expect(k.z).toBeGreaterThan(view.band[0] - 0.5);
        expect(k.z).toBeLessThan(view.band[1] + 0.5);
      }
    }
    expect(races).toBeGreaterThan(3);
    expect(styles.size).toBe(3);
    expect(chargeStage(maxCharge)).toBeGreaterThanOrEqual(2);
    expect(boosted).toBeGreaterThan(0);
    expect(flew).toBeGreaterThan(0);
    expect(maxOff).toBeGreaterThan(0.05); // somebody got bumped off their line
  });

  it("lands a trick jump upright", () => {
    const view = makeView(1280, 170);
    for (let seed = 1; seed < 200; seed++) {
      const karts = makeRace(view, roster, mulberry(seed));
      const k = karts.find((x) => x.lap.style === "jump");
      if (!k) continue;
      const sim = createSim(mulberry(seed), roster);
      sim.karts = [k]; sim.racing = true;
      let airborne = false;
      while (!k.done) {
        step(sim, 1 / 60, view);
        if (k.tricking) airborne = true;
        if (airborne && !k.tricking) break;
      }
      expect(airborne).toBe(true);
      expect(k.trick).toBe(0);
      expect(k.boost).toBeGreaterThan(0);
      return;
    }
    throw new Error("no jump lap found");
  });

  it("parks a few karts on screen, three-quarters on, for reduced motion", () => {
    const view = makeView(375, 170);
    const sim = createSim(Math.random, roster);
    parkSim(sim, view);
    expect(sim.parked).toBe(true);
    expect(sim.karts).toHaveLength(2);
    for (const k of sim.karts) expect(k.v).toBe(0);
    expect(Math.abs(sim.karts[0].x)).toBeLessThan(view.halfW);
  });
});

describe("kart3d drivers", () => {
  it("builds a solid 3D head for every character, and a helmet for anyone else", () => {
    for (const name of [...HEAD_BUILDS, "Rosalina", "Mii"]) {
      const parts = headParts(name, "#3e63dd");
      expect(parts.length).toBeGreaterThanOrEqual(name === "Rosalina" || name === "Mii" ? 2 : 4);
      for (const p of parts) {
        expect(p.rgb.every((c) => Number.isInteger(c) && c >= 0 && c <= 255)).toBe(true);
        for (const f of p.faces) {
          expect(f.length).toBeGreaterThanOrEqual(3);
          // Everything stays within the head's own space, about half a unit across.
          for (const v of f) for (const c of v) { expect(Number.isFinite(c)).toBe(true); expect(Math.abs(c)).toBeLessThan(0.6); }
        }
      }
    }
    expect(headParts("Mario", "#e5484d")).toBe(headParts("Mario", "#e5484d")); // cached
  });

  it("renders a race frame without touching anything but the canvas", () => {
    const calls = new Set();
    const noop = () => {};
    const ctx = new Proxy({}, {
      get: (_, k) => { calls.add(k); return k === "createRadialGradient" ? () => ({ addColorStop: noop }) : noop; },
      set: () => true,
    });
    const view = makeView(1280, 170);
    const sim = createSim(mulberry(3), ["Mario", "Toad", "King Boo", "Bowser", "Mii"].map((name) => ({ name, color: "#ff8800" })));
    for (let f = 0; f < 60 * 4; f++) { step(sim, 1 / 60, view); render(ctx, sim, view); }
    expect(calls.has("fill")).toBe(true);
  });
});
