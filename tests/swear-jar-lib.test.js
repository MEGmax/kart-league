import { describe, it, expect } from "vitest";
import { CURSES, swearJar } from "../src/lib/swearJar.js";

describe("swearJar", () => {
  it("totals a season by week and by person, most first, with each person's worst line", () => {
    const curses = [
      { season: 1, week: 6, by: "a", said: "x", n: 1 },
      { season: 1, week: 3, by: null, said: "y", n: 1 },
      { season: 1, week: 6, by: "a", said: "z", n: 3 },
      { season: 1, week: 6, by: "b", said: "w", n: 2 },
      { season: 2, week: 1, by: "b", said: "v", n: 9 },
    ];
    const jar = swearJar(curses, 1);
    expect(jar.total).toBe(7);
    expect(jar.weeks).toEqual([{ week: 3, n: 1 }, { week: 6, n: 6 }]);
    expect(jar.people.map((p) => [p.by, p.n, p.place, p.worst.said])).toEqual([["a", 4, 1, "z"], ["b", 2, 2, "w"], [null, 1, 3, "y"]]);
  });

  it("shares a place on a tie and is empty for a season with no curses", () => {
    const jar = swearJar([{ season: 1, week: 1, by: "a", said: "x", n: 2 }, { season: 1, week: 1, by: "b", said: "y", n: 2 }], 1);
    expect(jar.people.map((p) => p.place)).toEqual([1, 1]);
    expect(swearJar(CURSES, 99)).toEqual({ total: 0, weeks: [], people: [] });
  });

  it("counts every censored word in each line, and shows none uncensored", () => {
    for (const c of CURSES) {
      expect(c.said.match(/\S*\*\S*/g)?.length ?? 0, c.said).toBe(c.n);
      expect(c.said).not.toMatch(/\b(fuck|shit|ass)\b/i);
    }
  });

  it("Season 0: 17 curses, 14 of them in the playoffs; the crowd first, then Matthew", () => {
    const jar = swearJar(CURSES, 1);
    expect(jar.total).toBe(17);
    expect(jar.weeks.find((w) => w.week === 6).n).toBe(14);
    expect(jar.people.slice(0, 2).map((p) => [p.by, p.n, p.place])).toEqual([[null, 6, 1], ["Matty G", 5, 2]]);
  });
});
