import { describe, expect, it } from "vitest";
import { NEWS } from "../src/lib/news";
import { badgeText, markRead, newsUpdate } from "../src/lib/newsUpdate";

const story = (slug, week, racers = []) => ({ slug, season: 1, week, date: `2026-12-0${week}`, racers });
const news = [story("c", 5, ["gsote"]), story("b", 5, ["Matty G"]), story("a", 3, ["gsote"])];

describe("newsUpdate", () => {
  it("is the newest week's stories, all unread at first", () => {
    const u = newsUpdate(news, null, null);
    expect(u.edition).toEqual({ season: 1, week: 5, date: "2026-12-05" });
    expect(u.stories.map((s) => s.slug)).toEqual(["c", "b"]);
    expect(u.unread.map((s) => s.slug)).toEqual(["c", "b"]);
  });

  it("drops stories already read and marks the ones you're in", () => {
    const u = newsUpdate(news, ["c"], "Matty G");
    expect(u.unread.map((s) => [s.slug, s.featuresYou])).toEqual([["b", true]]);
    expect(newsUpdate(news, ["b", "c"], null).unread).toEqual([]);
  });

  it("ignores older weeks even when unread", () => {
    expect(newsUpdate(news, ["b", "c"], "gsote").unread).toEqual([]);
  });

  it("names an edition that isn't a regular week", () => {
    const playoffs = [{ ...story("p", 6), edition: "Playoffs" }, ...news];
    expect(newsUpdate(playoffs, null, null).edition).toEqual({ season: 1, week: 6, name: "Playoffs", date: "2026-12-06" });
  });

  it("is empty with no news", () => {
    expect(newsUpdate([], [], null)).toEqual({ edition: null, stories: [], unread: [] });
  });
});

describe("markRead", () => {
  it("adds slugs once and forgets stories that no longer exist", () => {
    expect(markRead(["a", "gone"], ["b", "a"], news)).toEqual(["a", "b"]);
  });
});

describe("badgeText", () => {
  it("names both counts", () => {
    expect(badgeText(0, 0)).toBeUndefined();
    expect(badgeText(1, 0)).toBe("1 unclaimed result might be yours");
    expect(badgeText(2, 3)).toBe("2 unclaimed results might be yours, 3 new stories in League news");
  });
});

describe("NEWS", () => {
  it("is newest first, with unique slugs and complete stories", () => {
    const keys = (s) => `${s.season}-${String(s.week).padStart(2, "0")}-${s.date}`;
    for (let i = 1; i < NEWS.length; i++) expect(keys(NEWS[i - 1]) >= keys(NEWS[i])).toBe(true);
    expect(new Set(NEWS.map((s) => s.slug)).size).toBe(NEWS.length);
    for (const s of NEWS) {
      expect(s.headline && s.dek && s.kicker && s.byline).toBeTruthy();
      expect(s.body.every((b) => b.p || (b.quote && b.by))).toBe(true);
    }
  });

  it("has the playoffs, the season review and results then preview, as the latest edition", () => {
    expect(newsUpdate(NEWS, [], null).stories.map((s) => s.slug)).toEqual([
      "season-0-in-review", "gerrard-wins-season-0", "matthew-knocks-out-kieran", "alicia-by-one-point",
      "nunchucks-banned-for-playoffs", "gerrard-the-favourite", "play-in-preview",
    ]);
  });

  it("shows only the season review and the playoff results to someone who read the preview", () => {
    const read = ["nunchucks-banned-for-playoffs", "gerrard-the-favourite", "play-in-preview"];
    expect(newsUpdate(NEWS, read, "gsote").unread.map((s) => [s.slug, s.featuresYou])).toEqual([
      ["season-0-in-review", true], ["gerrard-wins-season-0", true], ["matthew-knocks-out-kieran", false], ["alicia-by-one-point", true],
    ]);
  });

  it("shows just the season review to someone who read the playoff results", () => {
    const read = ["gerrard-wins-season-0", "matthew-knocks-out-kieran", "alicia-by-one-point", "nunchucks-banned-for-playoffs", "gerrard-the-favourite", "play-in-preview"];
    expect(newsUpdate(NEWS, read, "licia").unread.map((s) => s.slug)).toEqual(["season-0-in-review"]);
  });
});
