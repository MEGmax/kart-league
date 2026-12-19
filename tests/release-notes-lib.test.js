import { describe, it, expect } from "vitest";
import { parseLog, splitSubject, noteLines, toEntry, releaseNotes, byDay, unseen, dayLabel, PAST } from "../src/lib/releaseNotes.js";
import { readReleaseNotes } from "../scripts/lib/releaseNotesPlugin.js";

const rec = (hash, date, subject, body = "") => `${hash}\x1f${date}\x1f${subject}\x1f${body}\x1e\n`;
const LOG =
  rec("aaaaaaa1111", "2026-12-20T21:00:00+00:00", "Stats: a new board (schema v22)", "Tech details here.\n\nRelease-Note: see who wins most\nRelease-Note: tap a row for their season\n") +
  rec("bbbbbbb2222", "2026-12-20T10:00:00+00:00", "Tests: faster PGlite setup", "Release-Note: none\n") +
  rec("ccccccc3333", "2026-12-19T09:00:00-05:00", "Fix the podium on small phones") +
  rec("ddddddd4444", "2026-12-18T09:00:00+00:00", "Rename the league");

describe("release notes", () => {
  it("parses git log records", () => {
    const c = parseLog(LOG);
    expect(c).toHaveLength(4);
    expect(c[0]).toMatchObject({ hash: "aaaaaaa1111", subject: "Stats: a new board (schema v22)" });
    expect(c[0].body).toContain("Release-Note: see who wins most");
  });

  it("splits the area from the headline and drops schema notes", () => {
    expect(splitSubject("Comments: email people when they're tagged (schema v21)")).toEqual({ area: "Comments", title: "Email people when they're tagged" });
    expect(splitSubject("League news: a view count")).toEqual({ area: "League news", title: "A view count" });
    expect(splitSubject("Rename the league to National Kart League")).toEqual({ area: null, title: "Rename the league to National Kart League" });
    expect(splitSubject("Fix forgot password: reset links work").area).toBeNull();
    expect(splitSubject("The first version of the site: standings").area).toBeNull();
  });

  it("reads Release-Note lines, and none leaves the commit out", () => {
    expect(noteLines("x\nRelease-Note: one\nrelease note: two\n")).toEqual(["One", "Two"]);
    expect(noteLines("no trailers")).toEqual([]);
    expect(noteLines("Release-Note: none")).toBeNull();
  });

  it("builds entries, newest first, grouped by the day pushed", () => {
    const e = releaseNotes(LOG, {});
    expect(e.map((x) => x.id)).toEqual(["aaaaaaa", "ccccccc", "ddddddd"]);
    expect(e[0]).toMatchObject({ area: "Stats", title: "A new board", notes: ["See who wins most", "Tap a row for their season"], fix: false, day: "2026-12-20" });
    expect(e[1]).toMatchObject({ fix: true, day: "2026-12-19" });
    expect(byDay(e).map((d) => [d.day, d.items.length])).toEqual([["2026-12-20", 1], ["2026-12-19", 1], ["2026-12-18", 1]]);
  });

  it("PAST rewrites or hides old commits", () => {
    const c = { hash: "ddddddd4444", date: "2026-12-18T09:00:00Z", subject: "Rename the league", body: "" };
    expect(toEntry(c, { ddddddd: { hide: true } })).toBeNull();
    expect(toEntry(c, { ddddddd: { title: "Branding: a new name", notes: ["NKL"] } })).toMatchObject({ area: "Branding", title: "A new name", notes: ["NKL"] });
    // Trailers win over PAST notes.
    expect(toEntry({ ...c, body: "Release-Note: mine" }, { ddddddd: { notes: ["old"] } }).notes).toEqual(["Mine"]);
  });

  it("counts entries after the one you last saw", () => {
    const e = [{ id: "c" }, { id: "b" }, { id: "a" }];
    expect(unseen(e, "a")).toBe(2);
    expect(unseen(e, "c")).toBe(0);
    expect(unseen(e, null)).toBe(0);
    expect(unseen(e, "gone")).toBe(0);
  });

  it("labels days", () => {
    expect(dayLabel("2026-12-18")).toBe("Friday 18 December 2026");
  });

  it("works on this repo's real history", () => {
    const e = readReleaseNotes();
    expect(e.length).toBeGreaterThan(10);
    for (const x of e) {
      expect(x.title).toMatch(/^[A-Z0-9"]/);
      expect(x.title).not.toMatch(/schema v\d/i);
    }
    // Every PAST key is a real commit, so a typo can't silently do nothing (only when the history is all there).
    if (e.length > 60) {
      const hidden = Object.entries(PAST).filter(([, v]) => v.hide).map(([k]) => k);
      const ids = new Set(e.map((x) => x.id));
      for (const k of Object.keys(PAST)) if (!hidden.includes(k)) expect(ids.has(k), k).toBe(true);
    }
  });
});
