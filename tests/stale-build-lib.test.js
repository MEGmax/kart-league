import { describe, it, expect } from "vitest";
import { isChunkError, reloadAllowed, RETRY_MS } from "../src/lib/staleBuild.js";

describe("stale build detection", () => {
  it("recognises the errors browsers give for a missing lazy chunk", () => {
    expect(isChunkError(new TypeError("Failed to fetch dynamically imported module: https://x/kart-league/assets/StatsPage-abc.js"))).toBe(true);
    expect(isChunkError(new TypeError("error loading dynamically imported module"))).toBe(true); // Firefox
    expect(isChunkError(new TypeError("Importing a module script failed."))).toBe(true); // Safari
    expect(isChunkError(new Error("Unable to preload CSS for /kart-league/assets/x.css"))).toBe(true);
    expect(isChunkError({ name: "ChunkLoadError", message: "" })).toBe(true);
  });

  it("leaves ordinary crashes alone", () => {
    expect(isChunkError(new TypeError("Cannot read properties of undefined (reading 'name')"))).toBe(false);
    expect(isChunkError(null)).toBe(false);
    expect(isChunkError(undefined)).toBe(false);
  });

  it("reloads once, then not again straight away", () => {
    const now = 1_000_000;
    expect(reloadAllowed(null, now)).toBe(true);
    expect(reloadAllowed(now - 5000, now)).toBe(false);
    expect(reloadAllowed(now - RETRY_MS - 1, now)).toBe(true);
  });
});
