// The drivers' heads for the hero race (src/lib/kart3d.js): little low-poly 3D heads built from
// ellipsoids and flat decals (eyes, spots, emblems), one build per character, flat-shaded like the karts.
//
// Head-local coordinates, in the kart's units: the head's centre is the origin, +x is the way the driver
// faces, y is up, z is to the side. The head is about 0.5 across. `headParts(name, color)` returns parts
// shaped like the kart's: { faces: [[x, y, z], ...][], center, rgb, bias }, where `center` is the point a
// face's outward side points away from, and `bias` pulls a part forward in the back-to-front sort (for
// decals that sit on another surface). Built once per character and cached.

const TAU = Math.PI * 2;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// An ellipsoid (or a band of one: `lat` limits it, in radians from -π/2 at the bottom to π/2 at the top),
// optionally tilted about z (nose up for positive `tilt`).
export function ell(c, r, color, o = {}) {
  const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
  const [nl, nm] = o.res || [5, 8];
  const [a0, a1] = o.lat || [-Math.PI / 2, Math.PI / 2];
  const ct = Math.cos(o.tilt || 0), st = Math.sin(o.tilt || 0);
  const rings = [];
  for (let i = 0; i <= nl; i++) {
    const lat = a0 + ((a1 - a0) * i) / nl;
    const ring = [];
    for (let j = 0; j < nm; j++) {
      const lon = (j / nm) * TAU;
      const x = rx * Math.cos(lat) * Math.cos(lon), y = ry * Math.sin(lat), z = rz * Math.cos(lat) * Math.sin(lon);
      ring.push([c[0] + x * ct - y * st, c[1] + x * st + y * ct, c[2] + z]);
    }
    rings.push(ring);
  }
  const faces = [];
  for (let i = 0; i < nl; i++) {
    for (let j = 0; j < nm; j++) {
      const j2 = (j + 1) % nm;
      faces.push([rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j]]);
    }
  }
  return { faces, center: c, rgb: rgb(color), bias: o.bias || 0 };
}

// A flat oval lying on a surface: `at` is the point on the surface, `from` the centre it bulges away
// from (so the oval faces outward), `size` its half-width (sideways) and half-height.
export function decal(at, from, size, color, bias = 0.04) {
  const n = norm([at[0] - from[0], at[1] - from[1], at[2] - from[2]]);
  const t1 = norm(Math.abs(n[1]) > 0.95 ? cross([1, 0, 0], n) : cross([0, 1, 0], n));
  const t2 = cross(n, t1);
  const [w, h] = size, pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    pts.push([0, 1, 2].map((k) => at[k] + n[k] * 0.008 + t1[k] * Math.cos(a) * w + t2[k] * Math.sin(a) * h));
  }
  return { faces: [pts], center: from, rgb: rgb(color), bias };
}

// A point on the ellipsoid `r` (centred on `c`) in the direction `dir`.
const onEll = (c, r, dir) => {
  const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
  const d = norm(dir);
  const t = 1 / Math.hypot(d[0] / rx, d[1] / ry, d[2] / rz);
  return [c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t];
};

const SKIN = "#f6c79c", NOSE = "#f0ae86", WHITE = "#ffffff", INK = "#1d1a2b", GOLD = "#f5c518";
const O = [0, 0, 0];

// Two eyes on the head ellipsoid: whites and pupils. `spread` is how far round the sides they sit.
function eyes(c, r, { up = 0.15, spread = 0.36, size = [0.034, 0.055], pupil = INK, white = WHITE, pupilSize } = {}) {
  const out = [];
  for (const s of [-1, 1]) {
    const at = onEll(c, r, [0.9, up, s * spread]);
    out.push(decal(at, c, size, white, 0.04));
    out.push(decal([at[0] + 0.004, at[1] - size[1] * 0.15, at[2]], c, pupilSize || [size[0] * 0.55, size[1] * 0.6], pupil, 0.06));
  }
  return out;
}

const HR = [0.25, 0.24, 0.24]; // a plain head

// Mario, Luigi, Wario, Waluigi and the babies: a cap with a brim and an emblem, a big nose, a moustache.
function capped(cap, { mustache = "#3b2414", hair = "#5a3418", baby = false, nose = [0.075, 0.07, 0.075], noseAt = [0.24, -0.02, 0] } = {}) {
  const capR = [0.27, 0.25, 0.265], capC = [-0.01, 0.03, 0];
  const parts = [
    ell(O, HR, SKIN, { res: [6, 10] }),
    ell([-0.11, -0.06, 0], [0.15, 0.13, 0.21], hair, { res: [3, 8] }),
    ell(capC, capR, cap, { lat: [0.12, Math.PI / 2], res: [3, 10] }),
    ell([0.18, 0.06, 0], [0.13, 0.028, 0.19], cap, { res: [2, 8] }), // brim
    decal(onEll(capC, capR, [0.7, 0.55, 0]), capC, [0.07, 0.07], WHITE, 0.04),
    ell(noseAt, baby ? nose.map((x) => x * 0.7) : nose, NOSE, { res: [4, 6] }),
    ...eyes(O, HR, { up: 0.12, spread: 0.32, size: [0.03, 0.05], pupil: "#1f3f9a" }),
  ];
  if (mustache && !baby) parts.push(ell([0.215, -0.095, 0], [0.05, 0.035, 0.14], mustache, { res: [3, 6], bias: 0.02 }));
  return parts;
}

// Peach and Daisy: hair round the back and sides, a little crown, blue eyes.
function princess(hair, { baby = false } = {}) {
  const parts = [
    ell(O, HR, SKIN, { res: [6, 10] }),
    ell([-0.08, 0.04, 0], [0.27, 0.26, 0.3], hair, { lat: [-0.35, Math.PI / 2], res: [4, 10] }),
    ell([0.05, 0.13, 0], [0.18, 0.12, 0.22], hair, { lat: [0, Math.PI / 2], res: [2, 8] }), // fringe
    ell([0.01, 0.27, 0], [0.07, 0.06, 0.07], GOLD, { res: [2, 6] }), // crown
    decal(onEll([0.01, 0.27, 0], [0.07, 0.06, 0.07], [1, 0.2, 0]), [0.01, 0.27, 0], [0.02, 0.02], "#e03a6a", 0.04),
    ell([0.2, -0.03, 0], [0.04, 0.04, 0.04], NOSE, { res: [3, 5] }),
    ...eyes(O, HR, { up: 0.08, spread: 0.32, size: [0.033, 0.05], pupil: "#2a6fd6" }),
  ];
  if (!baby) parts.push(ell([-0.15, -0.14, 0], [0.13, 0.22, 0.2], hair, { res: [3, 8] }));
  return parts;
}

// Toad: a big white mushroom cap with spots over a small face.
function toad(spots) {
  const capC = [-0.02, 0.12, 0], capR = [0.31, 0.24, 0.33];
  return [
    ell([0.02, -0.05, 0], [0.2, 0.19, 0.19], SKIN, { res: [5, 9] }),
    ell(capC, capR, WHITE, { lat: [-0.15, Math.PI / 2], res: [4, 10] }),
    ...[[1, 0.5, 0], [0, 0.55, 1], [0, 0.55, -1], [-1, 0.5, 0], [0.1, 1, 0]].map((d) =>
      decal(onEll(capC, capR, d), capC, [0.085, 0.085], spots, 0.04)),
    ...eyes([0.02, -0.05, 0], [0.2, 0.19, 0.19], { up: 0.1, spread: 0.3, size: [0.022, 0.05], pupil: INK, white: INK }),
  ];
}

// Yoshi and Birdo: a round head, a big snout, eyes on top.
function dino(color, { birdo = false } = {}) {
  const parts = [ell([-0.03, 0.02, 0], [0.22, 0.24, 0.22], color, { res: [5, 9] })];
  if (birdo) {
    parts.push(ell([0.24, -0.02, 0], [0.15, 0.075, 0.075], color, { res: [3, 8] }));
    parts.push(decal([0.39, -0.02, 0], [0.24, -0.02, 0], [0.045, 0.045], "#7a1d3a", 0.04));
    for (const s of [-1, 1]) parts.push(ell([-0.04, 0.26, s * 0.07], [0.06, 0.055, 0.08], "#e5302c", { res: [3, 6] }));
  } else {
    parts.push(ell([0.2, -0.02, 0], [0.18, 0.14, 0.17], color, { res: [4, 9] }));
    parts.push(ell([0.13, -0.1, 0], [0.16, 0.075, 0.15], WHITE, { res: [3, 8] }));
    parts.push(ell([-0.18, 0.05, 0], [0.06, 0.09, 0.05], "#e5302c", { res: [2, 5] })); // the red crest behind
  }
  for (const s of [-1, 1]) {
    const c = [0.07, 0.19, s * 0.08], r = [0.06, 0.1, 0.06];
    parts.push(ell(c, r, WHITE, { res: [3, 6] }));
    parts.push(decal(onEll(c, r, [1, 0.1, s * 0.25]), c, [0.022, 0.04], INK, 0.05));
  }
  return parts;
}

// Koopa Troopa, Bowser Jr., Bowser and Dry Bones: a head with a beak-like snout.
function koopa({ skin, snout, hair, horns, bandana, sockets, big = false }) {
  const R = big ? [0.27, 0.25, 0.26] : HR;
  const parts = [
    ell(O, R, skin, { res: [5, 9] }),
    ell([0.19, -0.07, 0], big ? [0.17, 0.11, 0.17] : [0.13, 0.08, 0.13], snout, { res: [3, 8] }),
  ];
  if (sockets) {
    for (const s of [-1, 1]) parts.push(decal(onEll(O, R, [0.85, 0.15, s * 0.38]), O, [0.05, 0.06], "#2b2633", 0.04));
  } else {
    parts.push(...eyes(O, R, { up: 0.2, spread: 0.34, size: [0.035, 0.05], pupil: INK }));
  }
  if (hair) parts.push(ell([-0.1, 0.18, 0], big ? [0.16, 0.12, 0.17] : [0.1, 0.08, 0.06], hair, { res: [3, 7] }));
  if (horns) for (const s of [-1, 1]) parts.push(ell([-0.02, 0.27, s * 0.15], [0.035, 0.1, 0.035], horns, { res: [3, 5], tilt: -0.3 }));
  if (bandana) parts.push(ell([0, -0.17, 0], [0.22, 0.05, 0.22], bandana, { res: [2, 9] }));
  return parts;
}

// Donkey Kong and Diddy Kong: a brown head, a pale muzzle and face, a tuft or a cap.
function ape(fur, { cap } = {}) {
  const parts = [
    ell(O, [0.25, 0.25, 0.25], fur, { res: [5, 9] }),
    ell([0.16, -0.07, 0], [0.13, 0.1, 0.17], "#e6bd8e", { res: [3, 8] }),
    ell([0.13, 0.06, 0], [0.13, 0.1, 0.16], "#e6bd8e", { res: [3, 8] }),
    ...eyes([0.13, 0.06, 0], [0.13, 0.1, 0.16], { up: 0.15, spread: 0.36, size: [0.028, 0.04], pupil: INK }),
  ];
  if (cap) {
    parts.push(ell([-0.01, 0.05, 0], [0.26, 0.23, 0.26], cap, { lat: [0.15, Math.PI / 2], res: [3, 10] }));
    parts.push(ell([0.17, 0.08, 0], [0.12, 0.025, 0.17], cap, { res: [2, 8] }));
  } else {
    parts.push(ell([-0.02, 0.22, 0], [0.08, 0.07, 0.07], fur, { res: [2, 6] }));
  }
  return parts;
}

// King Boo: a big round ghost with a crown and a grin.
function ghost() {
  const R = [0.3, 0.29, 0.3];
  return [
    ell(O, R, "#f1f2fa", { res: [6, 10] }),
    ell([-0.02, 0.29, 0], [0.1, 0.07, 0.1], GOLD, { res: [2, 6] }),
    decal(onEll(O, R, [0.85, -0.35, 0]), O, [0.11, 0.05], "#b8203f", 0.04),
    ...eyes(O, R, { up: 0.2, spread: 0.34, size: [0.04, 0.06], pupil: "#2b1a33", white: "#2b1a33", pupilSize: [0.015, 0.025] }),
  ];
}

// Anyone else: a helmet in their colour with a dark visor.
function helmet(color) {
  const R = [0.26, 0.26, 0.26];
  return [ell(O, R, color, { res: [6, 10] }), decal(onEll(O, R, [1, 0.05, 0]), O, [0.17, 0.075], "#16192a", 0.04)];
}

const BUILDS = {
  Mario: () => capped("#e1251b"),
  Luigi: () => capped("#2f9e44"),
  Wario: () => capped("#f2c81a", { mustache: "#2a1d14", nose: [0.085, 0.08, 0.09] }),
  Waluigi: () => capped("#6b3fa0", { mustache: "#2a1d14", nose: [0.1, 0.05, 0.05], noseAt: [0.27, -0.03, 0] }),
  "Baby Mario": () => capped("#e1251b", { baby: true }),
  "Baby Luigi": () => capped("#2f9e44", { baby: true }),
  Peach: () => princess("#f7d34a"),
  Daisy: () => princess("#c8742b"),
  "Baby Peach": () => princess("#f7d34a", { baby: true }),
  "Baby Daisy": () => princess("#c8742b", { baby: true }),
  Toad: () => toad("#e1251b"),
  Toadette: () => toad("#ef5fa7"),
  Yoshi: (c) => dino(c),
  Birdo: (c) => dino(c, { birdo: true }),
  "Koopa Troopa": () => koopa({ skin: "#f4d35e", snout: "#f4d35e" }),
  "Bowser Jr.": () => koopa({ skin: "#b6d45a", snout: "#f1dfa8", hair: "#e0442a", bandana: WHITE }),
  Bowser: () => koopa({ skin: "#e0b94a", snout: "#f1dfa8", hair: "#e0442a", horns: "#f3eedf", big: true }),
  "Dry Bones": () => koopa({ skin: "#ece6d6", snout: "#ece6d6", sockets: true }),
  "Donkey Kong": () => ape("#7a4a22"),
  "Diddy Kong": () => ape("#8f5a2c", { cap: "#d42a24" }),
  "King Boo": () => ghost(),
};

const cache = new Map();
export function headParts(name, color = "#9aa3c7") {
  const key = `${name}|${color}`;
  if (!cache.has(key)) cache.set(key, (BUILDS[name] || helmet)(color));
  return cache.get(key);
}

export const HEAD_BUILDS = Object.keys(BUILDS);
