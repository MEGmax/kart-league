// The small play button under a League news pull quote: plays the moment in the interview recording the
// quote was taken from (a short clip in public/assets/news/audio/, named by the quote's `audio`). Only one
// clip plays at a time; starting another stops the one playing. Nothing loads until it's tapped.
import { useEffect, useRef, useState } from "react";
import ButtonBase from "@mui/material/ButtonBase";
import Box from "@mui/material/Box";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PauseRoundedIcon from "@mui/icons-material/PauseRounded";
import { colors } from "../theme";

export const quoteAudioSrc = (name) => `${import.meta.env.BASE_URL}assets/news/audio/${name}`;

let playing = null; // the <audio> playing now, page-wide

const clock = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "");

export default function QuoteAudio({ name, by }) {
  const ref = useRef(null);
  const [state, setState] = useState("idle"); // idle | loading | playing | paused | error
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(NaN);

  useEffect(() => () => {
    const a = ref.current;
    if (a) { a.pause(); if (playing === a) playing = null; }
  }, []);

  function audio() {
    if (ref.current) return ref.current;
    const a = new Audio(quoteAudioSrc(name));
    a.preload = "auto";
    a.addEventListener("loadedmetadata", () => setLength(a.duration));
    a.addEventListener("timeupdate", () => setAt(a.currentTime));
    a.addEventListener("playing", () => setState("playing"));
    a.addEventListener("waiting", () => setState("loading"));
    a.addEventListener("pause", () => setState((s) => (s === "error" ? s : a.ended ? "idle" : "paused")));
    a.addEventListener("ended", () => { setState("idle"); setAt(0); if (playing === a) playing = null; });
    a.addEventListener("error", () => setState("error"));
    ref.current = a;
    return a;
  }

  function toggle() {
    const a = audio();
    if (state === "playing" || state === "loading") { a.pause(); return; }
    if (playing && playing !== a) playing.pause();
    playing = a;
    if (a.ended) a.currentTime = 0;
    setState("loading");
    a.play().catch(() => setState("error"));
  }

  const on = state === "playing" || state === "loading";
  const progress = Number.isFinite(length) && length > 0 ? Math.min(1, at / length) : 0;
  const label = state === "error" ? "Couldn't play" : on || state === "paused" ? `${clock(at)} / ${clock(length)}` : "Listen";

  return (
    <ButtonBase onClick={toggle} aria-label={on ? `Pause ${by}'s answer` : `Play ${by} saying this, from the interview`}
      sx={{
        mt: 1, gap: 0.75, pl: 0.5, pr: 1.25, height: 32, borderRadius: 16, color: colors.ink, fontWeight: 600, fontSize: "0.875rem",
        border: `1px solid ${colors.rule}`, position: "relative", overflow: "hidden", fontVariantNumeric: "tabular-nums",
        "&:hover": { bgcolor: colors.hover }, "&:focus-visible": { outline: `2px solid ${colors.link}`, outlineOffset: 2 },
      }}>
      <Box aria-hidden sx={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${progress * 100}%`, bgcolor: "rgba(255,210,63,0.16)", transition: "width 0.25s linear" }} />
      <Box aria-hidden sx={{ position: "relative", width: 24, height: 24, borderRadius: "50%", bgcolor: colors.gold, color: colors.goldInk, display: "grid", placeItems: "center" }}>
        {on ? <PauseRoundedIcon sx={{ fontSize: 18 }} /> : <PlayArrowRoundedIcon sx={{ fontSize: 18 }} />}
      </Box>
      <Box component="span" sx={{ position: "relative" }}>{label}</Box>
    </ButtonBase>
  );
}
