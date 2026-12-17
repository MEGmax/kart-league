// "Your season in review" (src/lib/seasonReview.js) on the real Season 1 fixture.
import { describe, expect, it } from "vitest";
import { compute, normalize } from "../src/lib/standings.js";
import { headToHead } from "../src/lib/rivals.js";
import { NEWS } from "../src/lib/news.js";
import { NEWSLETTERS, newsletterEmail } from "../src/lib/newsletters.js";
import { commentsFor, firstNames, newsFor, reviewIssue, seasonReview } from "../src/lib/seasonReview.js";
import season1 from "./fixtures/season1.json";

const st = normalize(season1);
const m = compute(st, { season: 1 });
const h = headToHead(m);
const player = (n) => ({ ...st.players.find((p) => p.name === n), userId: `u-${n}` });
const issue = NEWSLETTERS.find((n) => n.personal);

const news = [
  { slug: "a", headline: "Gerrard wins", dek: "Gerrard (gsote) wins again.", kicker: "Week 1", racers: ["gsote", "licia"],
    body: [{ p: "Alicia (licia) came second." }, { quote: "Easy.", by: "Gerrard, after Week 1" }, { quote: "Next time.", by: "Alicia" }] },
  { slug: "b", headline: "Matthew answers", dek: "Commissioner Matthew (Matty G) speaks.", kicker: "Week 2", racers: ["Matty G"],
    body: [{ quote: "No comment.", by: "Matthew, after Week 2" }] },
];

describe("who's who in the news", () => {
  it("reads each racer's first name from the stories", () => {
    expect(Object.fromEntries(firstNames(news))).toEqual({ gsote: "Gerrard", licia: "Alicia", "Matty G": "Matthew" });
  });

  it("finds a racer's stories and the quotes they said", () => {
    const g = newsFor("gsote", news);
    expect(g.first).toBe("Gerrard");
    expect(g.stories.map((s) => s.slug)).toEqual(["a"]);
    expect(g.quotes.map((q) => q.quote)).toEqual(["Easy."]);
    expect(newsFor("licia", news).quotes.map((q) => q.quote)).toEqual(["Next time."]);
    expect(newsFor("JJ Siwa", news)).toMatchObject({ first: null, stories: [], quotes: [] });
  });

  it("knows every racer in the real League news", () => {
    const names = firstNames(NEWS);
    for (const s of NEWS) for (const r of s.racers) expect(names.has(r)).toBe(true);
  });
});

describe("comments", () => {
  const comments = [
    { story: "a", userId: "u1", body: "Fraud @[Matty G](11111111-1111-4111-8111-111111111111)", likes: 3 },
    { story: "a", userId: "u1", body: "Again", likes: 0 },
    { story: "b", userId: "u1", body: "", likes: 5, deleted: true },
    { story: "b", userId: "u2", body: "Not mine", likes: 9 },
  ];
  it("counts a racer's own comments, likes and stories, and picks the most liked, with tags as @Name", () => {
    expect(commentsFor("u1", comments, news)).toEqual({ count: 2, stories: 1, likes: 3, top: { text: "Fraud @Matty G", likes: 3, story: "a", headline: "Gerrard wins" } });
    expect(commentsFor("u3", comments, news)).toEqual({ count: 0, stories: 0, likes: 0, top: null });
  });
});

describe("a racer's review", () => {
  it("has their numbers, standing and rivals", () => {
    const r = seasonReview({ m, h, players: st.players, player: player("gsote"), comments: [], season: 1, news });
    expect(r).toMatchObject({ first: "Gerrard", rank: 1, sheet: { cups: 12, wins: 9, podiums: 12 } });
    // Rivals go by first name and handle when the stories name them.
    const real = seasonReview({ m, h, players: st.players, player: player("gsote"), comments: [], season: 1 });
    expect(real.bestVs.name).toMatch(/^[A-Z][a-z]+ \(.+\)$/);
    expect(seasonReview({ m, h, players: st.players, player: { id: "nobody", name: "Nobody" }, comments: [], season: 1, news })).toBeNull();
  });

  it("renders for every racer with no missing values, and leaves comments out when they can't be read", () => {
    for (const p of st.players) {
      const r = seasonReview({ m, h, players: st.players, player: player(p.name), comments: [], season: 1 });
      if (!r) continue;
      const { subject, html, text } = newsletterEmail(reviewIssue(r, issue));
      expect(subject).toMatch(/, your Season 1 in review$/);
      expect(text).not.toMatch(/undefined|NaN|null|\[object/);
      expect(html).toContain("{{unsubscribe}}");
      expect(text).toContain("IN THE COMMENTS");
      const signedOut = seasonReview({ m, h, players: st.players, player: player(p.name), comments: null, season: 1 });
      expect(newsletterEmail(reviewIssue(signedOut, issue)).text).not.toContain("IN THE COMMENTS");
    }
  });

  it("labels a losing 'best' record as the closest matchup", () => {
    const r = seasonReview({ m, h, players: st.players, player: player("unphyt"), comments: [], season: 1, news });
    const facts = reviewIssue(r, issue).blocks.find((b) => b.facts).facts;
    const best = facts.find(([k]) => k === "Best record against" || k === "Closest matchup");
    if (best && r.bestVs.w <= r.bestVs.l) expect(best[0]).toBe("Closest matchup");
  });
});
