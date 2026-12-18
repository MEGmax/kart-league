// GIF search for a comment (GIPHY, src/lib/giphy.js): trending GIFs until you type, then results as you type,
// with more as you scroll. Tapping one adds it to the comment.
import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { searchGifs } from "../lib/giphy";
import { colors } from "../theme";

export default function GifPicker({ open, onClose, onPick }) {
  const phone = useMediaQuery("(max-width:599.95px)");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const asked = useRef(""); // the query the shown results are for

  // A new query: start over (after a short pause while typing).
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true); setError("");
      searchGifs({ query, signal: ctrl.signal })
        .then((r) => { asked.current = query; setItems(r.items); setNext(r.next); })
        .catch((e) => { if (e.name !== "AbortError") setError(e.message || "GIF search isn't working right now."); })
        .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    }, query ? 350 : 0);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query]);

  function more() {
    if (next == null || loading) return;
    setLoading(true);
    const q = asked.current;
    searchGifs({ query: q, offset: next })
      .then((r) => {
        if (asked.current !== q) return;
        setItems((old) => old.concat(r.items.filter((g) => !old.some((o) => o.id === g.id))));
        setNext(r.next);
      })
      .catch((e) => setError(e.message || "GIF search isn't working right now."))
      .finally(() => setLoading(false));
  }

  const cols = phone ? 2 : 3;
  // Masonry by hand: each GIF goes in the shortest column, so they keep their shapes.
  const columns = Array.from({ length: cols }, () => ({ h: 0, list: [] }));
  for (const g of items) {
    const c = columns.reduce((a, b) => (b.h < a.h ? b : a));
    c.list.push(g);
    c.h += g.thumb.h / g.thumb.w;
  }

  return (
    <Dialog open={open} onClose={onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="gif-title"
      PaperProps={{ sx: { bgcolor: colors.bg, backgroundImage: "none", height: phone ? "100%" : "80vh" } }}>
      <DialogTitle id="gif-title" sx={{ display: "flex", alignItems: "center", pr: 1 }}>
        <Box component="span" sx={{ flex: 1 }}>Find a GIF</Box>
        <IconButton onClick={onClose} aria-label="Close"><CloseIcon /></IconButton>
      </DialogTitle>
      <Box sx={{ px: 3, pb: 1.5 }}>
        <TextField autoFocus fullWidth size="small" placeholder="Search GIPHY" value={query} onChange={(e) => setQuery(e.target.value)}
          inputProps={{ "aria-label": "Search for a GIF", maxLength: 50, enterKeyHint: "search" }}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: colors.muted }} /></InputAdornment> }} />
      </Box>
      <DialogContent sx={{ pt: 0 }}
        onScroll={(e) => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight > el.scrollHeight - 400) more(); }}>
        {error && <Typography role="alert" sx={{ color: colors.red, mb: 1 }}>{error}</Typography>}
        {!loading && !error && items.length === 0 && <Typography sx={{ color: colors.muted }}>No GIFs found for “{query}”.</Typography>}
        <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 1, alignItems: "start" }}>
          {columns.map((c, i) => (
            <Box key={i} sx={{ display: "grid", gap: 1 }}>
              {c.list.map((g) => (
                <ButtonBase key={g.id} onClick={() => onPick(g)} aria-label={g.title ? `Add the GIF “${g.title}”` : "Add this GIF"}
                  sx={{ display: "block", borderRadius: 1, overflow: "hidden", bgcolor: colors.raised, aspectRatio: `${g.thumb.w} / ${g.thumb.h}`, "&:focus-visible": { outline: `2px solid ${colors.link}` } }}>
                  <Box component="img" src={g.thumb.url} alt="" loading="lazy" sx={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
                </ButtonBase>
              ))}
            </Box>
          ))}
        </Box>
        {loading && <Box sx={{ py: 2, textAlign: "center" }}><CircularProgress size={28} /></Box>}
        {!loading && next != null && items.length > 0 && (
          <Box sx={{ py: 2, textAlign: "center" }}><Button onClick={more}>More GIFs</Button></Box>
        )}
      </DialogContent>
      <Typography sx={{ px: 3, py: 1, fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", color: colors.muted, borderTop: `1px solid ${colors.line}` }}>
        POWERED BY GIPHY
      </Typography>
    </Dialog>
  );
}
