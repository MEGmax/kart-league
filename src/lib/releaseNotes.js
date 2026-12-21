// What's new (#/whats-new): the site's release notes, made from the git history at build time, so every push to
// main that deploys the site also updates them. The Vite plugin in scripts/lib/releaseNotesPlugin.js runs
// `git log` and hands the text to releaseNotes() below; the page imports the result as `virtual:release-notes`.
//
// Each commit becomes one entry:
// - its subject is the headline. "Area: what changed (schema v21)" shows "Area" as a label and drops the
//   schema note, which means nothing to racers.
// - every `Release-Note: …` line in the message body is a bullet under it, written for racers, not developers.
// - `Release-Note: none` (or `skip`) leaves the commit out (tests, tooling, docs).
// Older commits, written before this existed, are tidied by PAST below (keyed by short hash).
// Pure: no Node or browser APIs, tested in tests/release-notes-lib.test.js.

export const LOG_FORMAT = "%H%x1f%aI%x1f%s%x1f%b%x1e"; // hash, author date (ISO, with its offset), subject, body

const HIDE = { hide: true };

// Commits from before release notes existed: friendlier headlines, a few bullets, and the purely internal
// ones left out.
export const PAST = {
  "998c022": { title: "The first version of the site, with league standings, the cup log, rules and a playoffs page" },
  "50d080b": { title: "Accounts, roles and admin tools", notes: ["Sign up and sign in, with owner, admin and member roles", "Members can submit results for an admin to check"] },
  "49f5ffd": { title: "Accounts and league data moved to a new home", notes: ["Password change and reset"] },
  "5261671": HIDE,
  "45afa49": {
    title: "Weeks, character tracking, unclaimed points and player invites",
    notes: [
      "The season is organised in weeks of cups",
      "Each racer's character is recorded with their results",
      "Unclaimed results: tell the league which ones were yours",
      "Admins can invite racers by email",
    ],
  },
  "78ae299": { title: "A new night-race arcade look across the site" },
  "f33e2d6": {
    title: "The cup builder, race-by-race results and per-race stats",
    notes: [
      "The cup builder: pick 4 tracks by hand, from a game cup, a saved cup or at random",
      "Racers enter their own place after each race on race night",
      "New stats: average finish, strongest and weakest tracks, character use",
    ],
  },
  "6923020": { title: "Character portraits next to racers around the site" },
  "90eaccb": { title: "New fonts across the site" },
  "2098d0e": {
    title: "A rebuilt site, and cup nights you can sign up for",
    notes: ["Admins schedule cup nights; tap I'm in to join", "Opt-in emails: an invite with a calendar file, updates, cancellations and a reminder on the day"],
  },
  "d7de761": { title: "New race results, and the Coming Soon page is gone" },
  "61c3761": {
    title: "Every page built out, and a whole cup night recorded at once",
    notes: ["New Add results, Cup builder, Playoffs, Rules and Admin pages", "Record or submit every cup of a night in one go"],
  },
  "7b35880": { title: "The NKL logo, and a refreshed look in the logo's navy and red" },
  "5769edf": { title: "Results photos read automatically, and a night's photos imported at once" },
  "b6a8dd1": {
    title: "Unknown Cup, and switching characters between cups",
    notes: ["Unknown Cup is for nights nobody remembers the tracks: the points still count", "A racer can use a different character in each cup"],
  },
  "ee778c4": HIDE,
  "2aa3b61": {
    title: "Privacy, stats and phone fixes",
    notes: [
      "Results photos are for signed-in members only, with location data stripped",
      "Signed-out visitors see only what the public pages show",
      "A bottom tab bar on phones, and every racer's season at its own link",
      "Add a cup night to your calendar",
    ],
  },
  "e8ce3f5": { title: "Fixed a crash that stopped the site from loading" },
  "43c4fd5": { title: "Tabs renamed to Join, Schedule and History, and Schedule as a dated list of nights" },
  "1946ab8": { title: "Your profile as a player card, with your season numbers and last five cups" },
  "09ca2cd": { title: "Standings become the Home tab, with a kart driving across the top" },
  "1e3e95e": { notes: ["Racers who are in for the next night suggest and vote on up to 8 tracks", "The cup builder can fill a cup from the vote's top 4"] },
  "36fcf43": { notes: ["Every track has a picture: on Join, results, the track vote and the cup builder"] },
  "0a32cb5": { title: "Stats page, pull to refresh, and no more Google sign-in", notes: ["Pull down from the top on a phone to reload the league"] },
  "d4e9ec8": { title: "Admins can upload a whole night's results photos at once", notes: ["The photos are read, put in order, grouped into cups and matched to racers, then saved in one tap"] },
  "732f190": {
    notes: [
      "A skill rating for every racer, with its change since last night",
      "Rivals: your nemesis and your favourite opponent",
      "Records, and a season picker to look back",
      "Playoffs seeded by rating",
    ],
  },
  "30bf709": { title: "The skill rating is the headline number everywhere", notes: ["Your profile shows your rating, its change and a season chart"] },
  "1101fff": { title: "A cleaner redesign, and the league renamed Night Kart League" },
  "c7e089e": {
    notes: [
      "Schedule shows upcoming nights and every result, night by night, with a strip of the season's cups to jump around",
      "Stats is one page of season leaderboards, with your own row highlighted",
    ],
  },
  "fe1fc34": {
    title: "Profile pictures, and \"Is this you?\" on your profile",
    notes: ["Upload a profile picture", "Results that might be yours now show on your profile, with a red badge on your picture"],
  },
  "feb9867": {
    title: "A picture editor, and your favourite track worked out for you",
    notes: ["Drag and zoom to frame your picture", "Your favourite track is always your best track"],
  },
  "2ac865d": { notes: ["On Home, Stats, Playoffs, the racer drawer and who's in for a cup night"] },
  "b644300": { notes: ["The top racers go straight in; the next ones race a play-in cup for the last spot", "Home shows a dashed play-in line"] },
  "4fd0bc0": { notes: ["Top 3 go straight in; 4th to 7th race one play-in cup for the 4th seed"] },
  "e29fed6": { title: "Rules: how the Elo rating works, with a worked example" },
  "c479a21": { title: "League news: stories from the Week 3 interview, on Home" },
  "6792937": {
    title: "A 3D kart race across the Home page",
    notes: ["Every racer's main character drives in their colour, drifting, boosting, jumping and bumping each other"],
  },
  "30716a3": HIDE,
  "c9513db": HIDE,
  "d532725": { notes: ["The newest week's stories show on your profile until you've read them"] },
  "c26c55c": { notes: ["Random tracks skip ones already raced that night and favour tracks raced less this season"] },
  "914b6f0": { notes: ["The steps rise, the top three drop on, and the leader glows gold"] },
  "b0b3e0f": { notes: ["New racers start at 400, and no rating drops below 100. The order and gaps don't change"] },
  "58a9589": { notes: ["As you enter your places, see where this cup would leave your rating"] },
  "5cda309": { title: "League news: Week 4 stories, and Weeks 3 and 5 brought up to date" },
  "c955a86": { notes: ["Listen to each quote straight from the interview"] },
  "b7a0978": { title: "League news: comment replies, likes and dislikes, and @tags" },
  "a285931": { title: "Fixed forgot password, so reset links sign you in and ask for a new password" },
  "591f2bb": { notes: ["A story's link shows its headline and picture when you share it"] },
  "b08bbe3": {
    title: "Join: one tap to enter each race's place",
    notes: ["Pick the race, tap your place, and it saves and moves to the next race", "Admins can fix any result straight in the results table, and change a race's track"],
  },
  "9e3a567": { title: "League news: see how many people read each story" },
  "04868c9": { title: "Branding: the round NKL logo in the header, footer and app icon" },
  "cfb421c": { title: "Playoffs: one cup per round by default, and how a four-way semifinal works" },
  "43282b5": { title: "Contact: a page with the league's email and Commissioner Matthew" },
  "daeb485": { title: "Newsletter: an issue after each cup night, by email and on the site", notes: ["Every issue is on the site too, at Newsletter", "Turn the emails off on your profile"] },
  "0ff1084": { title: "Email: league emails now come from the league's own address" },
  "9c49428": { notes: ["Your standing, rating, wins, best cup, rivals, and the stories and quotes you're in"] },
  "f7012ba": { notes: ["Add up to 4 pictures or GIFs to a comment, with GIF search", "Tap a like or dislike count to see who gave it"] },
  "376ffaa": { notes: ["Get an email when someone @tags you in a comment", "Turn it off on your profile"] },
  // The first season was renamed Season 0 (the trial run) after this went out.
  "d124563": {
    title: "League news: the playoffs, and Gerrard the Season 0 champion",
    notes: ["Gerrard is the Season 0 champion: the final, Matthew knocking out Kieran, and Alicia's one-point play-in"],
  },
};

// "git log --format=LOG_FORMAT" output → [{ hash, date, subject, body }].
export function parseLog(text) {
  return String(text || "")
    .split("\x1e")
    .map((rec) => rec.replace(/^\s+/, ""))
    .filter(Boolean)
    .map((rec) => {
      const [hash = "", date = "", subject = "", body = ""] = rec.split("\x1f");
      return { hash: hash.trim(), date: date.trim(), subject: subject.trim(), body };
    })
    .filter((c) => c.hash && c.subject);
}

const isFix = (title) => /^fix(ed|es)?\b/i.test(title);
// Capital first letter, after any opening quote: '"your season" …' → '"Your season" …'.
const cap = (s) => (s ? s.replace(/^([^A-Za-z0-9]*)([a-z])/, (_, a, b) => a + b.toUpperCase()) : s);

// "Comments: email people when they're tagged (schema v21)" → { area: "Comments", title: "Email people when they're tagged" }.
// An area is a short name before the colon (up to 4 words); anything else is all headline.
export function splitSubject(subject) {
  const clean = String(subject || "")
    .replace(/\s*\((?:schema|v)\s*v?\d+[^)]*\)/gi, "")
    .replace(/\s*\[[^\]]*\]\s*$/, "")
    .trim();
  const m = clean.match(/^([A-Z][\w' ]{0,40}?):\s+(.+)$/);
  if (m && m[1].trim().split(/\s+/).length <= 4 && !isFix(m[1])) return { area: m[1].trim(), title: cap(m[2].trim()) };
  return { area: null, title: cap(clean) };
}

// The `Release-Note:` lines of a commit body, in order. null when one says none/skip (leave the commit out).
export function noteLines(body) {
  const notes = [];
  for (const line of String(body || "").split("\n")) {
    const m = line.match(/^\s*Release[- ]Notes?:\s*(.*)$/i);
    if (!m) continue;
    const text = m[1].trim();
    if (/^(none|skip|-)$/i.test(text)) return null;
    if (text) notes.push(cap(text));
  }
  return notes;
}

// One commit → one entry, or null when it's left out. A PAST title may start with its own "Area: ".
export function toEntry(commit, past = PAST) {
  const notes = noteLines(commit.body);
  if (notes === null) return null;
  const over = past[commit.hash.slice(0, 7)] || {};
  if (over.hide) return null;
  const { area, title } = splitSubject(over.title || commit.subject);
  if (!title) return null;
  return {
    id: commit.hash.slice(0, 7),
    date: commit.date,
    day: commit.date.slice(0, 10), // the day it was pushed, in the author's own time zone
    area,
    title,
    notes: notes.length ? notes : over.notes || [],
    fix: isFix(title),
  };
}

// The whole log → entries, newest first (git log order).
export function releaseNotes(logText, past = PAST) {
  return parseLog(logText).map((c) => toEntry(c, past)).filter(Boolean);
}

// Entries → [{ day, items }], one group per day, newest first.
export function byDay(entries) {
  const out = [];
  for (const e of entries) {
    const last = out[out.length - 1];
    if (last && last.day === e.day) last.items.push(e);
    else out.push({ day: e.day, items: [e] });
  }
  return out;
}

// How many entries came after the one you last saw (its id). Nothing counts as new until you've seen the
// page once (seenId null), and an id no longer in the list (rewritten history) counts nothing either.
export function unseen(entries, seenId) {
  if (!seenId) return 0;
  const i = entries.findIndex((e) => e.id === seenId);
  return i < 0 ? 0 : i;
}

// "2026-12-18" → "Friday 18 December 2026".
// Spelled out by hand: browsers format dates differently (some add a comma after the weekday).
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function dayLabel(day) {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return `${DAYS[date.getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y}`;
}
