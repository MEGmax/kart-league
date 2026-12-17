// The Join page's results entry, pure (tested in tests/race-entry-lib.test.js): who has entered what in a live
// cup, which places in a race are already taken, and where entry goes next.
import { RACE_POINTS } from "./constants";

export const RACES = [1, 2, 3, 4];

// One row per racer who has entered anything for this cup, best total first.
export function liveRows(races, cupId) {
  const rs = races.filter((r) => r.cupId === cupId);
  const ids = [...new Set(rs.map((r) => r.playerId))];
  return ids
    .map((pid) => {
      const mine = rs.filter((r) => r.playerId === pid);
      return { pid, total: mine.reduce((a, r) => a + r.points, 0), races: mine };
    })
    .sort((a, b) => b.total - a.total);
}

// The character a racer used most in this cup (latest race wins ties), as finish_cup records it.
export function mainChar(races) {
  const n = {}, last = {};
  races.forEach((x) => { if (x.character) { n[x.character] = (n[x.character] || 0) + 1; last[x.character] = Math.max(last[x.character] || 0, x.race); } });
  return Object.keys(n).sort((a, b) => n[b] - n[a] || last[b] - last[a])[0] || "";
}

// The character to offer a racer: the one in their latest race of this cup, else their latest anywhere.
export function usualChar(races, cupId, pid) {
  if (!pid) return "";
  const mine = races.filter((r) => r.playerId === pid && r.character);
  const here = mine.filter((r) => r.cupId === cupId).sort((a, b) => b.race - a.race)[0];
  if (here) return here.character;
  const latest = mine.sort((a, b) => b.enteredAt - a.enteredAt)[0];
  return latest ? latest.character : "";
}

// Places already entered in one race of a cup by other racers: { [place]: [playerId, …] }.
export function takenPlaces(races, cupId, race, exceptPid) {
  const out = {};
  for (const r of races) {
    if (r.cupId !== cupId || r.race !== race || r.playerId === exceptPid) continue;
    (out[r.position] = out[r.position] || []).push(r.playerId);
  }
  return out;
}

// { [race]: place } for one racer.
export function placesOf(races, cupId, pid) {
  const out = {};
  for (const r of races) if (r.cupId === cupId && r.playerId === pid) out[r.race] = r.position;
  return out;
}

// The first race (1–4) without a place, or null when all four are in.
export function nextRace(places) {
  return RACES.find((n) => !places[n]) || null;
}

// Entering one race for everyone: after `pid`, the next racer in `order` (wrapping round) with no place in
// `race`, or null when everyone has one. `has(pid)` says whether a racer has that race in.
export function nextRacer(order, pid, has) {
  const i = order.indexOf(pid);
  for (let k = 1; k <= order.length; k++) {
    const next = order[(i + k) % order.length];
    if (next !== pid && !has(next)) return next;
  }
  return null;
}

// Each place's points, as race_points() in schema.sql.
export const pointsFor = (place) => RACE_POINTS[place - 1] ?? 0;

// Picks saved but not yet back from the database, so the screen moves on at once. pending: { [key]: { playerId,
// race, position (null = cleared), character } }, keyed by pendingKey(). withPending() is the cup's race rows
// as they will be; settledKeys() lists the picks the loaded rows now agree with, so they can be dropped.
export const pendingKey = (playerId, race) => `${playerId}|${race}`;

export function withPending(races, cupId, pending) {
  const keys = Object.keys(pending || {});
  if (!keys.length) return races;
  const out = races.filter((r) => r.cupId !== cupId || !pending[pendingKey(r.playerId, r.race)]);
  for (const k of keys) {
    const p = pending[k];
    if (p.position) out.push({ cupId, playerId: p.playerId, race: p.race, position: p.position, points: pointsFor(p.position), character: p.character || "", enteredAt: Number.MAX_SAFE_INTEGER });
  }
  return out;
}

export function settledKeys(races, cupId, pending) {
  return Object.keys(pending || {}).filter((k) => {
    const p = pending[k];
    const row = races.find((r) => r.cupId === cupId && r.playerId === p.playerId && r.race === p.race);
    return p.position ? !!row && row.position === p.position && (row.character || "") === (p.character || "") : !row;
  });
}
