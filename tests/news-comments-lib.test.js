import { describe, expect, it } from "vitest";
import { afterVote, ago, markSeen, threads, unseen } from "../src/lib/newsComments.js";

describe("news comments (pure parts)", () => {
  it("groups replies under their comment, in order", () => {
    const rows = [{ id: "a" }, { id: "b" }, { id: "r1", parentId: "a" }, { id: "r2", parentId: "b" }, { id: "r3", parentId: "a" }, { id: "x", parentId: "gone" }];
    expect(threads(rows).map((t) => [t.id, t.replies.map((r) => r.id)])).toEqual([["a", ["r1", "r3"]], ["b", ["r2"]], ["x", []]]);
  });

  it("moves the counts when you like, switch to dislike, and take it back", () => {
    let c = { likes: 2, dislikes: 1, myVote: 0 };
    c = afterVote(c, 1); expect(c).toEqual({ likes: 3, dislikes: 1, myVote: 1 });
    c = afterVote(c, -1); expect(c).toEqual({ likes: 2, dislikes: 2, myVote: -1 });
    c = afterVote(c, 0); expect(c).toEqual({ likes: 2, dislikes: 1, myVote: 0 });
  });

  it("tracks which replies and tags you've seen", () => {
    const activity = [{ id: "1" }, { id: "2" }, { id: "3" }];
    expect(unseen(activity, ["2"]).map((a) => a.id)).toEqual(["1", "3"]);
    expect(markSeen(["2", "old"], ["1"], activity)).toEqual(["2", "1"]);
  });

  it("says how long ago", () => {
    const now = Date.parse("2026-12-10T12:00:00Z");
    expect(ago("2026-12-10T11:59:30Z", now)).toBe("just now");
    expect(ago("2026-12-10T11:15:00Z", now)).toBe("45 min ago");
    expect(ago("2026-12-10T07:00:00Z", now)).toBe("5 h ago");
    expect(ago("2026-12-09T07:00:00Z", now)).toBe("yesterday");
    expect(ago("2026-12-01T07:00:00Z", now)).toBe("Dec 1");
  });
});
