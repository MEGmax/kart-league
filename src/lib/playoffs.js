// The playoff field and bracket, from the ranked standings (pure; tested in tests/playoffs-lib.test.js).
//
// league.settings.playoffSpots is the bracket size. With a wild card (playInRacers ≥ 2), the top
// playoffSpots − 1 go straight in and the next playInRacers race a play-in for the last spot: they all race
// the same cup(s) together and the highest total takes the wild card, seeded last. If there aren't at least
// two players left for the play-in, the top playoffSpots are simply in.

// Standard seeding order: 1 v 8, 4 v 5, 2 v 7, 3 v 6, …
export function bracketOrder(n) {
  let order = [1];
  while (order.length < n) {
    const m = order.length * 2;
    order = order.flatMap((s) => [s, m + 1 - s]);
  }
  return order;
}

export function roundName(matches) {
  return matches === 1 ? "Final" : matches === 2 ? "Semifinals" : matches === 4 ? "Quarterfinals" : `Round of ${matches * 2}`;
}

export function playoffFormat(L) {
  const spots = Math.max(2, Number(L.playoffSpots) || 4);
  const field = Math.max(0, Math.floor(Number(L.playInRacers) || 0));
  return { spots, playInRacers: field >= 2 ? field : 0, perRound: Math.max(1, Number(L.playoffCupsPerRound) || 1) };
}

// ranked: standings rows in rank order. Returns
//   direct  – rows that are in outright
//   playIn  – rows racing for the wild card ([] when there's no play-in)
//   bubble  – the next few rows outside the field
//   slots   – bracket seeds 1..n as { seed, s, note } (the wild card is { seed, s: null, note: "Wild card" })
//   rounds  – [[slotA, slotB], …] per round; first-round byes are hidden, later rounds show byes advancing
//   size    – bracket size (a power of two, 0 when there's no bracket)
export function playoffPicture(ranked, L) {
  const { spots, playInRacers } = playoffFormat(L);
  const contenders = playInRacers ? ranked.slice(spots - 1, spots - 1 + playInRacers) : [];
  const playIn = contenders.length >= 2 ? contenders : [];
  const direct = ranked.slice(0, playIn.length ? spots - 1 : spots);
  const fieldEnd = direct.length + playIn.length;
  const bubble = ranked.slice(fieldEnd, fieldEnd + 3);

  const slots = direct.map((s, i) => ({ seed: i + 1, s, note: null }));
  if (playIn.length) slots.push({ seed: spots, s: null, note: "Wild card" });

  const n = slots.length;
  const size = n >= 2 ? 2 ** Math.ceil(Math.log2(n)) : 0;
  const rounds = [];
  if (size) {
    const order = bracketOrder(size);
    const slot = (seed) => slots[seed - 1] || { seed: null, s: null, note: "Bye" };
    let current = [];
    for (let i = 0; i < size; i += 2) current.push([slot(order[i]), slot(order[i + 1])]);
    rounds.push(current);
    while (current.length > 1) {
      const next = [];
      for (let i = 0; i < current.length; i += 2) {
        const adv = (mt) => (mt[1].note === "Bye" ? mt[0] : mt[0].note === "Bye" ? mt[1] : { seed: null, s: null, note: "TBD" });
        next.push([adv(current[i]), adv(current[i + 1])]);
      }
      current = next;
      rounds.push(current);
    }
    // A first-round "match" against a bye isn't played; hide it.
    rounds[0] = rounds[0].filter((mt) => mt[0].note !== "Bye" && mt[1].note !== "Bye");
  }
  return { direct, playIn, bubble, slots, rounds, size, byes: size - n };
}

// The bracket filled in from the playoff cups raced. pic: playoffPicture(); cups: the season's playoff cups in
// the order raced, each { id, cup, res: [{ p, pts }] } (league racers only). The play-in is every cup raced
// only by play-in racers: the highest total takes the wild card. A match is decided by the cups, not used by
// an earlier round, that both its racers are in (several on aggregate, or one cup the whole round raced
// together): the higher total advances; a tie, or no cup yet, leaves it undecided. Returns
//   playIn   – { cups, totals: [{ s, pts, raced }], winner } or null
//   rounds   – per round [{ a, b, cups, winner: "a" | "b" | null }], a and b slots with pts (null until raced);
//              first-round byes hidden, as in playoffPicture
//   champion – the final's winner (a standings row), or null
export function playoffResults(pic, cups) {
  const has = (c, id) => c.res.some((r) => r.p === id);
  const ptsIn = (list, id) => list.reduce((a, c) => a + c.res.filter((r) => r.p === id).reduce((x, r) => x + r.pts, 0), 0);
  const used = new Set();
  let playIn = null, wild = null;
  if (pic.playIn.length) {
    const ids = new Set(pic.playIn.map((s) => s.player.id));
    const pc = cups.filter((c) => c.res.length && c.res.every((r) => ids.has(r.p)));
    pc.forEach((c) => used.add(c.id));
    const totals = pic.playIn.map((s) => ({ s, pts: ptsIn(pc, s.player.id), raced: pc.some((c) => has(c, s.player.id)) }));
    const top = Math.max(...totals.filter((t) => t.raced).map((t) => t.pts));
    const leaders = totals.filter((t) => t.raced && t.pts === top);
    wild = pc.length && leaders.length === 1 ? leaders[0].s : null;
    playIn = { cups: pc, totals, winner: wild };
  }
  if (!pic.size) return { playIn, rounds: [], champion: null };

  const slotOf = (seed) => {
    const x = pic.slots[seed - 1];
    if (!x) return { seed: null, s: null, note: "Bye" };
    return x.note === "Wild card" && wild ? { seed: x.seed, s: wild, note: null } : x;
  };
  const decide = ([a, b]) => {
    if (a.note === "Bye" || b.note === "Bye") return { a, b, cups: [], winner: a.note === "Bye" ? "b" : "a", bye: true };
    if (!a.s || !b.s) return { a, b, cups: [], winner: null };
    const mc = cups.filter((c) => !used.has(c.id) && has(c, a.s.player.id) && has(c, b.s.player.id));
    if (!mc.length) return { a, b, cups: [], winner: null };
    const pa = ptsIn(mc, a.s.player.id), pb = ptsIn(mc, b.s.player.id);
    return { a: { ...a, pts: pa }, b: { ...b, pts: pb }, cups: mc, winner: pa > pb ? "a" : pb > pa ? "b" : null };
  };
  const advance = (m) => {
    const w = m.winner === "a" ? m.a : m.winner === "b" ? m.b : null;
    return w ? { seed: w.seed, s: w.s, note: null } : { seed: null, s: null, note: "TBD" };
  };

  const order = bracketOrder(pic.size);
  let current = [];
  for (let i = 0; i < pic.size; i += 2) current.push([slotOf(order[i]), slotOf(order[i + 1])]);
  const rounds = [];
  for (;;) {
    const played = current.map(decide);
    played.forEach((m) => m.cups.forEach((c) => used.add(c.id)));
    rounds.push(played);
    if (played.length === 1) break;
    const next = [];
    for (let i = 0; i < played.length; i += 2) next.push([advance(played[i]), advance(played[i + 1])]);
    current = next;
  }
  const final = rounds[rounds.length - 1][0];
  const champion = final.winner && !final.bye ? (final.winner === "a" ? final.a.s : final.b.s) : null;
  rounds[0] = rounds[0].filter((m) => !m.bye);
  return { playIn, rounds, champion };
}
