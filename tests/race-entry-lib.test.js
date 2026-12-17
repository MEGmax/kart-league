import { describe, expect, it } from "vitest";
import { liveRows, mainChar, nextRace, nextRacer, placesOf, pointsFor, takenPlaces, usualChar } from "../src/lib/raceEntry";

const r = (cupId, playerId, race, position, character = "", enteredAt = 0) => ({ cupId, playerId, race, position, points: pointsFor(position), character, enteredAt });
const races = [
  r("c1", "a", 1, 1, "Luigi", 1), r("c1", "a", 2, 3, "Luigi", 2),
  r("c1", "b", 1, 2, "Yoshi", 3), r("c1", "b", 2, 1, "Mario", 4),
  r("c1", "c", 1, 2, "Toad", 5),
  r("c0", "d", 1, 1, "Bowser", 0),
];

describe("liveRows", () => {
  it("totals each racer in the cup, best first", () => {
    expect(liveRows(races, "c1").map((x) => [x.pid, x.total])).toEqual([["b", 27], ["a", 25], ["c", 12]]);
  });
});

describe("characters", () => {
  it("mainChar is the most used, latest race breaking a tie", () => {
    expect(mainChar(races.filter((x) => x.playerId === "b"))).toBe("Mario");
    expect(mainChar([])).toBe("");
  });

  it("usualChar is the latest in this cup, else the latest anywhere", () => {
    expect(usualChar(races, "c1", "b")).toBe("Mario");
    expect(usualChar(races, "c1", "d")).toBe("Bowser");
    expect(usualChar(races, "c1", "nobody")).toBe("");
    expect(usualChar(races, "c1", null)).toBe("");
  });
});

describe("places", () => {
  it("lists the places others have taken in a race, shared ones included", () => {
    expect(takenPlaces(races, "c1", 1, "a")).toEqual({ 2: ["b", "c"] });
    expect(takenPlaces(races, "c1", 2, null)).toEqual({ 1: ["b"], 3: ["a"] });
  });

  it("finds a racer's places and their next race", () => {
    expect(placesOf(races, "c1", "a")).toEqual({ 1: 1, 2: 3 });
    expect(nextRace({ 1: 1, 2: 3 })).toBe(3);
    expect(nextRace({ 2: 3 })).toBe(1);
    expect(nextRace({ 1: 1, 2: 2, 3: 3, 4: 4 })).toBeNull();
  });

  it("scores places like race_points()", () => {
    expect([1, 2, 3, 12].map(pointsFor)).toEqual([15, 12, 10, 0]);
  });
});

describe("nextRacer", () => {
  const order = ["a", "b", "c", "d"];
  it("moves down the list to the next racer without the race, wrapping round", () => {
    const has = (p) => ["b"].includes(p);
    expect(nextRacer(order, "a", has)).toBe("c");
    expect(nextRacer(order, "d", has)).toBe("a");
  });

  it("is null when everyone else has it", () => {
    expect(nextRacer(order, "a", (p) => p !== "a")).toBeNull();
  });
});

describe("pending picks", () => {
  it("shows saved picks and clears before the reload", async () => {
    const { withPending, settledKeys, pendingKey } = await import("../src/lib/raceEntry");
    const pending = {
      [pendingKey("a", 3)]: { playerId: "a", race: 3, position: 2, character: "Luigi" },
      [pendingKey("b", 1)]: { playerId: "b", race: 1, position: null },
    };
    const merged = withPending(races, "c1", pending);
    expect(merged.filter((x) => x.cupId === "c1" && x.playerId === "a").map((x) => [x.race, x.position, x.points])).toEqual([[1, 1, 15], [2, 3, 10], [3, 2, 12]]);
    expect(merged.some((x) => x.playerId === "b" && x.race === 1)).toBe(false);
    expect(settledKeys(races, "c1", pending)).toEqual([]);
    expect(settledKeys(merged, "c1", pending)).toEqual(["a|3", "b|1"]);
    expect(withPending(races, "c1", {})).toBe(races);
  });
});
