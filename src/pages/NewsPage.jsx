// #/news lists every story, filtered by week (?week=5, plus ?season=N once stories span seasons);
// #/news/:slug is one story, with links to the season of each racer in it.
import { useEffect } from "react";
import { Link as RouterLink, Navigate, useParams, useSearchParams } from "react-router-dom";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { NEWS, storyBySlug, weekName } from "../lib/news";
import { fmtDate } from "../lib/constants";
import { playerSlug, seasonName } from "../lib/standings";
import { useLeagueData } from "../context/LeagueDataContext";
import { colors } from "../theme";
import NewsPicture from "../components/NewsPicture";
import FeatureTag from "../components/FeatureTag";
import RacerFace from "../components/RacerFace";
import QuoteAudio from "../components/QuoteAudio";
import ShareStory from "../components/ShareStory";
import NewsComments from "../components/NewsComments";
import { useStoryViews, viewsText } from "../lib/newsViews";
import { PageTitle } from "../components/PageBits";
import { useNewsUpdate } from "../lib/newsUpdate";

// The character a racer has raced most, for their face when they have no picture.
function mainCharacter(cups, id) {
  const n = new Map();
  for (const c of cups) for (const r of c.results || []) if (r.p === id && r.character) n.set(r.character, (n.get(r.character) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).map(([name]) => name)[0];
}

function Story({ story }) {
  const { state } = useLeagueData();
  const players = state ? state.players : [];
  const racers = story.racers.map((n) => players.find((p) => p.name === n)).filter(Boolean);
  const more = NEWS.filter((s) => s.slug !== story.slug).slice(0, 3);
  // Opening a story ticks it off the news update on your profile.
  const { read } = useNewsUpdate(null);
  useEffect(() => { read(story.slug); }, [read, story.slug]);
  const views = useStoryViews(story.slug);
  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 4 } }}>
      <Link component={RouterLink} to="/news" sx={{ color: colors.link }}>League news</Link>
      <Box component="article" sx={{ mt: 2 }}>
        <FeatureTag feature={story.feature} sx={{ mb: 0.25 }} />
        <Typography sx={{ color: colors.muted, fontSize: "0.875rem", fontWeight: 600 }}>{story.kicker}</Typography>
        <Typography component="h1" sx={{ fontWeight: 800, fontSize: { xs: "1.75rem", md: "2.25rem" }, lineHeight: 1.15, mt: 0.5 }}>{story.headline}</Typography>
        <Typography sx={{ color: colors.muted, fontSize: "1.125rem", mt: 1 }}>{story.dek}</Typography>
        <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" sx={{ mt: 1.5 }}>
          <Typography sx={{ color: colors.muted, fontSize: "0.9375rem" }}>
            {story.byline} · {seasonName(story.season)},{" "}
            <Link component={RouterLink} to={`/news?week=${story.week}${story.season !== NEWS[0].season ? `&season=${story.season}` : ""}`} sx={{ color: colors.link }}>{weekName(story)}</Link>
            {" "}· {fmtDate(story.date)}
            {views != null && <> · {viewsText(views)}</>}
          </Typography>
          <ShareStory story={story} sx={{ flexShrink: 0 }} />
        </Stack>
        <NewsPicture picture={story.picture} slug={story.slug} sizes="(min-width: 1200px) 1152px, 100vw" sx={{ mt: 2.5 }} />
        <Box sx={{ mt: 3, maxWidth: 680, fontSize: "1.0625rem", lineHeight: 1.6 }}>
          {story.body.map((b, i) => b.quote ? (
            <Box component="blockquote" key={i} sx={{ m: 0, my: 3, pl: 2, borderLeft: `3px solid ${colors.gold}` }}>
              <Typography sx={{ fontWeight: 700, fontStyle: "italic", fontSize: "1.25rem", lineHeight: 1.4 }}>“{b.quote}”</Typography>
              <Typography component="cite" sx={{ display: "block", color: colors.muted, fontStyle: "normal", mt: 0.75, fontSize: "0.9375rem" }}>{b.by}</Typography>
              {b.audio && <QuoteAudio name={b.audio} by={b.by} />}
            </Box>
          ) : (
            <Typography key={i} sx={{ my: 2, fontSize: "inherit", lineHeight: "inherit" }}>{b.p}</Typography>
          ))}
        </Box>
      </Box>

      {racers.length > 0 && (
        <Box sx={{ mt: 4 }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem", mb: 1 }}>In this story</Typography>
          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
            {racers.map((p) => (
              <Stack key={p.id} component={RouterLink} to={`/standings/${encodeURIComponent(playerSlug(players, p))}`} direction="row" spacing={1} alignItems="center"
                sx={{ color: colors.ink, textDecoration: "none", border: `1px solid ${colors.rule}`, borderRadius: 1, pl: 0.75, pr: 1.5, py: 0.75, minHeight: 44, "&:hover": { bgcolor: colors.hover } }}>
                <RacerFace who={p} character={mainCharacter(state.cups, p.id)} size={28} />
                <Typography sx={{ fontWeight: 600 }}>{p.name}</Typography>
              </Stack>
            ))}
          </Stack>
        </Box>
      )}

      <NewsComments story={story.slug} storyTitle={story.headline} characterOf={(id) => mainCharacter(state ? state.cups : [], id)} />

      {more.length > 0 && (
        <Box sx={{ mt: 5 }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem", mb: 1 }}>More news</Typography>
          <StoryList stories={more} />
        </Box>
      )}
    </Container>
  );
}

function StoryList({ stories }) {
  return (
    <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, borderBottom: `1px solid ${colors.line}` }}>
      {stories.map((s) => (
        <Box component="li" key={s.slug} sx={{ borderTop: `1px solid ${colors.line}` }}>
          <Box component={RouterLink} to={`/news/${s.slug}`}
            sx={{ display: "grid", gridTemplateColumns: { xs: "96px minmax(0,1fr)", sm: "160px minmax(0,1fr)" }, gap: 2, py: 1.5, color: "inherit", textDecoration: "none", "&:hover .hl": { textDecoration: "underline" } }}>
            <NewsPicture picture={s.picture} slug={s.slug} sizes="(min-width: 600px) 160px, 96px" />
            <Box sx={{ minWidth: 0 }}>
              <FeatureTag feature={s.feature} />
              <Typography sx={{ color: colors.muted, fontSize: "0.875rem", fontWeight: 600 }}>{s.kicker} · {fmtDate(s.date)}</Typography>
              <Typography className="hl" component="h3" sx={{ fontWeight: 700, fontSize: "1.125rem", lineHeight: 1.3 }}>{s.headline}</Typography>
              <Typography sx={{ color: colors.muted, display: { xs: "none", sm: "block" }, mt: 0.25 }}>{s.dek}</Typography>
            </Box>
          </Box>
        </Box>
      ))}
    </Box>
  );
}

// A season's feature stories as big cards side by side, under a gold rule: the champion's story and the
// season review, apart from the week-by-week list.
function Features({ stories }) {
  return (
    <Box component="section" aria-labelledby="features-title" sx={{ mb: 4, pt: 1.5, borderTop: `2px solid ${colors.gold}` }}>
      <Typography id="features-title" component="h2" sx={{ fontWeight: 700, fontSize: "1.25rem", mb: 1.5 }}>{seasonName(stories[0].season)} finale</Typography>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: { xs: 3, sm: 2.5 }, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" } }}>
        {stories.map((s) => (
          <Box component="li" key={s.slug}>
            <Box component={RouterLink} to={`/news/${s.slug}`} sx={{ display: "block", color: "inherit", textDecoration: "none", "&:hover .hl": { textDecoration: "underline" } }}>
              <NewsPicture picture={s.picture} slug={s.slug} sizes="(min-width: 900px) 440px, (min-width: 600px) 50vw, 100vw" />
              <FeatureTag feature={s.feature} sx={{ mt: 1.25 }} />
              <Typography className="hl" component="h3" sx={{ fontWeight: 800, fontSize: { xs: "1.25rem", md: "1.375rem" }, lineHeight: 1.2, mt: 0.25 }}>{s.headline}</Typography>
              <Typography sx={{ color: colors.muted, mt: 0.5 }}>{s.dek}</Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

// Every week that has a story, newest first: { key: "season-week", season, week, count }.
function newsWeeks(stories) {
  const m = new Map();
  for (const s of stories) {
    const key = `${s.season}-${s.week}`;
    if (!m.has(key)) m.set(key, { key, season: s.season, week: s.week, name: weekName(s), count: 0 });
    m.get(key).count += 1;
  }
  return [...m.values()].sort((a, b) => b.season - a.season || b.week - a.week);
}

function NewsList() {
  const [params, setParams] = useSearchParams();
  const weeks = newsWeeks(NEWS);
  const manySeasons = new Set(weeks.map((w) => w.season)).size > 1;
  const latestSeason = weeks.length ? weeks[0].season : 1;
  const askedSeason = Number(params.get("season")) || latestSeason;
  const asked = weeks.find((w) => w.season === askedSeason && String(w.week) === params.get("week"));
  const value = asked ? asked.key : "all";
  const stories = asked ? NEWS.filter((s) => s.season === asked.season && s.week === asked.week) : NEWS;
  // With every week showing, the newest season's feature stories lead the page on their own.
  const features = asked ? [] : NEWS.filter((s) => s.feature && s.season === latestSeason);
  const label = (w) => (manySeasons ? `S${w.season - 1} · ${w.name}` : w.name);

  function pick(key) {
    const next = new URLSearchParams(params);
    const w = weeks.find((x) => x.key === key);
    next.delete("week"); next.delete("season");
    if (w) {
      next.set("week", String(w.week));
      if (w.season !== latestSeason) next.set("season", String(w.season));
    }
    setParams(next, { replace: true });
  }

  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 4 } }}>
      <PageTitle title="League news" sub="Stories from the post-race interviews." />
      {weeks.length > 1 && (
        <ToggleButtonGroup size="small" exclusive value={value} onChange={(_, v) => v != null && pick(v)} aria-label="Week"
          sx={{ mb: 2, flexWrap: "wrap" }}>
          <ToggleButton value="all" sx={{ px: 1.5 }}>All weeks</ToggleButton>
          {weeks.map((w) => (
            <ToggleButton key={w.key} value={w.key} sx={{ px: 1.5 }} aria-label={`${label(w)}, ${w.count} ${w.count === 1 ? "story" : "stories"}`}>
              {label(w)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      )}
      {features.length > 0 && <Features stories={features} />}
      <StoryList stories={stories.filter((s) => !features.includes(s))} />
    </Container>
  );
}

export default function NewsPage() {
  const { slug } = useParams();
  if (slug) {
    const story = storyBySlug(slug);
    return story ? <Story story={story} /> : <Navigate to="/news" replace />;
  }
  return <NewsList />;
}
