# National Kart League

The website for our Mario Kart Wii league: standings, schedule, results, stats, playoffs and news.
It's a React + MUI app built with Vite, hosted on GitHub Pages, with Supabase for accounts and data.

**Live site:** https://megmax.github.io/kart-league/

## Quick start

```sh
npm install
npm run dev            # local dev server
npm run build          # production build to dist/
npm test               # Vitest: pure libraries, plus the schema in an in-memory Postgres (PGlite)
```

Needs Node 20+. Pushing to `main` builds and deploys through `.github/workflows/deploy.yml`. In the repo's
**Settings › Pages**, the source must be **GitHub Actions**, not "Deploy from a branch".

Other scripts:

| Command | What it does |
|---|---|
| `npm run backlog -- <folder>` | Reads a folder of a night's results photos with Gemini and writes a file to import on the Add page ([below](#a-folder-of-photos-backlog)) |
| `npm run strip-gps -- <folder>` | Removes GPS data from photos before they're committed |
| `npm run email:preview` | Dry run of the cup night emails; writes them to `email-previews/` |

## What's on the site

| Tab | |
|---|---|
| **Home** | Standings table, podium, the playoff and play-in lines, the next cup night and the latest league news |
| **Schedule** | Upcoming cup nights (with who's in), then every night raced this season with its cups' results |
| **Join** | The live cup: say you're in, vote on tracks, enter each race's finish as you go |
| **Stats** | Season leaderboards: cup wins, points a cup, podiums, race wins, streaks, head-to-head and more |
| **Playoffs** | The projected (then locked) field and bracket, including the wild-card play-in |
| **Rules** | The season's rules and the rating formula, worked out from the live league settings |
| **Admin** | League settings, players, roles, submissions, claims and results photos (admins only) |

Tapping a racer anywhere opens their season (`#/standings/<name>`): cups, rating trend, tracks, characters,
nemesis and favourite opponent. Your own profile (`#/account`) has your picture, favourite character, best
tracks, and any unclaimed results that might be yours.

## How the league works

The **Rules** page is the source of truth, since it's generated from the settings admins can change. In short:

- **Season:** 5 weeks of about 4 cups (20 cups). Each cup is 4 races, scored 15-12-10-8-7-6-5-4-3-2-1-0, so a cup is out of 60.
- **Ranking:** an Elo-style skill rating. After every cup, each pair of league players in it is scored as a
  mini-match that counts both who finished ahead and by how much. Everyone starts at 1500; returning players
  carry half of last season's rating over. The first 5 cups are provisional and move faster.
  Admins can switch a season to points percentage (points earned ÷ points possible) instead.
- **Qualifying:** at least 5 cups and 40% of the cups held so far.
- **Playoffs:** the top 3 go straight in; ranks 4–7 race a play-in for the wild card. Playoff cups count in
  stats but don't move ratings.
- **Characters:** every result records the character used. Racers normally keep one all night, which is how
  results photos are matched to players.

Standings math lives only in `src/lib/standings.js` and `src/lib/rating.js`. Derived numbers are never stored.

## Recording results

There are three ways to get a night into the standings. Only finished cups count.

### 1. Live, race by race (Join)

1. An admin builds the cup in the **cup builder**: 4 tracks by hand, from one of the 8 game cups or a saved
   template, at random, or **Use the top 4** from the track vote. The tracks are locked once racing starts.
2. After each race, every racer enters their place on **Join**. Two people claiming the same place gets flagged.
3. After the cup, an admin presses **Finish cup** and adds the results-screen photo. Gemini reads it and the
   site compares it with what was entered. Fix anything that's off, then **Finalize**.

### 2. From photos, all at once (Upload)

Admins press **Upload photos** on Join or Add (or open `#/upload`) and pick every cup's end-of-cup photo.
Gemini reads each one; the site orders them by when they were taken, makes one cup per photo, and matches
racers by the name on screen or their usual character. On the check screen, confirm who's who and pick each
cup's tracks (VS mode's end screen doesn't show the course, so every cup starts as **Unknown Cup**).
It warns if a cup with the same points was already saved that day. One tap saves the night.

### 3. By hand, afterwards (Add)

**+ Add results** (`#/add`), or **Record results** on a past cup night:

1. **Cups, in order:** game cups and templates come with their tracks; a custom cup takes any 4. **Unknown Cup**
   is for random tracks nobody remembers: its points count, it just has no track stats.
2. **Racers:** each racer once (a league player, a new player, or unclaimed) with their usual character.
   Change one cup's character in the results table if they switched. If the same person came in as two
   racers, pick the same player for both and they merge.
3. **Results:** per cup, either the totals from the results screen or each race's place (which also fills in
   track stats). Add the photo and Gemini fills in the points and flags totals that disagree.

Admins save straight to the standings, in one transaction. Members submit the night instead, and an admin
reviews it from the Admin page in the same editor. An unsaved night is kept in the browser as a draft.

Reading photos with Gemini is for admins, using their own API key saved on the Account page
(get one at [Google AI Studio](https://aistudio.google.com/apikey)).

### Unclaimed results

A highlighted row on a photo that doesn't match a player is saved as **unclaimed**. It shows up on the
profile of anyone who might have been that racer under **Is this you?**, with a red badge on their picture.
They press **That was me**, an admin approves it, and the points move to their player.

### A folder of photos (backlog)

If someone photographed every race screen of a night, the backlog script can read the lot:

1. Put the photos in a folder, e.g. `data/cups_W2_results/`, and add `GEMINI_API_KEY=...` to `.env` (git-ignored).
2. Run `npm run backlog -- data/cups_W2_results`. The week comes from the `W2` in the folder name, or pass `--week 2`.
   - Photos are ordered by capture time; images without camera info (screenshots) are skipped unless you pass
     `--include-screenshots`.
   - iPhone HEIC photos are converted with macOS `sips`. Cup photos are turned upright using Gemini's guess;
     override it with `--rotate 90`, or `--rotate F08D6624=90` for one photo.
   - Readings are cached in `gemini-reads.json`, so re-running is free; `--refresh` reads everything again.
     A free key only allows a few photos a minute, and the script waits and retries when asked to.
3. It groups photos into cups from the running totals, works out each race's places from the change in
   totals (checked against the `+N`), and writes `backlog.md` (cups and anything to double-check) and
   `backlog-import.json`.
4. On the site: **+ Add results › Import a backlog file**. Racers are matched by usual character unless you
   named them with `--who Luigi=Gerrard` (repeatable). Name the cups you know, check, then save or submit.

### Results photos and privacy

Results photos show the inside of someone's home, so only signed-in members can see them. They live in the
private `cup-photos` Storage bucket, with thumbnails that load when a cup scrolls into view. Every photo is
re-encoded in the browser before upload, which strips GPS and camera data.

Photos saved before Storage was added sit in the old `photos` table. **Admin › Results photos › Move**
cleans each one, uploads it to Storage and deletes the old copy.

This repo is public, so photos committed under `data/` must have no location. Run
`npm run strip-gps -- <folder>` before committing; it removes only the GPS block and keeps the image and
capture time. The backlog script warns when it finds GPS data.

## Cup nights

Admins schedule cup nights on **Schedule**: a date and time, the cups (optional; with none it shows "Cup TBD")
and notes. Times are stored in UTC and shown in each visitor's time zone. Signed-in racers press **I'm in**
or **Leave**, and those who are in can suggest and vote on up to 8 tracks. Cancelled nights stay listed as
cancelled.

### Cup night emails

Off by default; people opt in with **Email me about cup nights** on their account page.

| When | Who | Email |
|---|---|---|
| A cup night is scheduled | Everyone opted in | Invite with the details, an **I'm in** button and a calendar file (.ics) |
| Its date/time or cups change | Everyone opted in | Update; the calendar entry updates in place |
| It's cancelled | Opted-in people who got the invite | Cancellation; removes the calendar entry |
| The day of, from the reminder hour | Opted-in people who are in | Reminder |

Every email has an unsubscribe link and a one-click unsubscribe header. Note-only edits send nothing.

**How it works:** scheduling, editing or cancelling adds rows to `email_outbox` in the same transaction, so
saving never waits on or fails because of email. A pg_cron job calls the `send-emails` Edge Function each
minute while something is waiting; it uses the row id as the provider's idempotency key, retries with backoff
up to 5 times, and drops emails that no longer apply. Another job queues reminders every 15 minutes, at most
one per person per night. The league time zone (default `America/Toronto`) and reminder hour (default 9am)
are in **Admin › League settings**.

**Emails are log-only for now.** Nothing is sent until the steps below are done; pending emails wait in the
outbox, and stale ones are dropped when sending starts.

#### Turning emails on

1. **A way to send.** Either a Gmail account for the league (no domain needed): turn on 2-Step
   Verification and make an app password (myaccount.google.com › Security › App passwords); emails go out
   through Gmail's SMTP on port 465, up to ~500 a day. Or, once there's a custom domain, a
   [resend.com](https://resend.com) account (free: 3,000 emails/month, 100/day) with the domain's DNS records
   and an API key.
2. **Secrets and functions.** Copy `.env.example` to `.env` and fill it in (`EMAIL_MODE=send`, either
   `SMTP_USER`/`SMTP_PASS` or `RESEND_API_KEY`, `EMAIL_FROM`, and a random `CRON_SECRET`), then:
   ```sh
   npx supabase login     # opens the browser; uses a personal access token, not the project's API keys
   npx supabase secrets set --env-file .env --project-ref ikbcapdpatjwozjdgcqk
   npx supabase functions deploy send-emails --no-verify-jwt --project-ref ikbcapdpatjwozjdgcqk
   npx supabase functions deploy unsubscribe --no-verify-jwt --project-ref ikbcapdpatjwozjdgcqk
   ```
   `--no-verify-jwt` because `send-emails` checks `CRON_SECRET` itself and `unsubscribe` must work from a
   mail app. You can deploy with `EMAIL_MODE=log` first and watch Edge Functions › send-emails › Logs.
3. **Database.** Supabase › Database › Extensions: turn on **pg_cron** and **pg_net**. In the SQL editor run
   `select vault.create_secret('<the same CRON_SECRET>', 'email_worker_secret');`, then re-run
   `supabase/schema.sql`, which schedules the two jobs once the extensions and secret exist.

#### The league newsletter

Each issue is written in `src/lib/newsletters.js` and can be read on the site at `#/newsletter/<slug>`.
**Admin › Newsletter** sends it: **Send me a test** first (only to you, as often as you like), then
**Send to everyone**, which queues it once for every confirmed member with "Email me the league newsletter"
on (on by default; the profile and the email's unsubscribe link turn it off) and locks the issue. It goes
out through the same outbox and `send-emails` function as cup night emails, so it needs the steps above.

#### Trying it locally

`npm run email:preview` runs the whole flow (invite → cups assigned → reminder → cancellation) against an
in-memory copy of the schema with three sample accounts, prints who would get what, and writes every email
as HTML, text and .ics to `email-previews/`. Pass `-- --remind-at 2026-11-20T14:05Z` to run the reminder job
as if it were that time. On the live database, `select public.queue_event_reminders();` queues today's
reminders immediately.

## Accounts and roles

Sign-in is email and password through [Supabase](https://supabase.com) (free plan). Row level security in
`supabase/schema.sql` decides who can do what:

| Role | Can |
|---|---|
| Visitor (signed out) | See standings, schedule, results, stats, rules and news. Not photos, profile pictures, account ids or emails |
| Member (anyone who signs up) | See results photos and profile pictures; edit their profile and picture; join cup nights and vote on tracks; opt in to emails; claim unclaimed results; submit a night for review; delete their account |
| Admin | Schedule, edit and cancel cup nights; add, edit and delete cups; read photos with Gemini; approve claims and submissions; manage players; change league settings and start a new season; promote or demote members |
| Owner | Everything an admin can do, and can't be demoted. Claimed once from the account page |

Admins can add a player with the person's email before they sign up. When that person creates an account with
the email and confirms it, it links automatically and shows a "Joined" badge.

Free Supabase projects pause after 7 days without activity. The **Keep database awake** workflow
(`.github/workflows/keepalive.yml`) reads one row every 3 days to prevent that. If it's ever paused anyway,
restore it from the Supabase dashboard.

## Supabase setup (one time)

1. Create a free project at [supabase.com/dashboard](https://supabase.com/dashboard) and save the database password.
2. **SQL Editor › New query:** paste all of `supabase/schema.sql` and press **Run**. The file is safe to re-run,
   and must be re-run whenever it changes; there's no CLI deploy for the schema.
3. **Authentication › URL Configuration:** set the Site URL to `https://megmax.github.io/kart-league/` and add it
   under Redirect URLs (plus the custom domain later).
4. **Project Settings › API:** copy the Project URL and publishable key into `src/lib/supabaseClient.js`.
   Both are safe to publish; access is enforced by RLS.
5. Open the site, create an account, and press **Claim league ownership** on the account page.

## Project layout

| Path | What it is |
|---|---|
| `src/pages/` | One component per tab (plus Add, Upload, Build, News, Account, Unsubscribe) |
| `src/components/` | Shared UI: layout and nav, racer drawer, cup cards, track vote, the Add page's editors (`night/`) |
| `src/context/` | Auth/profile, league data with realtime updates, and profile pictures |
| `src/lib/` | Pure logic, mostly tested: standings, rating, playoffs, stats, rivals, tracks, recording a night, photo reading, the hero's 3D kart race, news stories |
| `src/theme.js`, `DESIGN.md` | The MUI theme and the design brief it follows |
| `supabase/schema.sql` | Tables, row level security and server functions; the single source of truth for the database |
| `supabase/functions/` | Edge Functions for cup night emails (`send-emails`, `unsubscribe`) and shared email/.ics code |
| `tests/` | Vitest tests; `scripts/lib/localdb.js` runs the schema in PGlite with stand-ins for Supabase auth |
| `scripts/` | The backlog reader, GPS stripper and email preview |
| `tools/characters.py`, `tools/tracks.py` | Rebuild the character portraits and track pictures in `public/assets/` |
| `public/brand/`, `public/favicon.png` | The NKL logos and icons: the tall logo from `data/nkllogo1.png`; the round logo, favicon and home-screen icon from `data/nkl_circular.webp` (`swift tools/brand-icons.swift`) |
| `data/` | Source images, past nights' photos, interview transcripts, track picture sources. `league.json` is legacy and unused |
| `.github/workflows/` | `deploy.yml` (build and deploy on push to `main`) and `keepalive.yml` |

`CLAUDE.md` has a more detailed tour of the code for working on it with Claude Code.

## Adding things

- **A news story:** add an entry to `NEWS` in `src/lib/news.js` (newest first). Quotes come from the interview
  transcripts in `data/`, and numbers are checked against that night's cups.
- **Character art:** characters without a picture (Daisy, Toadette, Rosalina, Funky Kong, Dry Bowser and Mii)
  show a coloured initial. To add one, see the top of `tools/characters.py`, then add the name to `CHAR_ART`
  in `src/lib/constants.js`.
- **Track pictures:** `tools/tracks.py` downloads them from the Super Mario Wiki and writes 16:9 WebPs to
  `public/assets/tracks/`; sources are recorded in `data/track-sources.json`.

## Custom domain

1. Buy a domain (Cloudflare Registrar, Porkbun or Namecheap; about $10/yr).
2. In the registrar's DNS settings, add:
   - **Subdomain** (e.g. `kart.example.com`): a `CNAME` record named `kart` pointing to `megmax.github.io`.
   - **Root domain** (e.g. `example.com`): four `A` records for `@` pointing to `185.199.108.153`,
     `185.199.109.153`, `185.199.110.153` and `185.199.111.153`, plus a `CNAME` for `www` → `megmax.github.io`.
   - On Cloudflare, set these to **DNS only** (grey cloud) until HTTPS is issued.
3. In the repo, **Settings › Pages › Custom domain**: enter it, save, and tick **Enforce HTTPS** once it's
   available (up to an hour). Then add the domain to Supabase's redirect URLs and set up email.

## Credits

Mario Kart and its characters, artwork and course images belong to Nintendo. This is a non-commercial fan
site for a group of friends, and the artwork will be removed if Nintendo asks. Track pictures come from the
[Super Mario Wiki](https://www.mariowiki.com/).
