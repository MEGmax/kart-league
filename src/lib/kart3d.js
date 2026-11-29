// The hero race: a pack of little 3D karts, simulated and drawn on a 2D canvas with no 3D library.
//
// World units are roughly metres: x runs across the screen, y is up, z comes toward the viewer. The ground
// is y = 0 and the karts drive inside a shallow band of depth (z from about -3 to 0) along the brand stripe.
//
// Each race sends a few karts (the league's racers, as their main characters, each kart in that
// character's colour) across the hero the same way, with staggered starts and different cruising speeds,
// so they bunch up and overtake. Each kart has its own random line (a weave, a donut or a trick jump)
// built as a smooth spline. A kart follows its line, but everything about how it sits on it is physics: a
// spring-damped slip angle that swings the nose into a drift, suspension springs that pitch under
// acceleration and roll in corners, a hop with gravity before each drift, landings that squash the springs,
// mini-turbo charge (blue, orange, pink sparks) and a boost when the drift is let go. Karts that touch
// bump: they shove each other sideways off their lines (a soft spring pulls them back), trade speed when
// one rear-ends another, wobble, and throw sparks.
//
// Pure apart from `render`, which draws one frame on a canvas context. Tested in tests/kart3d-lib.test.js.

import { headParts } from "./kartHeads";

const TAU = Math.PI * 2;
const G = 24; // gravity, units/s²
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------- the line

// Centripetal Catmull-Rom (Barry and Goldman), so tight waypoints never make cusps or little loops.
function crPoint(p0, p1, p2, p3, t) {
  const d = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const L = (a, b, ta, tb) => { const w = (u - ta) / (tb - ta); return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]; };
  const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
  return L(L(A1, A2, t0, t2), L(A2, A3, t1, t3), t1, t2);
}

// Waypoints [[x, z], ...] → the line resampled every `ds` units, with heading (unwrapped, so a donut's
// heading keeps growing) and smoothed curvature at each sample.
export function buildPath(pts, ds = 0.05) {
  const n = pts.length;
  const ext = [
    [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]],
    ...pts,
    [2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]],
  ];
  const dense = [];
  for (let i = 1; i < ext.length - 2; i++) {
    for (let k = 0; k < 40; k++) dense.push(crPoint(ext[i - 1], ext[i], ext[i + 1], ext[i + 2], k / 40));
  }
  dense.push(pts[n - 1]);

  const X = [dense[0][0]], Z = [dense[0][1]];
  let acc = 0, target = ds;
  for (let i = 1; i < dense.length; i++) {
    const [ax, az] = dense[i - 1], [bx, bz] = dense[i];
    const seg = Math.hypot(bx - ax, bz - az);
    while (seg > 0 && acc + seg >= target) {
      const w = (target - acc) / seg;
      X.push(ax + (bx - ax) * w); Z.push(az + (bz - az) * w);
      target += ds;
    }
    acc += seg;
  }

  const N = X.length;
  const H = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    let h = Math.atan2(Z[b] - Z[a], X[b] - X[a]);
    if (i > 0) { while (h - H[i - 1] > Math.PI) h -= TAU; while (h - H[i - 1] < -Math.PI) h += TAU; }
    H[i] = h;
  }
  const raw = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
    raw[i] = b > a ? (H[b] - H[a]) / ((b - a) * ds) : 0;
  }
  const K = new Float64Array(N), win = 10; // smooth over ±0.5 units
  for (let i = 0; i < N; i++) {
    let sum = 0, c = 0;
    for (let j = Math.max(0, i - win); j <= Math.min(N - 1, i + win); j++) { sum += raw[j]; c++; }
    K[i] = sum / c;
  }
  return { X, Z, H, K, ds, length: (N - 1) * ds };
}

export function samplePath(path, s) {
  const f = clamp(s / path.ds, 0, path.X.length - 1);
  const i = Math.min(path.X.length - 2, Math.floor(f)), w = f - i;
  const mix = (A) => A[i] + (A[i + 1] - A[i]) * w;
  return { x: mix(path.X), z: mix(path.Z), h: mix(path.H), k: mix(path.K) };
}

// Where the kart drifts: every stretch tighter than `thresh` (1/radius), started a little before the
// corner like a real driver would, and only if it lasts long enough to be worth a hop.
export function driftRuns(path, thresh = 0.12) {
  const { K, ds } = path;
  const runs = [];
  let cur = null;
  for (let i = 0; i < K.length; i++) {
    const k = K[i], sign = Math.sign(k);
    if (Math.abs(k) > thresh) {
      if (cur && cur.sign === sign) cur.i1 = i;
      else { if (cur) runs.push(cur); cur = { sign, i0: i, i1: i }; }
    } else if (cur && (i - cur.i1) * ds > 0.6) { runs.push(cur); cur = null; }
  }
  if (cur) runs.push(cur);
  return runs
    .map((r) => ({ sign: r.sign, s0: Math.max(0, r.i0 * ds - 0.8), s1: Math.min(path.length, r.i1 * ds + 0.4) }))
    .filter((r) => r.s1 - r.s0 > 2.4);
}

// One lap across the hero. `halfW` is half the visible width in units; `band` is [far z, near z].
// `opts.dir` (1 = left to right) and `opts.style` fix those instead of drawing them at random.
export function makeLap(halfW, band = [-3, 0], rand = Math.random, opts = {}) {
  const [far, near] = band;
  const mid = (far + near) / 2, amp = (near - far) / 2;
  const dir = opts.dir ?? (rand() < 0.5 ? 1 : -1);
  const roll = rand();
  const style = opts.style ?? (roll < 0.3 ? "donut" : roll < 0.55 ? "jump" : "weave");
  const m = 3.6, xs = -dir * (halfW + m), xe = dir * (halfW + m);
  const lead = 2.4, inner = 2 * (halfW + m) - 2 * lead;
  const z0 = mid + amp * (rand() - 0.5) * 1.2;
  const pts = [[xs, z0], [xs + dir * lead, z0]];
  const events = [];

  if (style === "donut") {
    const R = amp * 0.95, zc = mid, zn = zc + R;
    const xc = dir * (rand() - 0.5) * Math.min(halfW, 4) * 0.6;
    pts.push([xc - dir * 3.2, zn], [xc, zn]);
    // Around the loop: away from the viewer, across the back, and round to the front again.
    for (let k = 1; k <= 5; k++) { const a = (k * Math.PI) / 3; pts.push([xc + dir * R * Math.sin(a), zc + R * Math.cos(a)]); }
    pts.push([xc, zn], [xc + dir * 3.2, zn]);
    pts.push([xe - dir * lead, z0], [xe, z0]);
  } else {
    const gentle = style === "jump";
    const n = Math.max(2, Math.round(inner / 8.5));
    let farSide = rand() < 0.5;
    for (let i = 1; i <= n; i++) {
      const x = xs + dir * (lead + (inner * i) / (n + 1));
      const swing = gentle ? 0.25 : 0.8 + rand() * 0.2;
      pts.push([x + dir * (rand() - 0.5) * 2, mid + (farSide ? -1 : 1) * amp * swing]);
      farSide = !farSide;
    }
    pts.push([xe - dir * lead, z0], [xe, z0]);
  }

  const path = buildPath(pts);
  const runs = style === "jump" ? [] : driftRuns(path);
  if (style === "jump") {
    // Take off somewhere around the middle of the screen, so the landing and boost happen in view.
    const at = dir * (1.2 + (rand() - 0.5) * Math.min(halfW, 5));
    let best = 0;
    for (let i = 0; i < path.X.length; i++) if (Math.abs(path.X[i] + at) < Math.abs(path.X[best] + at)) best = i;
    events.push({ s: best * path.ds, type: "jump" });
  }
  return { style, dir, path, runs, events };
}

// ---------------------------------------------------------------- the simulation

export const chargeStage = (t) => (t < 0.35 ? 0 : t < 0.85 ? 1 : t < 1.45 ? 2 : 3);
const BOOST = [0, 0.55, 0.95, 1.4]; // seconds of boost for letting go of a drift at each stage
export const SPARK = ["#dfe6ff", "#45a6ff", "#ff9b22", "#ff4fd8"];
const BUMP = 1.3; // karts closer than this (centre to centre) are touching
const MAX_PARTS = 900;

export const DEFAULT_ROSTER = [
  { name: "Mario", color: "#E5484D" }, { name: "Luigi", color: "#2F9E44" }, { name: "Peach", color: "#FF8FC2" },
  { name: "Yoshi", color: "#8BD346" }, { name: "Toad", color: "#3E63DD" }, { name: "Bowser", color: "#F76B15" },
];

// A race: `roster` is [{ name, color }] (a character and its kart colour); a few of them are picked.
export function makeRace(view, roster = DEFAULT_ROSTER, rand = Math.random) {
  const pool = roster.length ? roster.slice() : DEFAULT_ROSTER.slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const narrow = view.W < 640;
  const want = narrow ? 3 + (rand() < 0.4 ? 1 : 0) : 4 + Math.floor(rand() * 3);
  const dir = rand() < 0.5 ? 1 : -1;
  let delay = 0;
  return pool.slice(0, want).map((who) => {
    const r = rand();
    const style = r < 0.2 ? "donut" : r < 0.42 ? "jump" : "weave";
    const lap = makeLap(view.halfW, view.band, rand, { dir, style });
    const kart = newKart(who, lap, delay, 7.1 + rand() * 1.5);
    delay += 0.3 + rand() * 0.45;
    return kart;
  });
}

function newKart(who, lap, delay, cruise) {
  return {
    who, lap, delay, cruise, started: false, done: false,
    x: 0, z: 0, h: 0, psi: 0, v: cruise, s: 0, off: 0, offV: 0,
    beta: 0, betaV: 0, hb: 0, hbV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0,
    y: 0, vy: 0, trick: 0, trickV: 0, tricking: false,
    steer: 0, spin: 0, drift: null, boost: 0, boostMax: 1, bumpCool: 0,
    skids: [[], []], emit: { spark: 0, smoke: 0, puff: 0, streak: 0 },
  };
}

export function createSim(rand = Math.random, roster = DEFAULT_ROSTER) {
  return { rand, roster, t: 0, karts: [], idle: 0.6, parts: [], racing: false };
}

// A few karts sitting still on the right of the hero, three-quarters on, for reduced motion.
export function parkSim(sim, view) {
  const pool = sim.roster.length ? sim.roster : DEFAULT_ROSTER;
  const n = Math.min(pool.length, view.W < 640 ? 2 : 3);
  const x0 = Math.max(1.5, view.halfW - 2.4);
  sim.karts = pool.slice(0, n).map((who, i) => {
    const k = newKart(who, null, 0, 0);
    Object.assign(k, { started: true, x: x0 - i * 2.5, z: i % 2 ? -1.9 : -0.8, psi: Math.PI - 0.75, v: 0, spin: 0 });
    return k;
  });
  sim.idle = Infinity; sim.parts = []; sim.parked = true; sim.racing = false;
}

const spring = (o, key, target, k, c, h) => {
  const vk = key + "V";
  o[vk] += (k * (target - o[key]) - c * o[vk]) * h;
  o[key] += o[vk] * h;
};

// Local kart point → world, through the body's trick roll, suspension roll and pitch (about a pivot at
// the axle line), its lift off the ground, then its heading and position.
function toWorld(k, lx, ly, lz, body = true) {
  const roll = k.trick + (body ? k.roll : 0), pitch = body ? k.pitch : 0;
  let x = lx, y = ly - 0.3, z = lz;
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll), y2 = y * c - z * s; z = y * s + z * c; y = y2; }
  if (pitch) { const c = Math.cos(pitch), s = Math.sin(pitch), x2 = x * c - y * s; y = x * s + y * c; x = x2; }
  y += 0.3 + k.y + (body ? k.hb : 0);
  const c = Math.cos(k.psi), s = Math.sin(k.psi);
  return [k.x + x * c - z * s, y, k.z + x * s + z * c];
}

function addPart(sim, p) { if (sim.parts.length < MAX_PARTS) sim.parts.push(p); }

function startDrift(k, run) {
  run.done = true;
  k.drift = { sign: run.sign, s1: run.s1, t: 0 };
  if (k.y <= 0.001) k.vy = 3.4; // the hop into the drift
}

function endDrift(k) {
  const stage = chargeStage(k.drift.t);
  if (stage > 0) { k.boost = BOOST[stage]; k.boostMax = BOOST[stage]; k.pitchV += 1.6; }
  k.drift = null;
  k.skids.forEach((m) => m.push(null));
}

function land(sim, k) {
  const impact = -k.vy;
  k.y = 0; k.vy = 0;
  k.hbV -= impact * 0.22;
  k.pitchV += (sim.rand() - 0.5) * impact * 0.5;
  if (k.tricking) {
    k.tricking = false; k.trick = 0; k.trickV = 0;
    k.boost = 1.1; k.boostMax = 1.1; k.pitchV += 1.2;
  }
  if (impact > 4) {
    for (let i = 0; i < 14; i++) {
      const a = sim.rand() * TAU, sp = 0.8 + sim.rand() * 1.6;
      addPart(sim, { k: "smoke", x: k.x + Math.cos(a) * 0.5, y: 0.05, z: k.z + Math.sin(a) * 0.35,
        vx: Math.cos(a) * sp, vy: 0.4 + sim.rand() * 0.6, vz: Math.sin(a) * sp * 0.6,
        r: 0.12, grow: 0.9, life: 0.7, max: 0.7, a: 0.3 });
    }
  }
}

function updateParts(sim, h) {
  const P = sim.parts;
  let j = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    p.life -= h;
    if (p.life <= 0) continue;
    if (p.k === "spark") {
      p.vy -= 16 * h;
      p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
      if (p.y < 0) { p.y = 0; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
    } else if (p.k === "smoke") {
      const damp = Math.exp(-3 * h);
      p.vx *= damp; p.vz *= damp; p.vy *= damp;
      p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
      p.r += p.grow * h;
    }
    P[j++] = p;
  }
  P.length = j;
  for (const k of sim.karts) {
    for (const marks of k.skids) {
      while (marks.length && (marks[0] === null || sim.t - marks[0].t > 2.6)) marks.shift();
    }
  }
}

function emit(sim, k, h) {
  const fx = Math.cos(k.psi), fz = Math.sin(k.psi); // forward
  const sx = -fz, sz = fx; // the kart's local +z side
  const grounded = k.y < 0.01;

  // Exhaust: little puffs, none on boost (the flames take over).
  k.emit.puff += h * (k.boost > 0 ? 0 : 14);
  while (k.emit.puff >= 1) {
    k.emit.puff -= 1;
    const side = sim.rand() < 0.5 ? -1 : 1;
    const [x, y, z] = toWorld(k, -1.02, 0.4, side * 0.14);
    addPart(sim, { k: "smoke", x, y, z, vx: -fx * 1.5, vy: 0.6, vz: -fz * 1.5, r: 0.04, grow: 0.35, life: 0.35, max: 0.35, a: 0.22 });
  }

  if (k.drift && grounded) {
    const stage = chargeStage(k.drift.t);
    k.emit.spark += h * (stage === 0 ? 22 : 90);
    k.emit.smoke += h * 26;
    const wheels = [-1, 1].map((side) => toWorld(k, -0.58, 0.02, side * 0.62, false));
    while (k.emit.spark >= 1) {
      k.emit.spark -= 1;
      const side = sim.rand() < 0.5 ? 0 : 1, [x, , z] = wheels[side], out = side ? 1 : -1;
      const back = 1.2 + sim.rand() * 2.6, lat = (0.4 + sim.rand() * 1.8) * out;
      addPart(sim, { k: "spark", x, y: 0.04, z, color: SPARK[stage], big: stage >= 2,
        vx: -fx * back + sx * lat + fx * k.v * 0.25, vy: 1.6 + sim.rand() * 2.6, vz: -fz * back + sz * lat + fz * k.v * 0.25,
        life: 0.22 + sim.rand() * 0.28, max: 0.5 });
    }
    while (k.emit.smoke >= 1) {
      k.emit.smoke -= 1;
      const [x, , z] = wheels[sim.rand() < 0.5 ? 0 : 1];
      addPart(sim, { k: "smoke", x, y: 0.08, z, vx: -fx * 0.6 + (sim.rand() - 0.5), vy: 0.5 + sim.rand() * 0.5, vz: -fz * 0.6 + (sim.rand() - 0.5) * 0.5,
        r: 0.07, grow: 0.55, life: 0.6, max: 0.6, a: 0.24 });
    }
    wheels.forEach(([x, , z], i) => {
      const marks = k.skids[i], last = marks[marks.length - 1];
      if (!last || Math.hypot(last.x - x, last.z - z) > 0.12) marks.push({ x, z, t: sim.t });
    });
  }

  if (k.boost > 0) {
    k.emit.streak += h * 26;
    while (k.emit.streak >= 1) {
      k.emit.streak -= 1;
      const [x, y, z] = toWorld(k, -0.4 + sim.rand() * 1.2, 0.15 + sim.rand() * 0.8, (sim.rand() - 0.5) * 1.6);
      addPart(sim, { k: "streak", x, y, z, fx, fz, life: 0.25, max: 0.25 });
    }
  }
}

function tickKart(sim, k, h, view) {
  if (k.done) return;
  if (!k.started) {
    k.delay -= h;
    if (k.delay > 0) return;
    k.started = true;
    const p = samplePath(k.lap.path, 0);
    k.x = p.x; k.z = p.z; k.h = p.h; k.psi = p.h;
  }
  const lap = k.lap;

  // Speed: cruise, a touch slower mid-drift, much faster on boost.
  const target = k.boost > 0 ? k.cruise + 4.4 : k.drift ? k.cruise - 0.8 : k.cruise;
  const aLong = clamp((target - k.v) * (k.boost > 0 ? 7 : 1.6), -16, 18);
  k.v += aLong * h;
  k.s += k.v * h;
  if (k.s >= lap.path.length) {
    if (k.drift) endDrift(k);
    Object.assign(k, { done: true, boost: 0, y: 0, vy: 0, trick: 0, trickV: 0, tricking: false });
    return;
  }
  const p = samplePath(lap.path, k.s);
  // Bumps push a kart sideways off its line; a soft spring brings it back.
  spring(k, "off", 0, 5, 3.6, h);
  k.h = p.h;
  k.x = p.x - Math.sin(p.h) * k.off;
  k.z = clamp(p.z + Math.cos(p.h) * k.off, view.band[0] - 0.4, view.band[1] + 0.3);
  const aLat = k.v * k.v * p.k;

  if (k.drift && k.s >= k.drift.s1) endDrift(k);
  if (!k.drift) { const run = lap.runs.find((r) => !r.done && k.s >= r.s0 && k.s < r.s1); if (run) startDrift(k, run); }
  for (const ev of lap.events) {
    if (ev.done || k.s < ev.s) continue;
    ev.done = true;
    if (ev.type === "jump" && !k.drift) {
      k.vy = 7.2; k.tricking = true;
      k.trickV = (lap.dir > 0 ? 1 : -1) * TAU / ((2 * 7.2) / G); // one full barrel roll, landing upright
      k.hbV -= 1.2; // load the springs for the take-off
    }
  }
  if (k.drift) k.drift.t += h;

  // Slip angle: in a drift the nose swings into the corner; otherwise a little slip with the cornering
  // load. Underdamped, so it snaps back with a wiggle when a drift is let go.
  const bt = k.drift
    ? k.drift.sign * (0.5 + Math.min(0.3, Math.abs(p.k) * 0.45)) + Math.sin(sim.t * 11 + k.cruise) * 0.025
    : clamp(aLat * 0.006, -0.1, 0.1);
  spring(k, "beta", bt, 70, 9, h);
  k.psi = p.h + k.beta;

  // Suspension: squat on the throttle, dive on the brakes, lean out of corners, bounce on landings.
  const grounded = k.y <= 0 && k.vy <= 0;
  const rollT = clamp(-aLat * 0.011, -0.17, 0.17) + (k.drift ? -k.drift.sign * 0.05 : 0);
  spring(k, "roll", grounded ? rollT : 0, 150, 11, h);
  spring(k, "pitch", clamp(aLong * 0.009, -0.12, 0.14), 160, 12, h);
  spring(k, "hb", 0, 230, 15, h);
  if (grounded) {
    const rough = k.drift ? 2.2 : 1;
    k.pitchV += (sim.rand() - 0.5) * 30 * rough * h;
    k.rollV += (sim.rand() - 0.5) * 24 * rough * h;
    k.hbV += (sim.rand() - 0.5) * 14 * rough * h;
  }

  // Hops and jumps.
  if (k.y > 0 || k.vy > 0) {
    k.vy -= G * h;
    k.y += k.vy * h;
    if (k.tricking) k.trick += k.trickV * h;
    if (k.y <= 0) land(sim, k);
  }

  // Front wheels: steer with the line normally, counter-steer against the slide in a drift.
  const steerT = k.drift ? clamp(-k.beta * 0.85, -0.5, 0.5) : clamp(Math.atan(p.k * 1.2) * 1.6, -0.45, 0.45);
  k.steer += (steerT - k.steer) * Math.min(1, h * 14);
  k.spin += (k.v / 0.22) * h;
  k.boost = Math.max(0, k.boost - h);
  k.bumpCool = Math.max(0, k.bumpCool - h);

  emit(sim, k, h);
}

// Karts that touch shove each other apart: sideways off their lines, and along them by trading speed
// (the one behind slows, the one in front gets a nudge). Both wobble, and a hard knock throws sparks.
function bumps(sim) {
  const on = sim.karts.filter((k) => k.started && !k.done);
  for (let i = 0; i < on.length; i++) {
    for (let j = i + 1; j < on.length; j++) {
      const a = on[i], b = on[j];
      if (Math.abs(a.y - b.y) > 0.6) continue; // one is flying over the other
      const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz);
      if (dist >= BUMP || dist < 1e-6) continue;
      const nx = dx / dist, nz = dz / dist;
      const fa = [Math.cos(a.h), Math.sin(a.h)], fb = [Math.cos(b.h), Math.sin(b.h)];
      const closing = (a.v * fa[0] - b.v * fb[0]) * nx + (a.v * fa[1] - b.v * fb[1]) * nz;
      const J = Math.max(0, closing) * 0.7 + (BUMP - dist) * 5;
      const latA = -fa[1] * nx + fa[0] * nz, latB = -fb[1] * nx + fb[0] * nz;
      a.offV -= J * latA; b.offV += J * latB;
      const alongA = fa[0] * nx + fa[1] * nz, alongB = fb[0] * nx + fb[1] * nz;
      a.v = Math.max(3, a.v - J * alongA * 0.35); b.v += J * alongB * 0.35;
      // The knock itself (once per contact): a yaw twitch, a lurch onto the far wheels, sparks.
      if (closing > 0.8 && !a.bumpCool && !b.bumpCool) {
        a.bumpCool = b.bumpCool = 0.35;
        const kick = Math.min(closing, 4);
        a.betaV -= kick * latA * 1.6; b.betaV += kick * latB * 1.6;
        a.rollV += kick * latA * 0.9; b.rollV -= kick * latB * 0.9;
        a.pitchV += (sim.rand() - 0.5) * 2; b.pitchV += (sim.rand() - 0.5) * 2;
        const cx = a.x + nx * dist / 2, cz = a.z + nz * dist / 2;
        for (let n = 0; n < 12; n++) {
          const ang = sim.rand() * TAU, sp = 1 + sim.rand() * 2.5;
          addPart(sim, { k: "spark", x: cx, y: 0.35, z: cz, color: n % 3 ? "#fff3b0" : "#ffffff", big: true,
            vx: Math.cos(ang) * sp, vy: 1 + sim.rand() * 2.5, vz: Math.sin(ang) * sp, life: 0.2 + sim.rand() * 0.2, max: 0.4 });
        }
      }
    }
  }
}

function tick(sim, h, view) {
  sim.t += h;
  updateParts(sim, h);
  if (!sim.racing) {
    sim.idle -= h;
    if (sim.idle <= 0) { sim.karts = makeRace(view, sim.roster, sim.rand); sim.racing = true; }
    return;
  }
  for (const k of sim.karts) tickKart(sim, k, h, view);
  bumps(sim);
  if (sim.karts.every((k) => k.done)) { sim.racing = false; sim.idle = 2.5 + sim.rand() * 3; }
}

// Advance by `dt` seconds in fixed 1/120 s steps (springs stay stable at any frame rate).
export function step(sim, dt, view) {
  sim.acc = (sim.acc || 0) + Math.min(dt, 0.1);
  const h = 1 / 120;
  while (sim.acc >= h) { tick(sim, h, view); sim.acc -= h; }
}

// ---------------------------------------------------------------- the camera

export function makeView(W, H, opts = {}) {
  const kartPx = opts.kartPx || clamp(W * 0.08, 92, 132); // on-screen length of the kart, mid-band
  const ppu = kartPx / 2;
  const narrow = W < 640;
  const camY = narrow ? 3.2 : 3.8, camZ = 12, lookY = 0.3, lookZ = -1.5;
  const a = Math.atan2(camY - lookY, camZ - lookZ);
  const sinA = Math.sin(a), cosA = Math.cos(a);
  const depth = (y, z) => -(y - camY) * sinA - (z - camZ) * cosA;
  const up = (y, z) => (y - camY) * cosA - (z - camZ) * sinA;
  const F = ppu * depth(0, -1.5);
  // The near edge of the kart on the nearest line (z = 0, so its wheels reach z ≈ 0.75) touches the bottom.
  const cy = H - 1 + (F * up(0, 0.75)) / depth(0, 0.75);
  return { W, H, F, cy, camY, camZ, sinA, cosA, ppu, halfW: W / 2 / ppu, band: narrow ? [-2.3, 0] : [-3, 0] };
}

function project(view, x, y, z) {
  const ry = y - view.camY, rz = z - view.camZ;
  const d = -ry * view.sinA - rz * view.cosA;
  const u = ry * view.cosA - rz * view.sinA;
  return [view.W / 2 + (view.F * x) / d, view.cy - (view.F * u) / d, d];
}


// ---------------------------------------------------------------- the model

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixRgb = (a, b, t) => a.map((c, i) => Math.round(c + (b[i] - c) * t));
const FIXED = {
  white: rgb("#eef0f6"), dark: rgb("#1b1d29"), steel: rgb("#8f98ad"), steelDark: rgb("#565e72"),
  tire: rgb("#15161e"), hub: rgb("#cfd4de"), spoke: rgb("#5d6578"),
};
// What the driver wears below the head, for the characters whose outfit isn't just their colour.
const SUIT = { Mario: "#2d55d0", Luigi: "#2d55d0", "Baby Mario": "#2d55d0", "Baby Luigi": "#2d55d0", Wario: "#7a3db8", Waluigi: "#3b2466" };

// A kart's paint: its body in the character's colour, a darker trim, and the driver's outfit.
function palette(who) {
  const body = rgb(who.color || "#E5484D");
  const light = body[0] * 0.3 + body[1] * 0.59 + body[2] * 0.11 > 200; // a pale kart gets a darker stripe
  return {
    ...FIXED,
    body,
    trim: mixRgb(body, [0, 0, 0], 0.32),
    stripe: light ? rgb("#2b2f45") : FIXED.white,
    suit: SUIT[who.name] ? rgb(SUIT[who.name]) : mixRgb(body, [10, 12, 30], 0.5),
    arm: body,
  };
}
const kartPal = (k) => k.pal || (k.pal = palette(k.who));

// A loft: rectangular sections [x, halfWidth, yBottom, yTop] joined into a closed solid, centred on z = zc.
// `paint` is a palette key.
function loft(sections, paint, zc = 0, bias = 0) {
  const ring = ([x, hw, yb, yt]) => [[x, yb, zc - hw], [x, yt, zc - hw], [x, yt, zc + hw], [x, yb, zc + hw]];
  const rings = sections.map(ring);
  const faces = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1];
    for (let k = 0; k < 4; k++) faces.push([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]]);
  }
  faces.push(rings[0], rings[rings.length - 1]);
  const all = rings.flat();
  const center = [0, 1, 2].map((j) => all.reduce((s, v) => s + v[j], 0) / all.length);
  return { faces, center, paint, bias };
}

const tubTop = [[-0.8, 0.4, 0.16, 0.44], [-0.35, 0.44, 0.14, 0.42], [0.25, 0.4, 0.14, 0.34], [0.72, 0.26, 0.15, 0.27], [0.94, 0.17, 0.17, 0.22]];
const PARTS = [
  loft(tubTop, "body"),
  loft(tubTop.slice(0, 4).map(([x, , , yt]) => [x, 0.07, yt - 0.02, yt + 0.012]), "stripe", 0, 0.06), // racing stripe
  ...[-1, 1].map((s) => loft([[-0.32, 0.07, 0.12, 0.3], [0.3, 0.07, 0.12, 0.26]], "white", s * 0.5)), // side pods
  loft([[0.86, 0.44, 0.07, 0.18], [1.0, 0.4, 0.08, 0.16]], "dark"), // front bumper
  loft([[-0.9, 0.24, 0.28, 0.5], [-0.55, 0.26, 0.28, 0.55]], "steelDark"), // engine
  ...[-1, 1].map((s) => loft([[-1.02, 0.05, 0.35, 0.45], [-0.84, 0.05, 0.35, 0.45]], "steel", s * 0.14)), // exhausts
  ...[-1, 1].map((s) => loft([[-0.88, 0.03, 0.45, 0.72], [-0.8, 0.03, 0.45, 0.72]], "dark", s * 0.3)), // spoiler struts
  loft([[-1.0, 0.54, 0.7, 0.75], [-0.76, 0.54, 0.73, 0.78]], "white"), // wing
  ...[-1, 1].map((s) => loft([[-1.02, 0.02, 0.62, 0.86], [-0.74, 0.02, 0.66, 0.86]], "trim", s * 0.56)), // wing end plates
  loft([[-0.52, 0.22, 0.4, 0.86], [-0.38, 0.22, 0.4, 0.8]], "dark"), // seat back
  loft([[-0.4, 0.2, 0.4, 0.8], [-0.06, 0.18, 0.4, 0.72]], "suit"), // driver
  ...[-1, 1].map((s) => loft([[-0.26, 0.06, 0.6, 0.7], [0.12, 0.055, 0.56, 0.65]], "arm", s * 0.21)), // arms
  loft([[0.04, 0.03, 0.45, 0.62], [0.34, 0.03, 0.34, 0.44]], "dark"), // steering column
  loft([[0.07, 0.17, 0.54, 0.7], [0.11, 0.17, 0.54, 0.7]], "dark"), // steering wheel
];
const HEAD = [-0.17, 1.03, 0], HEAD_SCALE = 1.15; // where the driver's head sits, and how big (src/lib/kartHeads.js)
const WHEELS = [
  { x: 0.6, z: 0.52, r: 0.2, w: 0.2, front: true }, { x: 0.6, z: -0.52, r: 0.2, w: 0.2, front: true },
  { x: -0.58, z: 0.6, r: 0.25, w: 0.26 }, { x: -0.58, z: -0.6, r: 0.25, w: 0.26 },
];
const LIGHT = (() => { const v = [-0.35, 0.85, 0.5], l = Math.hypot(...v); return v.map((c) => c / l); })();

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const shade = (c, n) => {
  const l = 0.4 + 0.7 * Math.max(0, dot(n, LIGHT));
  return `rgb(${Math.min(255, c[0] * l) | 0},${Math.min(255, c[1] * l) | 0},${Math.min(255, c[2] * l) | 0})`;
};
const camPos = (view) => [0, view.camY, view.camZ];

// A world-space face → a drawable item (or null when it faces away).
// The normal is Newell's (summed over every edge), so the pinched quads at a sphere's poles still work.
function faceItem(view, world, center, color, bias) {
  const n0 = [0, 0, 0];
  for (let i = 0; i < world.length; i++) {
    const a = world[i], b = world[(i + 1) % world.length];
    n0[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n0[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n0[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const len = Math.hypot(...n0);
  if (len < 1e-9) return null;
  let n = n0.map((c) => c / len);
  const mid = [0, 1, 2].map((j) => world.reduce((s, v) => s + v[j], 0) / world.length);
  if (dot(n, sub(mid, center)) < 0) n = n.map((c) => -c);
  if (dot(n, sub(camPos(view), mid)) <= 0) return null;
  const pts = world.map((v) => project(view, ...v));
  return { d: pts.reduce((s, p) => s + p[2], 0) / pts.length - bias, pts, fill: shade(color, n) };
}

function wheelItem(k, view, w) {
  const pal = kartPal(k);
  const seg = 12, steer = w.front ? k.steer : 0, side = Math.sign(w.z);
  const cs = Math.cos(steer), sn = Math.sin(steer);
  const at = (a, r, zo) => {
    const lx = Math.cos(a) * r, ly = Math.sin(a) * r;
    return toWorld(k, w.x + lx * cs - zo * sn, w.r + ly, w.z + lx * sn + zo * cs, false);
  };
  const center = toWorld(k, w.x, w.r, w.z, false);
  const hw = w.w / 2;
  const outer = [], inner = [];
  for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU; outer.push(at(a, w.r, side * hw)); inner.push(at(a, w.r, -side * hw)); }
  const polys = [];
  for (let i = 0; i < seg; i++) {
    const f = faceItem(view, [outer[i], outer[(i + 1) % seg], inner[(i + 1) % seg], inner[i]], center, pal.tire, 0);
    if (f) polys.push(f);
  }
  const capOut = faceItem(view, outer, center, pal.tire, 0);
  if (capOut) {
    polys.push(capOut);
    const n = cross(sub(outer[1], outer[0]), sub(outer[2], outer[0]));
    const nn = n.map((c) => c / Math.hypot(...n)), o = dot(nn, sub(outer[0], center)) < 0 ? -1 : 1;
    const hubN = nn.map((c) => c * o);
    const z = side * (hw + 0.004);
    const hub = [];
    for (let i = 0; i < seg; i++) hub.push(project(view, ...at((i / seg) * TAU, w.r * 0.55, z)));
    polys.push({ pts: hub, fill: shade(pal.hub, hubN) });
    for (let b = 0; b < 3; b++) { // three spokes, turning with the wheel
      const a = -k.spin + (b * TAU) / 3;
      polys.push({ pts: [at(a - 0.25, w.r * 0.16, z), at(a - 0.12, w.r * 0.52, z), at(a + 0.12, w.r * 0.52, z), at(a + 0.25, w.r * 0.16, z)].map((v) => project(view, ...v)), fill: shade(pal.spoke, hubN) });
    }
  } else {
    const capIn = faceItem(view, inner, center, pal.tire, 0);
    if (capIn) polys.push(capIn);
  }
  return { d: project(view, ...center)[2], polys };
}

// Everything one kart puts in the scene: its faces, wheels, the driver's head, boost flames and the
// mini-turbo glow, each with a depth so the whole field can be drawn back to front together.
function kartItems(k, view, items) {
  const pal = kartPal(k);
  for (const part of PARTS) {
    const center = toWorld(k, ...part.center), color = pal[part.paint];
    for (const f of part.faces) {
      const it = faceItem(view, f.map((v) => toWorld(k, ...v)), center, color, part.bias);
      if (it) items.push(it);
    }
  }
  for (const w of WHEELS) items.push(wheelItem(k, view, w));

  // The driver's head, in 3D: it turns to look where the kart is going (against the slide in a drift,
  // into the bend otherwise) and nods a little with the suspension.
  const look = clamp(-k.beta * 0.7 + k.steer * 0.5, -0.6, 0.6), cl = Math.cos(look), sl = Math.sin(look);
  const nod = -k.pitch * 0.6, cn = Math.cos(nod), sn = Math.sin(nod);
  const head = ([x0, y0, z0]) => {
    const x = x0 * HEAD_SCALE, y = y0 * HEAD_SCALE, z = z0 * HEAD_SCALE;
    const x1 = x * cl - z * sl, z1 = x * sl + z * cl;
    return toWorld(k, HEAD[0] + x1 * cn - y * sn, HEAD[1] + x1 * sn + y * cn, HEAD[2] + z1);
  };
  for (const part of headParts(k.who.name, k.who.color)) {
    const center = head(part.center);
    for (const f of part.faces) {
      const it = faceItem(view, f.map(head), center, part.rgb, part.bias);
      if (it) items.push(it);
    }
  }
  if (k.boost > 0) {
    [-1, 1].forEach((side) => items.push({ d: project(view, ...toWorld(k, -1.1, 0.4, side * 0.14))[2] - 0.05, flame: { k, side } }));
  }
  if (k.drift && k.y < 0.01) {
    const stage = chargeStage(k.drift.t);
    if (stage > 0) {
      [-1, 1].forEach((side) => {
        const p = project(view, ...toWorld(k, -0.58, 0.06, side * 0.62, false));
        items.push({ d: p[2] - 0.3, glow: { p, stage } });
      });
    }
  }
}

// ---------------------------------------------------------------- drawing

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.strokeStyle = fill; ctx.lineWidth = 0.6;
  ctx.fill(); ctx.stroke();
}

function drawFlame(ctx, view, k, side) {
  const f = k.boost / k.boostMax;
  const len = (0.35 + 0.45 * f) * (0.75 + Math.random() * 0.5);
  const b = project(view, ...toWorld(k, -1.03, 0.4, side * 0.14));
  const t = project(view, ...toWorld(k, -1.03 - len, 0.42, side * 0.14));
  const dx = t[0] - b[0], dy = t[1] - b[1], l = Math.hypot(dx, dy) || 1;
  const r = (0.09 * view.F) / b[2], px = (-dy / l) * r, py = (dx / l) * r;
  ctx.globalCompositeOperation = "lighter";
  for (const [s, color] of [[1, "rgba(255,120,30,.85)"], [0.55, "rgba(255,230,120,.95)"]]) {
    ctx.beginPath();
    ctx.moveTo(b[0] + px * s, b[1] + py * s);
    ctx.lineTo(b[0] + dx * s, b[1] + dy * s);
    ctx.lineTo(b[0] - px * s, b[1] - py * s);
    ctx.arc(b[0], b[1], r * s, Math.atan2(-py, -px), Math.atan2(-py, -px) + Math.PI, dx * py - dy * px > 0);
    ctx.fillStyle = color; ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

function drawGlow(ctx, view, { p, stage }) {
  const r = (((0.16 + stage * 0.05) * view.F) / p[2]) * (0.8 + Math.random() * 0.4);
  const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
  g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.35, SPARK[stage]); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = "source-over";
}

function drawPart(ctx, view, p, a) {
  const fade = p.life / p.max;
  if (p.k === "spark") {
    const b = project(view, p.x - p.vx * 0.05, p.y - p.vy * 0.05, p.z - p.vz * 0.05);
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = p.color; ctx.globalAlpha = Math.min(1, fade * 2);
    ctx.lineWidth = Math.max(1.2, ((p.big ? 0.06 : 0.045) * view.F) / a[2]);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  } else if (p.k === "smoke") {
    const r = (p.r * view.F) / a[2];
    const g = ctx.createRadialGradient(a[0], a[1], 0, a[0], a[1], r);
    g.addColorStop(0, "rgba(225,231,246,1)"); g.addColorStop(0.5, "rgba(225,231,246,.6)"); g.addColorStop(1, "rgba(225,231,246,0)");
    ctx.globalAlpha = p.a * fade * 1.6;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(a[0], a[1], r, 0, TAU); ctx.fill();
  } else if (p.k === "streak") {
    const b = project(view, p.x - p.fx * 1.1, p.y, p.z - p.fz * 1.1);
    ctx.globalAlpha = 0.5 * fade; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

// Skid marks from drifts, fading out, stroked in short runs (one alpha each) so overlapping round caps
// don't read as dots.
function drawSkids(ctx, view, sim, k) {
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#05071c";
  for (const marks of k.skids) {
    for (let i = 1; i < marks.length; i += 6) {
      ctx.beginPath();
      let drawn = 0, last = null;
      for (let j = i; j < Math.min(marks.length, i + 6); j++) {
        const a = marks[j - 1], b = marks[j];
        if (!a || !b) continue;
        const pa = project(view, a.x, 0, a.z), pb = project(view, b.x, 0, b.z);
        if (!drawn) { ctx.moveTo(pa[0], pa[1]); ctx.lineWidth = (0.14 * view.F) / pa[2]; }
        ctx.lineTo(pb[0], pb[1]);
        drawn++; last = b;
      }
      if (!drawn) continue;
      ctx.globalAlpha = 0.3 * Math.max(0, 1 - (sim.t - last.t) / 2.6);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// The shadow: an ellipse on the ground under the kart, smaller and fainter the higher it flies.
function drawShadow(ctx, view, k) {
  const c = Math.cos(k.psi), s = Math.sin(k.psi), lift = k.y;
  for (const [size, a] of [[1.15, 0.12], [0.95, 0.22]]) {
    const pts = [];
    for (let i = 0; i < 18; i++) {
      const t = (i / 18) * TAU, lx = (Math.cos(t) * 1.05 * size) / (1 + lift * 0.5), lz = (Math.sin(t) * 0.68 * size) / (1 + lift * 0.5);
      pts.push(project(view, k.x + lx * c - lz * s, 0, k.z + lx * s + lz * c));
    }
    ctx.globalAlpha = a / (1 + lift * 1.5);
    poly(ctx, pts, "#03051a");
  }
  ctx.globalAlpha = 1;
}

export function render(ctx, sim, view) {
  ctx.clearRect(0, 0, view.W, view.H);
  const shown = sim.karts.filter((k) => k.started && !k.done);
  for (const k of sim.karts) drawSkids(ctx, view, sim, k);
  for (const k of shown) drawShadow(ctx, view, k);

  const items = [];
  for (const k of shown) kartItems(k, view, items);
  for (const p of sim.parts) { const a = project(view, p.x, p.y, p.z); items.push({ d: a[2], part: p, a }); }
  items.sort((a, b) => b.d - a.d);
  for (const it of items) {
    if (it.part) drawPart(ctx, view, it.part, it.a);
    else if (it.flame) drawFlame(ctx, view, it.flame.k, it.flame.side);
    else if (it.glow) drawGlow(ctx, view, it.glow);
    else if (it.polys) it.polys.forEach((p) => poly(ctx, p.pts, p.fill));
    else poly(ctx, it.pts, it.fill);
  }
}
