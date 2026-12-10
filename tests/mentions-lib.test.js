import { describe, expect, it } from "vitest";
import { insertTag, parseBody, plainText, suggest, tagQuery, toStored } from "../src/lib/mentions.js";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

describe("mentions", () => {
  it("stores picked tags by id, longest name first, and only whole names", () => {
    const picked = [{ name: "Matty", userId: A }, { name: "Matty G", userId: B }];
    expect(toStored("@Matty G and @Matty, not @Mattyx", picked)).toBe(`@[Matty G](${B}) and @[Matty](${A}), not @Mattyx`);
    expect(toStored("@Ben hi", [])).toBe("@Ben hi");
    expect(toStored("hi @Ben", [{ name: "Ben", userId: A }, { name: "Ben", userId: B }])).toBe(`hi @[Ben](${A})`);
  });

  it("reads a stored body back as text and tags", () => {
    const body = `Nice @[Matty G](${B})! cc @[Ben](${A})`;
    expect(parseBody(body)).toEqual([
      { text: "Nice " }, { tag: { name: "Matty G", userId: B } }, { text: "! cc " }, { tag: { name: "Ben", userId: A } },
    ]);
    expect(plainText(body)).toBe("Nice @Matty G! cc @Ben");
    expect(parseBody("no tags")).toEqual([{ text: "no tags" }]);
    expect(parseBody("")).toEqual([]);
  });

  it("finds the tag being typed", () => {
    expect(tagQuery("hey @Mat")).toEqual({ query: "Mat", start: 4 });
    expect(tagQuery("@")).toEqual({ query: "", start: 0 });
    expect(tagQuery("hey @Matty G")).toEqual({ query: "Matty G", start: 4 });
    expect(tagQuery("email@site")).toBeNull();
    expect(tagQuery("@Ben\nnext")).toBeNull();
  });

  it("suggests members, names starting with the query first", () => {
    const members = [{ name: "Gerrard" }, { name: "Kieran" }, { name: "Ari" }, { name: "Matty G" }];
    expect(suggest(members, "k").map((m) => m.name)).toEqual(["Kieran"]);
    expect(suggest(members, "ar").map((m) => m.name)).toEqual(["Ari", "Gerrard"]);
    expect(suggest(members, "", 2).map((m) => m.name)).toEqual(["Ari", "Gerrard"]);
  });

  it("puts the picked name in place of what was typed", () => {
    expect(insertTag("hey @Ma there", 4, 7, { name: "Matty G" })).toEqual({ text: "hey @Matty G there", caret: 13 });
    expect(insertTag("@Ge", 0, 3, { name: "Gerrard" })).toEqual({ text: "@Gerrard ", caret: 9 });
  });
});
