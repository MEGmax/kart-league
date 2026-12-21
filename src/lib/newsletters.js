// The league newsletter: one issue after each cup night (and before the playoffs), written fresh each time
// from that night's results and interview, newest first. An admin sends an issue from Admin › Newsletter
// (send_newsletter, schema v18); anyone can read it at #/newsletter/<slug>. Like the news stories, numbers
// are as of the day the issue is written, so they're written out rather than computed, and quotes are only
// ever taken from the interview transcripts (data/), never invented.
//
// An issue: slug, date (written), subject, preheader (the line mail apps show after the subject), kicker,
// title, and blocks:
//   { p }                                   a paragraph
//   { h }                                   a section heading
//   { quote, by }                           a pull quote
//   { table: { head: [...], rows: [[...]] } } a small table (first column bold)
//   { list: [{ title, p }] }                 numbered steps
//   { stories: [slug, ...] }                 League news stories as cards (picture, headline, dek, link)
//   { button: { label, path } }              a call to action; path is a site route like "#/playoffs"
//   { stats: [{ value, label, note }] }      big numbers, three to a row
// A personal issue (personal: "season-review", with a season) has no blocks of its own: every member gets
// their own copy, built from their season when it's sent (src/lib/seasonReview.js, send_personal_newsletter).
//   { facts: [[label, value], ...] }         label-and-value rows
// {{name}} in a paragraph is the reader's display name (the sender fills it in).
import { NEWS } from "./news.js";

// Where links in emails point, wherever the email was sent from.
export const PUBLIC_SITE = "https://megmax.github.io/kart-league/";

export const NEWSLETTERS = [
  {
    slug: "season-1-review",
    personal: "season-review",
    season: 1,
    trophy: "the Golden Mushroom",
    date: "2026-12-17",
    subject: "Your Season 0 in review",
    preheader: "Your numbers, your headlines and what you said: your Season 0 in one email.",
    kicker: "Season 0 · Your season in review",
    title: "Your season in review",
    blocks: [],
  },
  {
    slug: "season-1-playoffs",
    date: "2026-12-17",
    subject: "Playoff Sunday: six racers, one title",
    preheader: "The field, how the night works, the nunchuck ban, and the two racers who've beaten Gerrard.",
    kicker: "Playoff edition · Season 0",
    title: "It all comes down to Sunday",
    blocks: [
      { p: "Hi {{name}}," },
      { p: "Five weeks, 24 cups and eight racers later, the regular season is over and the standings are locked. On Sunday, December 20, six of them race for the Season 0 title. The play-in, the semifinals and the final all happen that night, and every round is a single cup." },
      { h: "The field" },
      {
        table: {
          head: ["Seed", "Racer", "Rating", "Cup wins"],
          rows: [
            ["1", "Gerrard (gsote)", "522", "17 of 22"],
            ["2", "Kieran (Kieran4145)", "449", "5 of 7"],
            ["3", "Matthew (Matty G)", "412", "4 of 22"],
            ["Play-in", "Lucas (Grech9)", "376", "0 of 6"],
            ["Play-in", "Alicia (licia)", "363", "1 of 23"],
            ["Play-in", "Jake (JJ Siwa)", "351", "0 of 9"],
          ],
        },
      },
      { p: "Ratings are the league's skill rating, as the season ended. Shared cup wins count for everyone who shared them." },
      { h: "How Sunday works" },
      {
        list: [
          { title: "The play-in", p: "Lucas, Alicia and Jake race one cup for the last playoff spot. The highest score takes the wild card, and a tie at the top goes to a single-race runoff." },
          { title: "The semifinals", p: "All four race one cup together. Gerrard faces the wild card, and Kieran faces Matthew: in each pairing, the higher score goes through." },
          { title: "The final", p: "The two semifinal winners race one cup for the title, the same night." },
          { title: "Steering controls only", p: "The commissioner's nunchuck ban starts with the playoffs, a season early, and covers every racer." },
        ],
      },
      { h: "The storylines" },
      { p: "Gerrard won 17 of the 22 cups Gerrard raced, both of the league's 60-point cups included, and starts as the clear favourite. But of Gerrard's 22 cups, five went to someone else, and Kieran or Matthew won every one of them. Those two meet each other in the semifinal. Kieran is the only racer with a winning record against Gerrard, 3-2, and hasn't raced since Week 4. In the play-in, Lucas and Alicia couldn't be closer: in Week 5's six cups, each finished ahead of the other three times." },
      { stories: ["gerrard-the-favourite", "play-in-preview", "nunchucks-banned-for-playoffs"] },
      { quote: "I like to be the underdog in these situations. I know I'm going to be first, and I know I'm going to come home with the Mushroom Cup once this is all said and done.", by: "Lucas, after Week 5" },
      { h: "Before Sunday" },
      { p: "The bracket fills in on the site as the night goes. Got a pick for champion? Reply to this email." },
      { button: { label: "See the bracket", path: "#/playoffs" } },
    ],
  },
];

export const newsletterBySlug = (slug) => NEWSLETTERS.find((n) => n.slug === slug) || null;
export const newsletterPath = (slug) => `#/newsletter/${slug}`;

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// {{name}} survives escaping (no special characters), so it can be filled in after rendering.
const C = {
  page: "#EEF0F7", card: "#FFFFFF", navy: "#1E2571", red: "#DC251D", ink: "#12163A", muted: "#5A6080",
  line: "#E1E4F0", gold: "#FFD23F", goldInk: "#1A1300", link: "#1E5BD8",
};
const FONT = "'Barlow', 'Helvetica Neue', Arial, sans-serif";

function storyCard(story, site) {
  const href = `${site}news/${story.slug}/`;
  const img = `${site}assets/news/og/${story.slug}.jpg`;
  return `<tr><td style="padding:0 0 20px">
<a href="${esc(href)}" style="text-decoration:none;color:${C.ink}">
<img src="${esc(img)}" width="552" alt="" style="display:block;width:100%;max-width:552px;height:auto;border-radius:8px;border:0">
<p style="margin:10px 0 2px;font-size:13px;font-weight:600;color:${C.muted}">${esc(story.kicker)}</p>
<p style="margin:0 0 4px;font-size:18px;line-height:1.3;font-weight:800;color:${C.ink}">${esc(story.headline)}</p>
<p style="margin:0;font-size:15px;line-height:1.45;color:${C.muted}">${esc(story.dek)}</p>
</a></td></tr>`;
}

function blockHtml(b, site) {
  if (b.p != null) return `<p style="margin:0 0 16px;font-size:16px;line-height:1.55">${esc(b.p)}</p>`;
  if (b.h != null) return `<h2 style="margin:28px 0 12px;font-size:20px;line-height:1.25;font-weight:800;color:${C.ink}">${esc(b.h)}</h2>`;
  if (b.quote != null) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr>
<td style="border-left:4px solid ${C.gold};padding:4px 0 4px 16px">
<p style="margin:0;font-size:19px;line-height:1.4;font-weight:700;font-style:italic;color:${C.ink}">&ldquo;${esc(b.quote)}&rdquo;</p>
<p style="margin:8px 0 0;font-size:14px;color:${C.muted}">${esc(b.by)}</p></td></tr></table>`;
  }
  if (b.table) {
    const th = b.table.head.map((h, i) => `<th align="${i >= 2 ? "right" : "left"}" style="padding:8px 6px;font-size:13px;font-weight:600;color:${C.muted};border-bottom:2px solid ${C.line}">${esc(h)}</th>`).join("");
    const rows = b.table.rows.map((r) => `<tr>${r.map((c, i) => `<td align="${i >= 2 ? "right" : "left"}" style="padding:9px 6px;font-size:15px;border-bottom:1px solid ${C.line};${i === 1 ? "font-weight:700;" : ""}${i === 0 ? `color:${C.muted};` : ""}">${esc(c)}</td>`).join("")}</tr>`).join("");
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border-collapse:collapse"><tr>${th}</tr>${rows}</table>`;
  }
  if (b.list) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px">${b.list.map((it, i) => `<tr>
<td valign="top" width="36" style="padding:0 0 14px"><div style="width:26px;height:26px;line-height:26px;border-radius:13px;background:${C.navy};color:#fff;text-align:center;font-size:14px;font-weight:700">${i + 1}</div></td>
<td valign="top" style="padding:2px 0 14px"><p style="margin:0 0 2px;font-size:16px;font-weight:700">${esc(it.title)}</p><p style="margin:0;font-size:15px;line-height:1.5;color:${C.muted}">${esc(it.p)}</p></td></tr>`).join("")}</table>`;
  }
  if (b.stories) {
    const cards = b.stories.map((slug) => NEWS.find((s) => s.slug === slug)).filter(Boolean).map((s) => storyCard(s, site)).join("");
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 8px">${cards}</table>`;
  }
  if (b.stats) {
    const cell = (x) => x ? `<td valign="top" width="33%" style="padding:12px 10px;background:#F5F6FB;border-radius:8px">
<p style="margin:0;font-size:26px;line-height:1.1;font-weight:800;color:${C.navy}">${esc(x.value)}</p>
<p style="margin:4px 0 0;font-size:13px;font-weight:700;color:${C.ink}">${esc(x.label)}</p>
${x.note ? `<p style="margin:2px 0 0;font-size:12px;color:${C.muted}">${esc(x.note)}</p>` : ""}</td>` : `<td width="33%"></td>`;
    const rows = [];
    for (let i = 0; i < b.stats.length; i += 3) rows.push(b.stats.slice(i, i + 3));
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="6" style="margin:0 -6px 14px;border-collapse:separate">${rows.map((r) => `<tr>${[0, 1, 2].map((i) => cell(r[i])).join("")}</tr>`).join("")}</table>`;
  }
  if (b.facts) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border-collapse:collapse">${b.facts.map(([k, v]) => `<tr>
<td valign="top" width="40%" style="padding:9px 8px 9px 0;font-size:14px;color:${C.muted};border-bottom:1px solid ${C.line}">${esc(k)}</td>
<td valign="top" style="padding:9px 0;font-size:15px;font-weight:700;border-bottom:1px solid ${C.line}">${esc(v)}</td></tr>`).join("")}</table>`;
  }
  if (b.button) {
    return `<p style="margin:20px 0 8px"><a href="${esc(site + b.button.path)}" style="display:inline-block;background:${C.gold};color:${C.goldInk};font-weight:700;font-size:16px;text-decoration:none;padding:13px 22px;border-radius:999px">${esc(b.button.label)}</a></p>`;
  }
  return "";
}

function blockText(b, site) {
  if (b.p != null) return b.p;
  if (b.h != null) return `${b.h.toUpperCase()}\n${"-".repeat(b.h.length)}`;
  if (b.quote != null) return `"${b.quote}"\n  - ${b.by}`;
  if (b.table) return [b.table.head.join(" | "), ...b.table.rows.map((r) => r.join(" | "))].join("\n");
  if (b.list) return b.list.map((it, i) => `${i + 1}. ${it.title}: ${it.p}`).join("\n");
  if (b.stories) {
    return b.stories.map((slug) => NEWS.find((s) => s.slug === slug)).filter(Boolean)
      .map((s) => `* ${s.headline}\n  ${s.dek}\n  ${site}news/${s.slug}/`).join("\n\n");
  }
  if (b.stats) return b.stats.map((x) => `${x.label}: ${x.value}${x.note ? ` (${x.note})` : ""}`).join("\n");
  if (b.facts) return b.facts.map(([k, v]) => `${k}: ${v}`).join("\n");
  if (b.button) return `${b.button.label}: ${site}${b.button.path}`;
  return "";
}

// Renders an issue: { subject, html, text }. For the email (the default), {{name}} and {{unsubscribe}} are
// left for the sender to fill in per person; with web: true (the site's #/newsletter page) they're filled
// with webName (default "racer") and a link to the account page.
export function newsletterEmail(issue, { leagueName = "National Kart League", site = PUBLIC_SITE, web = false, webName = "racer" } = {}) {
  const view = `${site}${newsletterPath(issue.slug)}`;
  const unsub = web ? `${site}#/account` : "{{unsubscribe}}";
  const fillName = (s) => (web ? s.split("{{name}}").join(esc(webName)) : s);
  const body = issue.blocks.map((b) => blockHtml(b, site)).join("\n");
  const logo = `${site}brand/nkl-round.png`;
  const stripe = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td height="6" width="50%" style="background:${C.navy};font-size:0;line-height:0">&nbsp;</td>
<td height="6" width="4" style="background:#ffffff;font-size:0;line-height:0">&nbsp;</td>
<td height="6" style="background:${C.red};font-size:0;line-height:0">&nbsp;</td></tr></table>`;

  const html = fillName(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${esc(issue.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.page};font-family:${FONT};color:${C.ink}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(issue.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};padding:20px 10px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${C.card};border-radius:12px;overflow:hidden">
<tr><td style="background:${C.navy};padding:18px 24px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td valign="middle" style="padding-right:12px"><img src="${esc(logo)}" width="44" height="44" alt="NKL" style="display:block;border:0;border-radius:22px"></td>
<td valign="middle"><p style="margin:0;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#C9CDEB">${esc(leagueName)}</p>
<p style="margin:2px 0 0;font-size:15px;font-weight:700;color:#ffffff">The newsletter</p></td></tr></table>
</td></tr>
<tr><td>${stripe}</td></tr>
<tr><td style="padding:26px 24px 8px">
<p style="margin:0 0 6px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${C.red}">${esc(issue.kicker)}</p>
<h1 style="margin:0 0 20px;font-size:30px;line-height:1.15;font-weight:800;color:${C.ink}">${esc(issue.title)}</h1>
${body}
</td></tr>
<tr><td style="padding:16px 24px 24px;border-top:1px solid ${C.line}">
<p style="margin:0 0 6px;font-size:13px;line-height:1.5;color:${C.muted}">${web
    ? `This is the ${esc(leagueName)} newsletter. Members get it by email: turn it on or off in <a href="${esc(unsub)}" style="color:${C.link}">your account</a>.`
    : `You get this because you're a member of the ${esc(leagueName)}. Forward it to anyone who'd like it. <a href="${esc(view)}" style="color:${C.link}">Read it on the site</a> · <a href="${esc(unsub)}" style="color:${C.link}">Unsubscribe</a>`}</p>
</td></tr>
</table></td></tr></table>
</body></html>`);

  const text = fillName([
    `${leagueName.toUpperCase()}: THE NEWSLETTER`,
    issue.kicker,
    "",
    issue.title,
    "",
    ...issue.blocks.map((b) => blockText(b, site)).filter(Boolean).flatMap((t) => [t, ""]),
    "--",
    web ? `Email settings: ${unsub}` : `You get this because you're a member of the ${leagueName}.\nRead it on the site: ${view}\nUnsubscribe: ${unsub}`,
  ].join("\n"));

  return { subject: issue.subject, html, text };
}
