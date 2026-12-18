// Pictures and GIFs in League news comments (schema v20). A picked photo is redrawn on a canvas as a JPEG at
// most 1600px on its longest side (which drops EXIF, so no GPS or camera details), a GIF file is kept as it is
// so it still moves (8 MB at most), and both go to the private "comment-media" bucket as <user id>/<name>.
// GIFs from GIPHY are kept as their link (src/lib/giphy.js). Comments are members-only, so pictures are shown
// through short-lived signed URLs.
import { sb } from "./supabaseClient";

export const MEDIA_BUCKET = "comment-media";
export const MAX_ATTACHMENTS = 4;
export const MAX_GIF_BYTES = 8 * 1024 * 1024;
const MAX_SIDE = 1600;
const store = () => sb.storage.from(MEDIA_BUCKET);

// ---- pure ----

// Does a file start like a GIF ("GIF87a"/"GIF89a")?
export function isGifBytes(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  return b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61;
}

// A width and height scaled down (never up) to fit in max × max.
export function fitSize(w, h, max = MAX_SIDE) {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
}

// How big to draw an attachment in a comment: within maxW × maxH, keeping its shape.
export function shownSize(a, maxW, maxH) {
  const w = a.w || maxW, h = a.h || maxH;
  const s = Math.min(1, maxW / w, maxH / h);
  return { w: Math.round(w * s), h: Math.round(h * s) };
}

// The stored files among a comment's attachments.
export const mediaPaths = (atts) => (atts || []).filter((a) => (a.kind === "image" || a.kind === "gif") && a.path).map((a) => a.path);

// "a picture", "a GIF", "2 pictures", "a picture and a GIF" — for text that stands in for a comment's pictures.
export function attachmentWords(atts) {
  const pics = (atts || []).filter((a) => a.kind === "image").length;
  const gifs = (atts || []).length - pics;
  const one = (n, word) => (n === 1 ? `a ${word}` : `${n} ${word}s`);
  return [pics && one(pics, "picture"), gifs && one(gifs, "GIF")].filter(Boolean).join(" and ");
}

// ---- browser ----

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("That picture couldn't be opened. Try a JPEG, PNG or GIF."));
    img.src = url;
  });
}

// A picked file, ready to show and upload: { kind: 'image'|'gif', blob, preview (object URL), w, h }.
export async function prepareFile(file) {
  const head = new Uint8Array(await file.slice(0, 6).arrayBuffer());
  const preview = URL.createObjectURL(file);
  try {
    const img = await loadImage(preview);
    const w = img.naturalWidth, h = img.naturalHeight;
    if (isGifBytes(head)) {
      if (file.size > MAX_GIF_BYTES) throw new Error("That GIF is too big. GIFs can be up to 8 MB.");
      return { kind: "gif", blob: file, preview, w, h };
    }
    const size = fitSize(w, h);
    const c = document.createElement("canvas");
    c.width = size.w; c.height = size.h;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; // a see-through PNG gets a white background rather than black
    ctx.fillRect(0, 0, size.w, size.h);
    ctx.drawImage(img, 0, 0, size.w, size.h);
    const blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("That picture couldn't be saved."))), "image/jpeg", 0.85));
    URL.revokeObjectURL(preview);
    return { kind: "image", blob, preview: URL.createObjectURL(blob), w: size.w, h: size.h };
  } catch (e) {
    URL.revokeObjectURL(preview);
    throw e;
  }
}

const needsUpdate = (e) => /bucket not found/i.test((e && e.message) || "");

// Uploads the picked files and returns the attachments to post (GIPHY ones pass straight through). If one
// upload fails, the ones already sent are removed again.
export async function uploadAttachments(userId, items) {
  const done = [];
  const out = [];
  try {
    for (const it of items) {
      if (it.kind === "giphy") { out.push(it.attachment); continue; }
      const ext = it.kind === "gif" ? "gif" : "jpg";
      const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      const path = `${userId}/${name}.${ext}`;
      const up = await store().upload(path, it.blob, { contentType: ext === "gif" ? "image/gif" : "image/jpeg", upsert: false });
      if (up.error) {
        throw new Error(needsUpdate(up.error)
          ? "Pictures in comments need the latest database update: an admin re-runs supabase/schema.sql."
          : "That picture didn't upload. Try again.");
      }
      done.push(path);
      out.push({ kind: it.kind, path, w: it.w, h: it.h });
    }
  } catch (e) {
    if (done.length) await store().remove(done).catch(() => {});
    throw e;
  }
  return out;
}

export async function removeMedia(paths) {
  if (paths && paths.length) await store().remove(paths).catch(() => {});
}

// Everything in your folder (before your account is deleted: SQL can't delete Storage files).
export async function removeAllMedia(userId) {
  const { data } = await store().list(userId, { limit: 1000 });
  await removeMedia((data || []).map((f) => `${userId}/${f.name}`));
}

// Signed URLs for stored pictures, { path: url }, kept for most of their hour so pictures don't reload every
// time the comments refresh.
const signed = new Map(); // path -> { url, until }
export async function mediaUrls(paths) {
  const now = Date.now();
  const need = [...new Set(paths)].filter((p) => !(signed.get(p) && signed.get(p).until > now));
  if (need.length) {
    const { data } = await store().createSignedUrls(need, 3600);
    for (const d of data || []) if (d.signedUrl && d.path) signed.set(d.path, { url: d.signedUrl, until: now + 50 * 60 * 1000 });
  }
  const out = {};
  for (const p of paths) if (signed.get(p)) out[p] = signed.get(p).url;
  return out;
}
