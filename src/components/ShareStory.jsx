// The Share button on a League news story. It shares the story's own page (news/<slug>/, see
// src/lib/newsShare.js), so the link previews with the headline and picture. Phones get the system share
// sheet; elsewhere the link is copied. In dev there's no static page, so the app's own #/news link is used.
import Button from "@mui/material/Button";
import IosShareRoundedIcon from "@mui/icons-material/IosShareRounded";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";
import { useFlash } from "../context/FlashContext";
import { storyPath } from "../lib/newsShare";
import { colors } from "../theme";

function storyUrl(slug) {
  const base = window.location.origin + import.meta.env.BASE_URL;
  return import.meta.env.DEV ? `${base}#/news/${slug}` : new URL(storyPath(slug), base).href;
}

export default function ShareStory({ story, sx }) {
  const flash = useFlash();
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function share() {
    const url = storyUrl(story.slug);
    if (canShare) {
      try {
        await navigator.share({ title: story.headline, url });
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return; // closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      flash("Link copied");
    } catch {
      window.prompt("Copy this link to the story:", url);
    }
  }

  return (
    <Button size="small" variant="outlined" color="inherit" onClick={share}
      startIcon={canShare ? <IosShareRoundedIcon /> : <LinkRoundedIcon />}
      aria-label={canShare ? "Share this story" : "Copy a link to this story"}
      sx={{ borderColor: colors.rule, fontWeight: 600, ...sx }}>
      {canShare ? "Share" : "Copy link"}
    </Button>
  );
}
