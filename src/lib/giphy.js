// GIF search for comments, from GIPHY (https://developers.giphy.com). The key is GIPHY_API_KEY in
// constants.js; GIPHY keys are made to sit in a web page, so it's fine that the site's code shows it. Without
// one, the GIF search is hidden and people can still upload their own GIF files. Searches go from the
// visitor's browser straight to GIPHY; a picked GIF is kept in the comment as its GIPHY link (post_comment
// accepts only giphy.com links). GIPHY asks for "Powered by GIPHY" wherever its search is shown.
import { GIPHY_API_KEY } from "./constants";

const API = "https://api.giphy.com/v1/gifs/";
export const GIPHY_RATING = "pg-13";

export const giphyOn = (key = GIPHY_API_KEY) => !!key;

// Pure: the request for a search (or trending when there's no query).
export function giphyRequest({ key = GIPHY_API_KEY, query = "", offset = 0, limit = 24 } = {}) {
  const q = query.trim();
  const p = new URLSearchParams({ api_key: key, limit: String(limit), offset: String(offset), rating: GIPHY_RATING, bundle: "messaging_non_clips" });
  if (q) { p.set("q", q.slice(0, 50)); p.set("lang", "en"); }
  return `${API}${q ? "search" : "trending"}?${p}`;
}

const num = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
const okUrl = (u) => typeof u === "string" && u.length <= 600 && /^https:\/\/(media[0-9]*|i)\.giphy\.com\/[A-Za-z0-9/._~%?&=+-]+$/.test(u);

// Pure: one GIPHY result as { id, title, thumb: { url, w, h }, attachment } (the attachment is what the
// comment keeps), or null if it's missing what's needed. Animated WebP where GIPHY has it (about a quarter of
// the GIF's size): the 200px-wide copy for the picker, the original in a comment unless it's over 3 MB or
// wider than 640px, then the 200px-tall copy.
const MAX_FULL_BYTES = 3 * 1024 * 1024;
export function fromGiphy(g) {
  if (!g || !/^[A-Za-z0-9]{1,64}$/.test(g.id || "") || !g.images) return null;
  const size = (im) => {
    if (!im || !num(im.width) || !num(im.height)) return null;
    const url = okUrl(im.webp) ? im.webp : okUrl(im.url) ? im.url : null;
    const bytes = num(url === im.webp ? im.webp_size : im.size);
    return url ? { url, width: im.width, height: im.height, bytes } : null;
  };
  const pick = (...names) => names.map((n) => size(g.images[n])).find(Boolean);
  const thumb = pick("fixed_width", "fixed_width_downsampled", "fixed_height");
  const orig = size(g.images.original);
  const full = orig && num(orig.width) <= 640 && (!orig.bytes || orig.bytes <= MAX_FULL_BYTES) ? orig : pick("fixed_height", "fixed_width", "original");
  if (!thumb || !full) return null;
  const title = String(g.title || "").slice(0, 200);
  return {
    id: g.id, title,
    thumb: { url: thumb.url, w: num(thumb.width), h: num(thumb.height) },
    attachment: { kind: "giphy", id: g.id, url: full.url, w: num(full.width), h: num(full.height), title },
  };
}

// One page of results: { items, next } (next: the offset of the next page, or null).
export async function searchGifs({ query = "", offset = 0, signal } = {}) {
  const res = await fetch(giphyRequest({ query, offset }), { signal });
  if (!res.ok) throw new Error(res.status === 429 ? "GIF search is busy. Try again in a minute." : "GIF search isn't working right now.");
  const json = await res.json();
  const items = (json.data || []).map(fromGiphy).filter(Boolean);
  const p = json.pagination || {};
  const next = (p.offset || 0) + (p.count || 0);
  return { items, next: p.count && next < Math.min(p.total_count || 0, 499) ? next : null };
}
