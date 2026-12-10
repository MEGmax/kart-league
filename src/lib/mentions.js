// @tags in League news comments. In the composer a tag reads "@Name"; it's stored as @[Name](<user id>) so it
// still points at the right person after a rename (post_comment in supabase/schema.sql reads the ids). Pure.

const TOKEN = /@\[([^\]\n]{1,60})\]\(([0-9a-f-]{36})\)/g;

// The stored body as pieces to draw: plain text and tags.
export function parseBody(body) {
  const out = [];
  let last = 0;
  for (const m of String(body || "").matchAll(TOKEN)) {
    if (m.index > last) out.push({ text: body.slice(last, m.index) });
    out.push({ tag: { name: m[1], userId: m[2] } });
    last = m.index + m[0].length;
  }
  if (last < String(body || "").length) out.push({ text: body.slice(last) });
  return out;
}

// The body as people read it.
export const plainText = (body) => String(body || "").replace(TOKEN, "@$1");

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The composer's text with each picked person's "@Name" turned into a stored tag. Longer names first, so
// "@Matty G" wins over "@Matty"; a name only counts when it isn't followed by more letters.
export function toStored(text, picked) {
  const seen = new Map();
  for (const p of picked || []) if (p && p.name && p.userId && !seen.has(p.name)) seen.set(p.name, p.userId);
  const names = [...seen.keys()].sort((a, b) => b.length - a.length);
  if (!names.length) return text;
  const re = new RegExp(`@(${names.map(escape).join("|")})(?![\\p{L}\\p{N}_])`, "gu");
  return text.replace(re, (all, name) => `@[${name.replace(/[\]\n]/g, "")}](${seen.get(name)})`);
}

// The tag being typed just before the caret: { query, start } (start = where the "@" is), or null.
// A query may hold spaces ("@Matty G") but not a new line, and stops at 24 characters.
export function tagQuery(before) {
  const m = /(^|[\s(])@([^@\n]{0,24})$/u.exec(before);
  return m ? { query: m[2], start: before.length - m[2].length - 1 } : null;
}

// Members whose name matches the query: names starting with it first, then containing it. At most `limit`.
export function suggest(members, query, limit = 5) {
  const q = query.trim().toLowerCase();
  const scored = [];
  for (const m of members || []) {
    const n = (m.name || "").toLowerCase();
    if (!n) continue;
    const at = q ? n.indexOf(q) : 0;
    if (at < 0) continue;
    scored.push([at === 0 ? 0 : 1, m]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).slice(0, limit).map((x) => x[1]);
}

// The composer after picking `member` for the tag that starts at `start` and runs to `caret`.
export function insertTag(text, start, caret, member) {
  const head = `${text.slice(0, start)}@${member.name} `;
  const tail = text.slice(caret).replace(/^ /, "");
  return { text: head + tail, caret: head.length };
}
