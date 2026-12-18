// The box for writing a League news comment or reply. Typing "@" suggests league members to tag (arrow keys
// and Enter, or tap); a picked tag reads "@Name" here and is stored by id when posted (src/lib/mentions.js).
// Ctrl/⌘+Enter posts. Up to 4 pictures or GIFs: picked from the device, pasted, or found with GIF search
// (when GIPHY is set up, src/lib/giphy.js); they upload when the comment is posted (src/lib/commentMedia.js).
import { useEffect, useRef, useState } from "react";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import GifBoxOutlinedIcon from "@mui/icons-material/GifBoxOutlined";
import CloseIcon from "@mui/icons-material/Close";
import { useAuth } from "../context/AuthContext";
import { MAX_ATTACHMENTS, prepareFile, removeMedia, uploadAttachments } from "../lib/commentMedia";
import { giphyOn } from "../lib/giphy";
import GifPicker from "./GifPicker";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { insertTag, suggest, tagQuery, toStored } from "../lib/mentions";
import { useTaggable } from "../lib/newsComments";
import { colors } from "../theme";

const MAX = 1000;

export default function CommentComposer({ onPost, placeholder = "Add a comment…", label = "Post comment", initial, autoFocus, onCancel, minRows = 2 }) {
  const members = useTaggable();
  const { user } = useAuth();
  const [items, setItems] = useState([]); // pictures to post: { key, kind, preview, w, h, blob? , attachment? }
  const [gifs, setGifs] = useState(false);
  const fileInput = useRef(null);
  const [text, setText] = useState(initial ? initial.text : "");
  const [picked, setPicked] = useState(initial ? initial.picked : []);
  const [tq, setTq] = useState(null); // the tag being typed: { query, start }
  const [active, setActive] = useState(0);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef(null);
  const caretTo = useRef(null);
  const trimmed = text.trim();
  const room = MAX_ATTACHMENTS - items.length;
  const canSend = (!!trimmed || items.length > 0) && !sending && trimmed.length <= MAX;
  const options = tq ? suggest(members, tq.query) : [];
  const open = options.length > 0;

  useEffect(() => {
    if (caretTo.current == null || !input.current) return;
    const at = caretTo.current;
    caretTo.current = null;
    input.current.focus();
    input.current.setSelectionRange(at, at);
  }, [text]);

  useEffect(() => {
    if (autoFocus && input.current) {
      const end = input.current.value.length;
      input.current.focus();
      input.current.setSelectionRange(end, end);
    }
  }, [autoFocus]);

  function look(value, caret) {
    const found = tagQuery(value.slice(0, caret));
    setTq(found);
    setActive(0);
  }

  function pick(m) {
    if (!tq || !input.current) return;
    const caret = input.current.selectionStart ?? text.length;
    const next = insertTag(text, tq.start, caret, m);
    setPicked((p) => (p.some((x) => x.userId === m.userId) ? p : p.concat({ name: m.name, userId: m.userId })));
    caretTo.current = next.caret;
    setText(next.text);
    setTq(null);
  }

  // Previews are object URLs: let them go when they're removed or the box goes.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => () => itemsRef.current.forEach((it) => it.blob && URL.revokeObjectURL(it.preview)), []);

  async function addFiles(files) {
    const list = [...(files || [])].filter((f) => /^image\//.test(f.type) || /\.(gif|jpe?g|png|webp|heic)$/i.test(f.name || ""));
    if (!list.length) return;
    setErr("");
    if (list.length > room) setErr(`A comment can have at most ${MAX_ATTACHMENTS} pictures or GIFs.`);
    for (const f of list.slice(0, Math.max(0, room))) {
      try {
        const it = await prepareFile(f);
        setItems((old) => (old.length < MAX_ATTACHMENTS ? old.concat({ ...it, key: `${Date.now()}-${Math.random()}` }) : old));
      } catch (x) {
        setErr((x && x.message) || "That picture couldn't be added.");
      }
    }
  }
  function addGif(g) {
    setGifs(false);
    setItems((old) => (old.length < MAX_ATTACHMENTS
      ? old.concat({ key: `g-${g.id}-${Date.now()}`, kind: "giphy", preview: g.thumb.url, w: g.attachment.w, h: g.attachment.h, attachment: g.attachment, title: g.title })
      : old));
  }
  function drop(key) {
    setItems((old) => old.filter((it) => {
      if (it.key !== key) return true;
      if (it.blob) URL.revokeObjectURL(it.preview);
      return false;
    }));
  }
  function onPaste(e) {
    const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter((f) => /^image\//.test(f.type));
    if (files.length) { e.preventDefault(); addFiles(files); }
  }

  async function send(e) {
    if (e) e.preventDefault();
    if (!canSend) return;
    setSending(true); setErr("");
    let atts = [];
    try {
      atts = items.length ? await uploadAttachments(user.id, items) : [];
      await onPost(toStored(trimmed, picked), atts);
      items.forEach((it) => it.blob && URL.revokeObjectURL(it.preview));
      setText(""); setPicked([]); setTq(null); setItems([]);
    } catch (x) {
      await removeMedia(atts.filter((a) => a.path).map((a) => a.path));
      setErr((x && x.message) || "Couldn't post it.");
    }
    setSending(false);
  }

  function onKeyDown(e) {
    if (open) {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % options.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + options.length) % options.length); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(options[Math.min(active, options.length - 1)]); return; }
      if (e.key === "Escape") { e.preventDefault(); setTq(null); return; }
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(e);
    if (e.key === "Escape" && onCancel && !trimmed) onCancel();
  }

  const listId = useRef(`tags-${Math.random().toString(36).slice(2)}`).current;
  return (
    <Box component="form" onSubmit={send} sx={{ position: "relative" }}>
      <TextField
        value={text} placeholder={placeholder} fullWidth multiline minRows={minRows} maxRows={8} inputRef={input}
        onChange={(e) => { setText(e.target.value); look(e.target.value, e.target.selectionStart ?? e.target.value.length); }}
        onSelect={(e) => look(e.target.value, e.target.selectionStart ?? e.target.value.length)}
        onBlur={() => setTimeout(() => setTq(null), 150)}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        inputProps={{
          maxLength: MAX + 200, "aria-label": placeholder, role: "combobox", "aria-autocomplete": "list",
          "aria-expanded": open, "aria-controls": open ? listId : undefined,
          "aria-activedescendant": open ? `${listId}-${active}` : undefined,
        }}
        error={trimmed.length > MAX}
        helperText={trimmed.length > MAX - 150 ? `${trimmed.length}/${MAX}` : "Type @ to tag someone."}
      />
      {open && (
        <Paper id={listId} role="listbox" aria-label="People to tag" elevation={8}
          sx={{ position: "absolute", left: 0, right: { xs: 0, sm: "auto" }, minWidth: { sm: 260 }, top: "calc(100% - 22px)", zIndex: 5, py: 0.5, bgcolor: colors.raised }}>
          {options.map((m, i) => (
            <Box key={m.userId} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(m); }} onMouseEnter={() => setActive(i)}
              sx={{ px: 1.5, py: 1, cursor: "pointer", fontWeight: 600, bgcolor: i === active ? colors.hover : "transparent" }}>
              @{m.name}
            </Box>
          ))}
        </Paper>
      )}
      {items.length > 0 && (
        <Stack direction="row" spacing={1} sx={{ mb: 1.5, flexWrap: "wrap", rowGap: 1 }}>
          {items.map((it) => (
            <Box key={it.key} sx={{ position: "relative", width: 72, height: 72, borderRadius: 1, overflow: "hidden", bgcolor: colors.raised, flexShrink: 0 }}>
              <Box component="img" src={it.preview} alt={it.title || (it.kind === "image" ? "Picture to post" : "GIF to post")}
                sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              {it.kind !== "image" && (
                <Box sx={{ position: "absolute", left: 4, bottom: 4, px: 0.5, borderRadius: 0.5, bgcolor: "rgba(0,0,0,0.6)", color: "#fff", fontSize: 11, fontWeight: 700 }}>GIF</Box>
              )}
              <IconButton size="small" onClick={() => drop(it.key)} disabled={sending} aria-label="Remove this picture"
                sx={{ position: "absolute", top: 2, right: 2, p: 0.25, bgcolor: "rgba(0,0,0,0.6)", color: "#fff", "&:hover": { bgcolor: "rgba(0,0,0,0.8)" } }}>
                <CloseIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Box>
          ))}
        </Stack>
      )}
      {err && <Typography role="alert" sx={{ color: colors.red, mb: 1 }}>{err}</Typography>}
      <Stack direction="row" spacing={1} alignItems="center">
        <Button type="submit" variant="contained" disabled={!canSend}>{sending ? "Posting…" : label}</Button>
        {onCancel && <Button color="inherit" onClick={onCancel} disabled={sending}>Cancel</Button>}
        <Box sx={{ flex: 1 }} />
        <input ref={fileInput} type="file" accept="image/*" multiple hidden
          onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        <Tooltip title="Add a photo or GIF file">
          <span>
            <IconButton onClick={() => fileInput.current && fileInput.current.click()} disabled={sending || room <= 0} aria-label="Add a photo or GIF file" sx={{ color: colors.muted }}>
              <AddPhotoAlternateOutlinedIcon />
            </IconButton>
          </span>
        </Tooltip>
        {giphyOn() && (
          <Tooltip title="Find a GIF">
            <span>
              <IconButton onClick={() => setGifs(true)} disabled={sending || room <= 0} aria-label="Find a GIF" sx={{ color: colors.muted }}>
                <GifBoxOutlinedIcon />
              </IconButton>
            </span>
          </Tooltip>
        )}
      </Stack>
      {gifs && <GifPicker open onClose={() => setGifs(false)} onPick={addGif} />}
    </Box>
  );
}
