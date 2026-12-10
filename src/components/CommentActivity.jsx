// The profile's "Replies and tags" update: comments by others that reply to you or tag you in League news
// (useCommentActivity in src/lib/newsComments.js) that you haven't seen. Opening the story, or "Mark as
// read", clears them; it's gone once all are read.
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { storyBySlug } from "../lib/news";
import { ago } from "../lib/newsComments";
import { colors } from "../theme";

export default function CommentActivity({ activity }) {
  const { unread, read } = activity;
  if (!unread.length) return null;
  return (
    <Box component="section" aria-labelledby="comment-activity-title" sx={{ mt: 4, pt: 2, borderTop: `2px solid ${colors.rule}` }}>
      <Stack direction="row" spacing={1.25} alignItems="center" justifyContent="space-between">
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Typography id="comment-activity-title" component="h2" sx={{ fontWeight: 700, fontSize: "1.375rem" }}>Replies and tags</Typography>
          <Box sx={{ bgcolor: colors.red, color: colors.bg, fontWeight: 800, fontSize: "0.875rem", borderRadius: 99, px: 1, minWidth: 24, textAlign: "center" }}>{unread.length}</Box>
        </Stack>
        <Button size="small" color="inherit" onClick={() => read(unread.map((a) => a.id))}>Mark as read</Button>
      </Stack>
      <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 1.5, p: 0, borderBottom: `1px solid ${colors.line}` }}>
        {unread.map((a) => {
          const story = storyBySlug(a.story);
          return (
            <Box component="li" key={a.id} sx={{ borderTop: `1px solid ${colors.line}` }}>
              <Box component={RouterLink} to={`/news/${a.story}?comment=${a.id}`}
                sx={{ display: "block", py: 1.5, color: "inherit", textDecoration: "none", borderRadius: 1, "&:hover .hl": { textDecoration: "underline" }, "&:focus-visible": { outline: `2px solid ${colors.gold}`, outlineOffset: 2 } }}>
                <Typography className="hl" sx={{ fontWeight: 700 }}>
                  {a.name} {a.kind === "tag" ? "tagged you" : "replied to you"}
                  {story && <Box component="span" sx={{ fontWeight: 400, color: colors.muted }}> on “{story.headline}”</Box>}
                </Typography>
                <Typography sx={{ mt: 0.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{a.body}</Typography>
                <Typography sx={{ color: colors.muted, fontSize: "0.875rem", mt: 0.25 }}>{ago(a.at)}</Typography>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
