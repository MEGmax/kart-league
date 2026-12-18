// The "someone tagged you" email (renderMention in supabase/functions/_shared/cupNightEmail.js).
import { describe, expect, it } from "vitest";
import { emailConfig, renderEmail } from "../supabase/functions/_shared/cupNightEmail.js";

const cfg = emailConfig({ SITE_URL: "https://site.test/kart-league/", SUPABASE_URL: "https://x.supabase.co" });
const row = {
  id: 7, kind: "mention", seq: 0, email: "cy@test.dev", display_name: "Cy", unsubscribe_token: "11111111-1111-4111-8111-111111111111",
  comment_id: "22222222-2222-4222-8222-222222222222", story: "gerrard-goes-perfect", story_title: "Gerrard goes <perfect>",
  comment_text: "@Cy you're next\nwatch out", comment_author: "Ben", comment_pictures: 1,
};

describe("the tag email", () => {
  it("says who tagged you, where and what they said, with a link to the comment", () => {
    const m = renderEmail(row, cfg);
    expect(m.subject).toBe("Ben tagged you in a comment");
    expect(m.text).toContain("Ben tagged you in a comment on “Gerrard goes <perfect>”:");
    expect(m.text).toContain("> @Cy you're next\n> watch out");
    expect(m.text).toContain("(and a picture)");
    expect(m.text).toContain("https://site.test/kart-league/#/news/gerrard-goes-perfect?comment=22222222-2222-4222-8222-222222222222");
    expect(m.text).toContain("#/unsubscribe/11111111-1111-4111-8111-111111111111?list=mentions");
    expect(m.html).toContain("Gerrard goes &lt;perfect&gt;");
    expect(m.html).not.toContain("<perfect>");
    expect(m.headers["List-Unsubscribe"]).toContain("&list=mentions");
    expect(m.attachments).toEqual([]);
  });

  it("copes with a picture-only comment and no headline", () => {
    const m = renderEmail({ ...row, comment_text: "", comment_pictures: 2, story_title: null }, cfg);
    expect(m.text).toContain("on a League news story:");
    expect(m.text).toContain("(2 pictures)");
    expect(m.text).not.toMatch(/undefined|null/);
  });
});
