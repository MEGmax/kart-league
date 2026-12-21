// "Your season in review": a newsletter issue that's different for every racer, built from the league's own
// data when an admin sends it (Admin › Newsletter, send_personal_newsletter in schema v19). Pure: tested in
// tests/season-review-lib.test.js. The numbers come from compute()/playerSheet(), the mentions and quotes from
// the League news stories (NEWS), and the comments from story_comments().
import { NEWS } from "./news.js";
import { playerSheet } from "./playerStats.js";
import { playerSlug, seasonName } from "./standings.js";
import { plainText } from "./mentions.js";
import { playoffPicture, roundName } from "./playoffs.js";

const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const one = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, "");
const record = (r) => `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}`;

// The stories call racers "Gerrard (gsote)": each player name's first name, from the stories' own text.
export function firstNames(news = NEWS) {
  const out = new Map();
  for (const s of news) {
    const text = [s.dek, ...s.body.map((b) => b.p || "")].join(" ");
    for (const m of text.matchAll(/([A-Z][a-z]+) \(([^()]{1,40})\)/g)) {
      if (s.racers.includes(m[2]) && !out.has(m[2])) out.set(m[2], m[1]);
    }
  }
  return out;
}

// Stories a racer is in (newest first), and the pull quotes they said ("Gerrard, after Week 5" is Gerrard's).
export function newsFor(playerName, news = NEWS) {
  const first = firstNames(news).get(playerName) || null;
  const stories = news.filter((s) => s.racers.includes(playerName));
  const said = new RegExp(`^${(first || playerName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  const quotes = [];
  for (const s of news) {
    for (const b of s.body) if (b.quote && said.test(b.by) && !quotes.some((q) => q.quote === b.quote)) quotes.push({ quote: b.quote, by: b.by, slug: s.slug, headline: s.headline });
  }
  return { first, stories, quotes };
}

// What a racer said in the comments: comments are { story, userId, body, likes, deleted } for every story.
export function commentsFor(userId, comments, news = NEWS) {
  const mine = (comments || []).filter((c) => userId && c.userId === userId && !c.deleted && (c.body || (c.attachments && c.attachments.length)));
  if (!mine.length) return { count: 0, stories: 0, likes: 0, top: null };
  // The most liked one with words in it (a picture can't be quoted).
  const top = mine.filter((c) => plainText(c.body).trim())
    .sort((a, b) => (b.likes || 0) - (a.likes || 0) || (b.at || "").localeCompare(a.at || ""))[0];
  const story = top && news.find((s) => s.slug === top.story);
  return {
    count: mine.length,
    stories: new Set(mine.map((c) => c.story)).size,
    likes: mine.reduce((n, c) => n + (c.likes || 0), 0),
    top: top ? { text: plainText(top.body).trim(), likes: top.likes || 0, story: top.story, headline: story ? story.headline : "" } : null,
  };
}

// A racer's playoffs: the cups after the regular season (weeks after seasonWeeks) they raced, in order, each
// with its round and the other league racers' scores, or null when the season had no playoff cups. The last
// playoff cup is the final; one raced only by the play-in racers is the play-in; the rest are bracket rounds
// in order. made: how they were in the playoff field ("direct", "play-in" or null).
export function playoffRun(m, league, playerId) {
  const W = Number(league && league.seasonWeeks) || Infinity;
  const cups = m.cups.filter((c) => (Number(c.week) || 1) > W);
  if (!cups.length) return null;
  const pic = playoffPicture(m.ranked, league);
  const playIn = new Set(pic.playIn.map((r) => r.player.id));
  const made = playIn.has(playerId) ? "play-in" : pic.direct.some((r) => r.player.id === playerId) ? "direct" : null;
  const last = cups[cups.length - 1];
  const rounds = [];
  let k = 0;
  for (const c of cups) {
    const res = m.cupInfo.get(c.id).res.filter((r) => r.p);
    const me = res.find((r) => r.p === playerId);
    if (!me) continue;
    let round;
    if (c === last) round = "Final";
    else if (playIn.size && res.every((r) => playIn.has(r.p))) round = "Play-in";
    else { k += 1; round = roundName(Math.max(1, pic.size / 2 ** k)); }
    const tied = res.filter((r) => r.pts === me.pts).length > 1;
    rounds.push({ cupId: c.id, round, pts: me.pts, rank: me.rank, won: me.rank === 1 && !tied, tied, others: res.filter((r) => r !== me).map((r) => ({ id: r.p, pts: r.pts })) });
  }
  const champion = rounds.length > 0 && rounds[rounds.length - 1].round === "Final" && rounds[rounds.length - 1].won;
  return { made, rounds, champion };
}

// Everything one racer's review says, or null if they didn't race this season. comments: null when they
// can't be read (signed out), which leaves the comments part out.
//   m: compute(state, { season }); h: headToHead(m); player: a state.players entry.
export function seasonReview({ m, h, players, player, comments = [], season, league = null, news = NEWS }) {
  const sheet = playerSheet(m, h, player.id);
  if (!sheet) return null;
  const s = m.byId.get(player.id);
  const at = m.ranked.findIndex((r) => r.player.id === player.id);
  const firsts = firstNames(news);
  const nameOf = (id) => {
    const p = players.find((x) => x.id === id);
    if (!p) return "someone";
    return firsts.has(p.name) ? `${firsts.get(p.name)} (${p.name})` : p.name;
  };
  const inNews = newsFor(player.name, news);
  return {
    season,
    player: { id: player.id, name: player.name, slug: playerSlug(players, player) },
    first: inNews.first || player.name,
    rank: at >= 0 ? at + 1 : null,
    ranked: m.ranked.length,
    minCups: m.minCups || 0,
    rating: s.rating == null ? null : Math.round(s.rating),
    ratingStart: s.ratingStart == null ? null : Math.round(s.ratingStart),
    ratingHigh: s.ratingHigh == null ? null : Math.round(s.ratingHigh),
    sheet,
    bestVs: sheet.bestVs ? { name: nameOf(sheet.bestVs.id), ...sheet.bestVs } : null,
    worstVs: sheet.worstVs ? { name: nameOf(sheet.worstVs.id), ...sheet.worstVs } : null,
    stories: inNews.stories,
    quotes: inNews.quotes,
    comments: comments == null ? null : commentsFor(player.userId, comments, news),
    playoffs: league ? named(playoffRun(m, league, player.id), nameOf) : null,
  };
}

const named = (run, nameOf) => run && { ...run, rounds: run.rounds.map((x) => ({ ...x, others: x.others.map((o) => ({ ...o, name: nameOf(o.id) })) })) };

// "the semifinal" from roundName()'s "Semifinals".
const roundText = (round) => (round === "Play-in" ? "the play-in" : `the ${round.toLowerCase().replace(/s$/, "")}`);

// One playoff cup in words: "won the semifinal 57–51 against Alicia (licia)".
function roundLine(x) {
  const r = roundText(x.round);
  if (x.others.length === 1) {
    const o = x.others[0];
    if (x.tied) return `tied ${r} ${x.pts}–${o.pts} with ${o.name}`;
    return x.won ? `won ${r} ${x.pts}–${o.pts} against ${o.name}` : `lost ${r} ${x.pts}–${o.pts} to ${o.name}`;
  }
  const best = x.others.slice().sort((a, b) => b.pts - a.pts)[0];
  return x.won ? `won ${r} with ${x.pts}, ahead of ${x.others.map((o) => `${o.name} (${o.pts})`).join(" and ")}`
    : `finished ${ordinal(x.rank)} in ${r} with ${x.pts}, behind ${best.name} (${best.pts})`;
}

// The playoffs paragraph, or null for a racer who wasn't in them (or a season without playoff cups).
export function playoffText(run, { seasonLabel, trophy } = {}) {
  if (!run || (!run.rounds.length && !run.made)) return null;
  if (!run.rounds.length) return `You made the ${run.made === "play-in" ? "play-in" : "playoffs"}, but didn't race on playoff night.`;
  const lines = run.rounds.map(roundLine);
  const said = lines.length === 1 ? lines[0] : `${lines.slice(0, -1).join(", ")}, then ${lines[lines.length - 1]}`;
  if (run.champion) return `You ${said}. You're the ${seasonLabel} champion${trophy ? `, and ${trophy} is yours` : ""}.`;
  return `In the playoffs, you ${said}.`;
}

// The review as a newsletter issue for newsletterEmail(): the same look as every other issue.
export function reviewIssue(r, issue) {
  const x = r.sheet;
  const blocks = [{ p: "Hi {{name}}," }];
  blocks.push({
    p: `${seasonName(r.season)} is in the books${r.playoffs && r.playoffs.champion ? ", and you're its champion" : ""}. You raced ${x.cups} of its ${x.held} cups${r.rank ? ` and finished ${ordinal(r.rank)} of the ${r.ranked} ranked racers` : ""}. Here's your season: the numbers, the headlines and what you had to say.`,
  });

  blocks.push({ h: "Your numbers" });
  blocks.push({
    stats: [
      r.rank ? { value: ordinal(r.rank), label: "Regular season", note: `of ${r.ranked} ranked racers` } : { value: "Unranked", label: "Regular season", note: r.minCups ? `ranked from ${plural(r.minCups, "cup")}` : null },
      r.rating != null ? { value: String(r.rating), label: "Rating", note: r.ratingStart != null ? `started at ${r.ratingStart}${r.ratingHigh != null && r.ratingHigh > r.rating && r.ratingHigh > r.ratingStart ? `, high ${r.ratingHigh}` : ""}` : null } : { value: String(x.cups), label: "Cups raced", note: `of ${x.held}` },
      { value: String(x.wins), label: x.wins === 1 ? "Cup win" : "Cup wins", note: `of ${plural(x.cups, "cup")}` },
      { value: String(x.podiums), label: "Top-3 finishes", note: `${Math.round((x.podiums / x.cups) * 100)}% of your cups` },
      // Race wins only count cups entered race by race; say "of N races" only when that's every race.
      { value: String(x.raceWins), label: x.raceWins === 1 ? "Race win" : "Race wins", note: x.races && x.races >= x.cups * 4 ? `of ${plural(x.races, "race")}` : null },
      x.bestCup ? { value: String(x.bestCup.pts), label: "Best cup", note: `of ${x.bestCup.max}, cup ${x.bestCup.num}` } : { value: one(x.avgPts), label: "Points a cup" },
    ],
  });

  const rows = [];
  if (x.character) rows.push(["Main character", `${x.character.name} (${plural(x.character.cups, "cup")})`]);
  if (x.bestTrack) rows.push(["Best track", `${x.bestTrack.track} (${one(x.bestTrack.avgPts)} points a race over ${x.bestTrack.races} races)`]);
  rows.push(["Points a cup", one(x.avgPts)]);
  if (x.winStreak > 1) rows.push(["Longest win streak", plural(x.winStreak, "cup")]);
  if (r.bestVs) rows.push([r.bestVs.w > r.bestVs.l ? "Best record against" : "Closest matchup", `${r.bestVs.name}, ${record(r.bestVs)}`]);
  // Labels follow the record, so a losing "best" or a winning "worst" reads right. Both can't be "Closest
  // matchup": a winning worst means the best is winning too.
  if (r.worstVs) rows.push([r.worstVs.w > r.worstVs.l ? "Closest matchup" : "Toughest opponent", `${r.worstVs.name}, ${record(r.worstVs)}`]);
  blocks.push({ facts: rows });

  const po = playoffText(r.playoffs, { seasonLabel: seasonName(r.season), trophy: issue && issue.trophy });
  if (po) {
    blocks.push({ h: "Your playoffs" });
    blocks.push({ p: po });
  }

  blocks.push({ h: "In the news" });
  if (r.stories.length) {
    blocks.push({ p: `You were in ${plural(r.stories.length, "League news story", "League news stories")} this season.${r.stories.length > 3 ? " Here are the latest three." : ""}` });
    blocks.push({ stories: r.stories.slice(0, 3).map((s) => s.slug) });
    if (r.quotes.length) {
      blocks.push({ p: r.quotes.length === 1 ? "And you gave the league a quote:" : `And you gave the league ${r.quotes.length} quotes. The latest:` });
      blocks.push({ quote: r.quotes[0].quote, by: r.quotes[0].by });
    }
  } else {
    blocks.push({ p: `You didn't make the League news this season. Win a cup, start a feud or say something in the post-night interview, and ${seasonName(r.season + 1)} could be different.` });
  }

  // The comments part, when they could be read (null: signed out, so it's left out).
  const c = r.comments;
  if (c) {
    blocks.push({ h: "In the comments" });
    if (c.count) {
      blocks.push({ p: `You left ${plural(c.count, "comment")} on ${plural(c.stories, "story", "stories")}${c.likes ? ` and got ${plural(c.likes, "like")}` : ""}.${c.top ? ` ${c.top.likes ? "Your most liked:" : "Your latest:"}` : ""}` });
      if (c.top) {
        const text = c.top.text.length > 280 ? `${c.top.text.slice(0, 277).trimEnd()}…` : c.top.text;
        blocks.push({ quote: text, by: `You, on “${c.top.headline}”${c.top.likes ? ` · ${plural(c.top.likes, "like")}` : ""}` });
      }
    } else {
      blocks.push({ p: "You haven't commented on a story yet. Every story has comments: tell the league what you think, and tag a rival with @." });
    }
  }

  blocks.push({ p: `Thanks for racing in ${seasonName(r.season)}. See you on the grid.` });
  blocks.push({ button: { label: "See your full season", path: `#/standings/${encodeURIComponent(r.player.slug)}?season=${r.season}` } });

  return {
    ...issue,
    subject: `${r.first}, your ${seasonName(r.season)} in review`,
    title: `${r.first}'s ${seasonName(r.season)}`,
    blocks,
  };
}
