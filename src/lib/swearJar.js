// The swear jar: every curse said in the post-night interview recordings (transcripts in data/), shown on the
// Stats page. Written out by hand from the transcripts, like the news quotes, and censored here. Each entry is
// one thing said: season and week (stored numbers, so the playoffs are week 6 of Season 0), who said it (a
// league player's name, or null when the recording doesn't make clear who: "From the crowd"), what was said,
// and n, how many curses are in it. "Oh my god" isn't counted.
export const CURSES = [
  { season: 1, week: 3, by: null, said: "Holy s**t", n: 1 },
  { season: 1, week: 4, by: null, said: "Holy s**t", n: 1 },
  { season: 1, week: 5, by: "Grech9", said: "I don't give a s**t", n: 1 },
  { season: 1, week: 6, by: "licia", said: "The f*** ties movement", n: 1 },
  { season: 1, week: 6, by: "licia", said: "What are your thoughts on the f*** f*** ties movement?", n: 2 },
  { season: 1, week: 6, by: "Matty G", said: "I kick Kieran's a**", n: 1 },
  { season: 1, week: 6, by: "Matty G", said: "You're all going to be on the f***ing board", n: 1 },
  { season: 1, week: 6, by: null, said: "It's just a f***ing bureaucracy", n: 1 },
  { season: 1, week: 6, by: null, said: "A horseshoe up your a** the entire f***ing game", n: 2 },
  { season: 1, week: 6, by: null, said: "F***ing nunchuck noob", n: 1 },
  { season: 1, week: 6, by: "Matty G", said: "I s**t my pants. I s**t the f***ing bed.", n: 3 },
  { season: 1, week: 6, by: "gsote", said: "Matthew was talking so much s**t on the forum", n: 1 },
  { season: 1, week: 6, by: "gsote", said: "I put belt to a**", n: 1 },
];

// One season's jar: the total, the count for each week (in order, weeks with none left out), and everyone who
// swore, most first (ties share a place; the crowd, by: null, is ranked like anyone else), each with their
// worst line (the one with the most curses in it; the first on a tie).
export function swearJar(curses, season) {
  const list = curses.filter((c) => c.season === season);
  const weeks = new Map(), people = new Map();
  for (const c of list) {
    weeks.set(c.week, (weeks.get(c.week) || 0) + c.n);
    const p = people.get(c.by) || { by: c.by, n: 0, worst: null };
    p.n += c.n;
    if (!p.worst || c.n > p.worst.n) p.worst = c;
    people.set(c.by, p);
  }
  const ranked = [...people.values()].sort((a, b) => b.n - a.n);
  ranked.forEach((p, i) => { p.place = i && p.n === ranked[i - 1].n ? ranked[i - 1].place : i + 1; });
  return {
    total: list.reduce((t, c) => t + c.n, 0),
    weeks: [...weeks.entries()].sort((a, b) => a[0] - b[0]).map(([week, n]) => ({ week, n })),
    people: ranked,
  };
}
