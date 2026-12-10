// The box for writing a League news comment or reply. Typing "@" suggests league members to tag (arrow keys
// and Enter, or tap); a picked tag reads "@Name" here and is stored by id when posted (src/lib/mentions.js).
// Ctrl/⌘+Enter posts.
import { useEffect, useRef, useState } from "react";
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
  const [text, setText] = useState(initial ? initial.text : "");
  const [picked, setPicked] = useState(initial ? initial.picked : []);
  const [tq, setTq] = useState(null); // the tag being typed: { query, start }
  const [active, setActive] = useState(0);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef(null);
  const caretTo = useRef(null);
  const trimmed = text.trim();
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

  async function send(e) {
    if (e) e.preventDefault();
    if (!trimmed || sending || trimmed.length > MAX) return;
    setSending(true); setErr("");
    try {
      await onPost(toStored(trimmed, picked));
      setText(""); setPicked([]); setTq(null);
    } catch (x) {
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
      {err && <Typography role="alert" sx={{ color: colors.red, mb: 1 }}>{err}</Typography>}
      <Stack direction="row" spacing={1}>
        <Button type="submit" variant="contained" disabled={!trimmed || sending || trimmed.length > MAX}>{sending ? "Posting…" : label}</Button>
        {onCancel && <Button color="inherit" onClick={onCancel} disabled={sending}>Cancel</Button>}
      </Stack>
    </Box>
  );
}
