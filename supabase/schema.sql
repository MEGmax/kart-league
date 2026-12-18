-- National Kart League database.
-- Paste this whole file into Supabase › SQL Editor and press Run. Safe to run again after edits.
--
-- Roles live in profiles.role: 'member' (everyone who signs up), 'admin', 'owner' (claimed once).
-- Row level security decides who can read and write each table; the functions at the bottom do
-- multi-step saves in one transaction and re-check the caller's role.

-- ============ tables ============

create table if not exists public.league (
  id int primary key default 1 check (id = 1),
  settings jsonb not null default '{}'::jsonb
);

create table if not exists public.players (
  id text primary key,
  name text not null check (char_length(name) between 1 and 40),
  color text not null default '#E5484D' check (char_length(color) <= 9),
  aliases text[] not null default '{}'
);

create table if not exists public.cups (
  id text primary key,
  cup text not null check (char_length(cup) <= 40),
  date date not null,
  max int not null check (max > 0),
  results jsonb not null default '[]'::jsonb,
  notes text not null default '' check (char_length(notes) <= 500),
  has_photo boolean not null default false,
  added_at bigint not null,
  added_by uuid references auth.users on delete set null
);

create table if not exists public.photos (
  cup_id text primary key references public.cups on delete cascade,
  data text not null check (char_length(data) < 1400000)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  email text not null default '',
  role text not null default 'member' check (role in ('member', 'admin', 'owner')),
  color text not null default '#0090FF' check (char_length(color) <= 9),
  favorite_character text not null default '' check (char_length(favorite_character) <= 40),
  favorite_vehicle text not null default '' check (char_length(favorite_vehicle) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists one_owner on public.profiles (role) where role = 'owner';

create table if not exists public.submissions (
  id text primary key,
  cup text not null check (char_length(cup) <= 40),
  date date not null,
  max int not null check (max > 0),
  rows jsonb not null check (jsonb_typeof(rows) = 'array' and jsonb_array_length(rows) <= 24),
  notes text not null default '' check (char_length(notes) <= 500),
  has_photo boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_by uuid not null default auth.uid() references auth.users on delete cascade,
  submitter_name text not null default '',
  submitted_at bigint not null,
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at bigint,
  review_note text check (char_length(review_note) <= 200),
  cup_id text
);

create table if not exists public.submission_photos (
  id text primary key references public.submissions on delete cascade,
  data text not null check (char_length(data) < 1400000),
  submitted_by uuid not null default auth.uid() references auth.users on delete cascade
);

-- ---- added in v2: weeks, characters, player accounts, point claims ----
alter table public.players add column if not exists user_id uuid unique references auth.users on delete set null;
alter table public.players add column if not exists registered_at timestamptz;
alter table public.players add column if not exists created_at timestamptz not null default now();
alter table public.cups add column if not exists week int not null default 1 check (week between 1 and 52);
alter table public.submissions add column if not exists week int not null default 1 check (week between 1 and 52);

-- Email an admin attached to a player; the account that signs up and confirms it is linked to that player. Admins only.
create table if not exists public.player_invites (
  player_id text primary key references public.players on delete cascade,
  email text not null unique check (email = lower(email) and char_length(email) <= 254)
);

-- "That was me" requests for unclaimed points.
create table if not exists public.claims (
  id text primary key,
  cup_id text not null references public.cups on delete cascade,
  rid text not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  character text not null default '' check (char_length(character) <= 40),
  note text not null default '' check (char_length(note) <= 200),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at bigint not null,
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at bigint,
  review_note text check (char_length(review_note) <= 200),
  player_id text,
  unique (cup_id, rid, user_id)
);

-- ---- added in v3: cup builder, templates, per-race results ----
alter table public.cups add column if not exists status text not null default 'complete' check (status in ('racing', 'complete'));
alter table public.cups add column if not exists maps text[] not null default '{}';
alter table public.cups add column if not exists template_id text;

-- Reusable track lists, e.g. "Cursed Cup". Everyone reads; admins write.
create table if not exists public.cup_templates (
  id text primary key,
  name text not null check (char_length(name) between 1 and 40),
  maps text[] not null check (array_length(maps, 1) = 4),
  created_by uuid references auth.users on delete set null,
  created_at bigint not null
);

-- One row per player per race, entered on the honour system (or by an admin).
create table if not exists public.race_results (
  cup_id text not null references public.cups on delete cascade,
  race int not null check (race between 1 and 4),
  player_id text not null references public.players on delete cascade,
  position int not null check (position between 1 and 12),
  points int not null check (points between 0 and 15),
  character text not null default '' check (char_length(character) <= 40),
  entered_by uuid references auth.users on delete set null,
  entered_at bigint not null,
  primary key (cup_id, race, player_id)
);

-- ---- added in v4: cup nights, "I'm in", opt-in cup night emails ----
-- A scheduled cup night. starts_at is UTC; the site shows it in each visitor's own time zone.
-- cups is the night's planned cups in order; empty means "Cup TBD". Cancelling keeps the row
-- (status 'cancelled') so calendar invites can be withdrawn under the same UID. sequence is the
-- calendar SEQUENCE: it goes up when the date/time or cups change, and when the night is cancelled.
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  cups text[] not null default '{}' check (cardinality(cups) <= 8),
  notes text not null default '' check (char_length(notes) <= 500),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  sequence int not null default 0 check (sequence >= 0),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists events_starts_at on public.events (starts_at);

-- "I'm in": one row per person per cup night. The primary key makes joining twice a no-op.
create table if not exists public.event_commitments (
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ---- added in v7: track voting before a cup night ----
-- Racers who are in for a cup night suggest and vote on tracks (up to 8 each); admins build the cups
-- from the most-voted. Suggesting a track is just the first vote for it. Leaving the night drops your votes.
create table if not exists public.event_track_votes (
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  track text not null check (char_length(track) between 1 and 60),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id, track)
);

-- Up to 3 favourite tracks, shown on the profile (added in v8).
alter table public.profiles add column if not exists favorite_tracks text[] not null default '{}'
  check (cardinality(favorite_tracks) <= 3 and char_length(array_to_string(favorite_tracks, '|')) <= 200);

-- "Email me about cup nights". Off until the person turns it on.
alter table public.profiles add column if not exists email_cup_nights boolean not null default false;
-- "Email me the league newsletter" (v18). On until the person turns it off.
alter table public.profiles add column if not exists email_newsletter boolean not null default true;
-- "Email me when someone tags me" in a comment (v21). On until the person turns it off.
alter table public.profiles add column if not exists email_mentions boolean not null default true;

-- A profile picture (v11): the path of the person's own picture in the "avatars" Storage bucket
-- (<user id>/<version>.jpg). Null shows their initials.
alter table public.profiles add column if not exists avatar_path text check (avatar_path is null or char_length(avatar_path) <= 200);
alter table public.profiles drop constraint if exists profiles_avatar_own;
alter table public.profiles add constraint profiles_avatar_own check (avatar_path is null or avatar_path like id::text || '/%');
-- How the picture was cut from the original (v12): { source: '<user id>/<version>-orig.jpg', cx, cy, zoom }, so
-- it can be re-centred later. cx/cy are the crop's centre as fractions of the original; zoom 1 fills the square.
alter table public.profiles add column if not exists avatar_crop jsonb check (avatar_crop is null or pg_column_size(avatar_crop) <= 500);
alter table public.profiles drop constraint if exists profiles_avatar_crop_own;
alter table public.profiles add constraint profiles_avatar_crop_own check (avatar_crop is null or (avatar_crop->>'source') like id::text || '/%');

-- Each person's secret for unsubscribe links. Not readable through the API.
create table if not exists public.email_tokens (
  user_id uuid primary key references auth.users on delete cascade,
  token uuid not null unique default gen_random_uuid()
);

-- Emails waiting to go out. Event actions add rows in the same transaction; the send-emails Edge
-- Function sends them in the background (see claim_emails). The unique key means nothing is queued
-- twice for the same person, email kind and event version, however often a job re-runs.
create table if not exists public.email_outbox (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('invite', 'update', 'cancel', 'reminder')),
  sequence int not null,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'logged', 'skipped', 'failed')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (event_id, user_id, kind, sequence)
);
create index if not exists email_outbox_due on public.email_outbox (next_attempt_at) where status in ('pending', 'sending');

-- The league newsletter (v18). Each issue is written in the site's code (src/lib/newsletters.js); when an
-- admin sends it, the rendered email is stored here and one outbox row is queued per member who gets it
-- (send_newsletter). {{name}} and {{unsubscribe}} in the html/text are filled in per person by the sender.
create table if not exists public.newsletters (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,120}$'),
  subject text not null check (char_length(subject) between 1 and 200),
  html text not null check (char_length(html) <= 300000),
  text text not null check (char_length(text) <= 100000),
  sent_at timestamptz,
  sent_by uuid references auth.users on delete set null,
  recipients int not null default 0,
  updated_at timestamptz not null default now()
);
-- A newsletter email has no cup night: kind 'newsletter', the issue's slug, and sequence 0 for the real send
-- (1, 2, … for an admin's test copies).
alter table public.email_outbox alter column event_id drop not null;
alter table public.email_outbox add column if not exists newsletter text references public.newsletters (slug) on delete cascade;
-- A "you were tagged" email (v21): kind 'mention' and the comment (its foreign key is added with the comments).
alter table public.email_outbox add column if not exists comment_id uuid;
alter table public.email_outbox drop constraint if exists email_outbox_kind_check;
alter table public.email_outbox add constraint email_outbox_kind_check
  check (kind in ('invite', 'update', 'cancel', 'reminder', 'newsletter', 'mention'));
alter table public.email_outbox drop constraint if exists email_outbox_target;
alter table public.email_outbox add constraint email_outbox_target
  check ((kind = 'newsletter') = (newsletter is not null) and (kind = 'mention') = (comment_id is not null)
         and (kind in ('newsletter', 'mention')) = (event_id is null));
create unique index if not exists email_outbox_newsletter on public.email_outbox (newsletter, user_id, sequence) where newsletter is not null;
-- A personal newsletter (v19, e.g. "your season in review") carries each person's own copy on their row; an
-- ordinary issue leaves these null and uses the newsletters row.
alter table public.email_outbox add column if not exists subject text check (subject is null or char_length(subject) <= 200);
alter table public.email_outbox add column if not exists html text check (html is null or char_length(html) <= 300000);
alter table public.email_outbox add column if not exists body_text text check (body_text is null or char_length(body_text) <= 100000);

-- ---- added in v5: recording a whole cup night at once ----
-- A member's night arrives as one submission per cup, sharing a batch id so an admin reviews them together.
-- rows: [{rid, raw, character, pts, assign, newName, races: [pos1..pos4] | null}]
alter table public.submissions add column if not exists maps text[] not null default '{}';
alter table public.submissions add column if not exists batch text;
create index if not exists submissions_batch on public.submissions (batch);

-- ---- added in v10: seasons ----
-- Every cup belongs to a season. New cups (and members' submissions) take league.settings.currentSeason,
-- which an admin bumps with Start next season; existing rows are Season 1. Editing a cup keeps its season,
-- and approving a submission files its cup in the season it was raced in.
alter table public.cups add column if not exists season int not null default 1 check (season between 1 and 99);
alter table public.submissions add column if not exists season int not null default 1 check (season between 1 and 99);
create index if not exists cups_season on public.cups (season);

-- ============ helpers ============

-- The season new cups go into (league.settings.currentSeason, 1 until an admin starts Season 2).
create or replace function public.current_season() returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select case when settings->>'currentSeason' ~ '^\d{1,2}$' then greatest(1, (settings->>'currentSeason')::int) end
                   from league where id = 1), 1);
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'owner'));
$$;

create or replace function public.league_has_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where role = 'owner');
$$;

-- Every new sign-up gets a member profile.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name, email, color)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
                  nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                  nullif(trim(new.raw_user_meta_data->>'name'), ''),
                  nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
                  'Racer'), 40),
    coalesce(new.email, ''),
    (array['#E5484D','#0090FF','#30A46C','#F76B15','#8E4EC6','#E93D82','#12A594','#D9A400','#6E56CF','#A18072','#3E63DD','#7C8A2E'])[1 + floor(random() * 12)::int]
  )
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- True while a result in a cup has no player.
create or replace function public.result_unclaimed(p_cup text, p_rid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cups c, jsonb_array_elements(c.results) r
                 where c.id = p_cup and r->>'rid' = p_rid and r->>'p' is null);
$$;

-- When someone confirms an email an admin invited, link them to that player.
create or replace function public.link_invited_player() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    update players p set user_id = new.id, registered_at = now()
      from player_invites i
      where i.player_id = p.id and i.email = lower(coalesce(new.email, '')) and p.user_id is null
        and not exists (select 1 from players x where x.user_id = new.id);
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed after insert or update of email_confirmed_at on auth.users
  for each row execute function public.link_invited_player();

-- A cup's tracks are fixed once it exists, except through set_cup_track (v16: an admin fixing a track that
-- was swapped on the night), which turns the lock off for its own transaction only.
create or replace function public.lock_cup_maps() returns trigger
language plpgsql as $$
begin
  if old.maps is distinct from new.maps and cardinality(old.maps) > 0
     and coalesce(current_setting('kl.maps_unlocked', true), '') <> 'on' then
    raise exception 'This cup''s tracks are locked and can''t be changed.';
  end if;
  return new;
end $$;
drop trigger if exists cups_lock_maps on public.cups;
create trigger cups_lock_maps before update on public.cups for each row execute function public.lock_cup_maps();

create or replace function public.race_points(p_position int) returns int
language sql immutable as $$ select (array[15,12,10,8,7,6,5,4,3,2,1,0])[p_position] $$;

-- The league's time zone (league.settings.timezone), used for times in emails and for "on the day"
-- reminders. Falls back to Toronto if it's missing or not a real zone name.
create or replace function public.league_timezone() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select z.name from league l join pg_timezone_names z on z.name = l.settings->>'timezone' where l.id = 1 limit 1),
                  'America/Toronto');
$$;

-- Trimmed, non-empty cup names, in order.
create or replace function public.event_cups(p_cups text[]) returns text[]
language sql immutable as $$
  select coalesce(array(select left(trim(x), 40) from unnest(p_cups) with ordinality u(x, i)
                        where coalesce(trim(x), '') <> '' order by i), '{}');
$$;

-- ============ row level security ============

alter table public.league enable row level security;
alter table public.players enable row level security;
alter table public.cups enable row level security;
alter table public.photos enable row level security;
alter table public.profiles enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_photos enable row level security;
alter table public.player_invites enable row level security;
alter table public.claims enable row level security;
alter table public.cup_templates enable row level security;
alter table public.race_results enable row level security;
alter table public.events enable row level security;
alter table public.event_commitments enable row level security;
alter table public.event_track_votes enable row level security;
alter table public.email_tokens enable row level security;
alter table public.email_outbox enable row level security;

-- Public league data: anyone reads; admins write. (What signed-out visitors may read is narrowed to
-- the public columns in "what signed-out visitors can see", near the end.)
do $$
declare t text;
begin
  foreach t in array array['league', 'players', 'cups', 'cup_templates'] loop
    execute format('drop policy if exists "public read" on public.%I', t);
    execute format('drop policy if exists "admins write" on public.%I', t);
    execute format('create policy "public read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "admins write" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Results photos still kept in the table (before they're moved to Storage): signed-in members only,
-- since they show the inside of someone's home. Admins write.
drop policy if exists "public read" on public.photos;
drop policy if exists "admins write" on public.photos;
drop policy if exists "members read" on public.photos;
create policy "members read" on public.photos for select to authenticated using (true);
create policy "admins write" on public.photos for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Profiles: read your own (admins read all); edit only your own profile fields.
drop policy if exists "read own or admin" on public.profiles;
drop policy if exists "update own" on public.profiles;
create policy "read own or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name, color, favorite_character, favorite_vehicle, favorite_tracks, email_cup_nights, email_newsletter, email_mentions, avatar_path, avatar_crop, updated_at) on public.profiles to authenticated;

-- Submissions: members create and see their own; admins see and review all.
drop policy if exists "read own or admin" on public.submissions;
drop policy if exists "create own pending" on public.submissions;
drop policy if exists "admins update" on public.submissions;
drop policy if exists "withdraw own pending or admin" on public.submissions;
create policy "read own or admin" on public.submissions for select to authenticated using (submitted_by = auth.uid() or public.is_admin());
create policy "create own pending" on public.submissions for insert to authenticated with check (submitted_by = auth.uid() and status = 'pending' and reviewed_by is null);
create policy "admins update" on public.submissions for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "withdraw own pending or admin" on public.submissions for delete to authenticated using (public.is_admin() or (submitted_by = auth.uid() and status = 'pending'));

drop policy if exists "read own or admin" on public.submission_photos;
drop policy if exists "create own" on public.submission_photos;
drop policy if exists "delete own or admin" on public.submission_photos;
create policy "read own or admin" on public.submission_photos for select to authenticated using (submitted_by = auth.uid() or public.is_admin());
create policy "create own" on public.submission_photos for insert to authenticated with check (submitted_by = auth.uid());
create policy "delete own or admin" on public.submission_photos for delete to authenticated using (public.is_admin() or submitted_by = auth.uid());

drop policy if exists "admins only" on public.player_invites;
create policy "admins only" on public.player_invites for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Claims: request for yourself on points that are still unclaimed; see your own; admins review.
drop policy if exists "read own or admin" on public.claims;
drop policy if exists "request own" on public.claims;
drop policy if exists "admins update" on public.claims;
drop policy if exists "withdraw own pending or admin" on public.claims;
create policy "read own or admin" on public.claims for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "request own" on public.claims for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and reviewed_by is null and player_id is null and public.result_unclaimed(cup_id, rid));
create policy "admins update" on public.claims for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "withdraw own pending or admin" on public.claims for delete to authenticated using (public.is_admin() or (user_id = auth.uid() and status = 'pending'));

-- Race results: everyone reads; all writes go through enter_race / clear_race (below), which check who you are.
drop policy if exists "public read" on public.race_results;
create policy "public read" on public.race_results for select to anon, authenticated using (true);
revoke insert, update, delete on public.race_results from anon, authenticated;

-- Cup nights and who's in: everyone reads; changes go through the event functions below.
drop policy if exists "public read" on public.events;
create policy "public read" on public.events for select to anon, authenticated using (true);
revoke insert, update, delete on public.events from anon, authenticated;
-- Who's in: members only (signed-out visitors see names through event_attendees()).
drop policy if exists "public read" on public.event_commitments;
drop policy if exists "members read" on public.event_commitments;
create policy "members read" on public.event_commitments for select to authenticated using (true);
revoke insert, update, delete on public.event_commitments from anon, authenticated;

-- Track votes: members read; votes go through vote_track / unvote_track.
drop policy if exists "members read" on public.event_track_votes;
create policy "members read" on public.event_track_votes for select to authenticated using (true);
revoke insert, update, delete on public.event_track_votes from anon, authenticated;

-- Email tokens and the outbox have no policies: only the functions below and the service role reach them.
revoke all on public.email_tokens, public.email_outbox from anon, authenticated;
alter table public.newsletters enable row level security;
revoke all on public.newsletters from anon, authenticated;

-- ============ actions ============

-- First signed-in person to call this becomes the owner. Works once.
create or replace function public.claim_ownership() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  lock table profiles in share row exclusive mode;
  if exists (select 1 from profiles where role = 'owner') then raise exception 'This league already has an owner.'; end if;
  update profiles set role = 'owner', updated_at = now() where id = auth.uid();
end $$;

-- Admins promote or demote members. Nobody can change the owner.
create or replace function public.set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only admins can change roles.'; end if;
  if p_role not in ('member', 'admin') then raise exception 'Role must be member or admin.'; end if;
  if exists (select 1 from profiles where id = p_user and role = 'owner') then raise exception 'The owner''s role can''t be changed.'; end if;
  update profiles set role = p_role, updated_at = now() where id = p_user;
end $$;

-- Add or update a cup (and any new players), optionally approving the submission it came from.
create or replace function public.save_cup(p_cup jsonb, p_players jsonb default '[]'::jsonb, p_photo text default null, p_submission text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only admins can save cups.'; end if;
  if exists (select r->>'p' from jsonb_array_elements(p_cup->'results') r where r->>'p' is not null group by 1 having count(*) > 1) then
    raise exception 'The same player appears twice in this cup.';
  end if;
  insert into players (id, name, color, aliases)
    select x->>'id', x->>'name', x->>'color', coalesce(array(select jsonb_array_elements_text(x->'aliases')), '{}')
    from jsonb_array_elements(p_players) x
  on conflict (id) do update set name = excluded.name, color = excluded.color, aliases = excluded.aliases;
  insert into cups (id, cup, date, week, max, results, notes, has_photo, added_at, added_by, season)
  values (p_cup->>'id', p_cup->>'cup', (p_cup->>'date')::date, coalesce((p_cup->>'week')::int, 1), (p_cup->>'max')::int, p_cup->'results',
          coalesce(p_cup->>'notes', ''), coalesce((p_cup->>'has_photo')::boolean, false), (p_cup->>'added_at')::bigint, auth.uid(),
          coalesce((select season from submissions where id = p_submission), current_season()))
  on conflict (id) do update set cup = excluded.cup, date = excluded.date, week = excluded.week, max = excluded.max, results = excluded.results,
    notes = excluded.notes, has_photo = excluded.has_photo;
  if p_photo is not null then
    insert into photos (cup_id, data) values (p_cup->>'id', p_photo) on conflict (cup_id) do update set data = excluded.data;
  end if;
  if p_submission is not null then
    update submissions set status = 'approved', reviewed_by = auth.uid(), reviewed_at = (extract(epoch from now()) * 1000)::bigint, cup_id = p_cup->>'id'
      where id = p_submission;
    delete from submission_photos where id = p_submission;
  end if;
end $$;

create or replace function public.reject_submission(p_id text, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only admins can review submissions.'; end if;
  update submissions set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = (extract(epoch from now()) * 1000)::bigint,
    review_note = left(coalesce(p_note, ''), 200) where id = p_id;
  delete from submission_photos where id = p_id;
end $$;

-- Members submit a cup and its photo together. Runs as the caller, so the policies above apply.
create or replace function public.submit_cup(p_sub jsonb, p_photo text default null) returns void
language plpgsql security invoker set search_path = public as $$
begin
  insert into submissions (id, cup, date, week, max, rows, notes, has_photo, status, submitted_by, submitter_name, submitted_at, maps, batch, season)
  values (p_sub->>'id', p_sub->>'cup', (p_sub->>'date')::date, coalesce((p_sub->>'week')::int, 1), (p_sub->>'max')::int, p_sub->'rows', coalesce(p_sub->>'notes', ''),
          p_photo is not null, 'pending', auth.uid(),
          coalesce((select display_name from profiles where id = auth.uid()), ''), (extract(epoch from now()) * 1000)::bigint,
          array(select jsonb_array_elements_text(coalesce(p_sub->'maps', '[]'::jsonb))), nullif(p_sub->>'batch', ''), current_season());
  if p_photo is not null then
    insert into submission_photos (id, data, submitted_by) values (p_sub->>'id', p_photo, auth.uid());
  end if;
end $$;

-- League settings and player renames/removals. Players with recorded cups can't be removed.
create or replace function public.save_settings(p_settings jsonb, p_names jsonb default '[]'::jsonb, p_removed text[] default '{}') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only admins can change league settings.'; end if;
  insert into league (id, settings) values (1, p_settings) on conflict (id) do update set settings = excluded.settings;
  update players p set name = x->>'name' from jsonb_array_elements(p_names) x where p.id = x->>'id';
  delete from players p where p.id = any(p_removed)
    and not exists (select 1 from cups c, jsonb_array_elements(c.results) r where r->>'p' = p.id);
end $$;

-- Admins add, rename, remove players and set each player's invite email or linked account.
-- p_players: [{id, name, color?, email?, user_id?, remove?}]; "user_id": "" unlinks.
create or replace function public.save_players(p_players jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare x jsonb; pid text; em text;
begin
  if not is_admin() then raise exception 'Only admins can manage players.'; end if;
  for x in select * from jsonb_array_elements(p_players) loop
    pid := x->>'id';
    if coalesce((x->>'remove')::boolean, false) then
      if exists (select 1 from cups c, jsonb_array_elements(c.results) r where r->>'p' = pid) then
        raise exception '% has recorded cups and can''t be removed.', coalesce(x->>'name', 'That player');
      end if;
      delete from players where id = pid;
      continue;
    end if;
    insert into players (id, name, color) values (pid, trim(x->>'name'), coalesce(nullif(x->>'color', ''), '#0090FF'))
      on conflict (id) do update set name = excluded.name;
    em := lower(trim(coalesce(x->>'email', '')));
    if em = '' then delete from player_invites where player_id = pid;
    else
      begin
        insert into player_invites (player_id, email) values (pid, em) on conflict (player_id) do update set email = excluded.email;
      exception when unique_violation then
        raise exception 'The email % is already attached to another player.', em;
      end;
    end if;
    if x ? 'user_id' then
      begin
        update players set user_id = nullif(x->>'user_id', '')::uuid,
          registered_at = (select created_at from profiles where id = nullif(x->>'user_id', '')::uuid)
          where id = pid and user_id is distinct from nullif(x->>'user_id', '')::uuid;
      exception when unique_violation then
        raise exception 'That account is already linked to another player.';
      end;
    end if;
    -- An invited email that already belongs to a confirmed account links right away.
    if em <> '' then
      update players p set user_id = u.id, registered_at = pr.created_at
        from auth.users u join profiles pr on pr.id = u.id
        where p.id = pid and p.user_id is null and lower(u.email) = em and u.email_confirmed_at is not null
          and not exists (select 1 from players y where y.user_id = u.id);
    end if;
  end loop;
end $$;

-- Give unclaimed points to the account that asked for them (creating its player if needed).
create or replace function public.approve_claim(p_claim text) returns void
language plpgsql security definer set search_path = public as $$
declare cl claims; pl players; prof profiles; cu cups; newres jsonb; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if not is_admin() then raise exception 'Only admins can review claims.'; end if;
  select * into cl from claims where id = p_claim for update;
  if not found then raise exception 'That request no longer exists.'; end if;
  if cl.status <> 'pending' then raise exception 'That request was already reviewed.'; end if;
  select * into cu from cups where id = cl.cup_id for update;
  if not found then raise exception 'That cup was deleted.'; end if;
  if not exists (select 1 from jsonb_array_elements(cu.results) r where r->>'rid' = cl.rid and r->>'p' is null) then
    raise exception 'Those points were already given to someone.';
  end if;
  select * into pl from players where user_id = cl.user_id;
  if not found then
    select * into prof from profiles where id = cl.user_id;
    if not found then raise exception 'That account no longer exists.'; end if;
    insert into players (id, name, color, aliases, user_id, registered_at)
      values ('p' || substr(md5(random()::text || clock_timestamp()::text), 1, 12), prof.display_name, prof.color, '{}', cl.user_id, prof.created_at)
      returning * into pl;
  end if;
  if exists (select 1 from jsonb_array_elements(cu.results) r where r->>'p' = pl.id) then
    raise exception '% already has a result in this cup.', pl.name;
  end if;
  select jsonb_agg(case when r->>'rid' = cl.rid
           then r || jsonb_build_object('p', pl.id) || (case when cl.character <> '' then jsonb_build_object('character', cl.character) else '{}'::jsonb end)
           else r end order by ord)
    into newres from jsonb_array_elements(cu.results) with ordinality as t(r, ord);
  update cups set results = newres where id = cu.id;
  update claims set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now_ms, player_id = pl.id where id = cl.id;
  update claims set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now_ms, review_note = 'Those points went to another player.'
    where cup_id = cl.cup_id and rid = cl.rid and status = 'pending' and id <> cl.id;
end $$;

create or replace function public.reject_claim(p_claim text, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only admins can review claims.'; end if;
  update claims set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = (extract(epoch from now()) * 1000)::bigint,
    review_note = left(coalesce(p_note, ''), 200) where id = p_claim and status = 'pending';
end $$;

-- Build a cup from 4 tracks and open it for racing. Its tracks are locked from here on.
create or replace function public.create_cup(p_cup jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare m text[] := array(select jsonb_array_elements_text(p_cup->'maps'));
begin
  if not is_admin() then raise exception 'Only admins can create cups.'; end if;
  if cardinality(m) <> 4 or exists (select 1 from unnest(m) x where coalesce(trim(x), '') = '') then
    raise exception 'Pick all 4 tracks.';
  end if;
  insert into cups (id, cup, date, week, max, results, notes, has_photo, added_at, added_by, status, maps, template_id, season)
  values (p_cup->>'id', left(trim(p_cup->>'cup'), 40), (p_cup->>'date')::date, coalesce((p_cup->>'week')::int, 1),
          coalesce((p_cup->>'max')::int, 60), '[]'::jsonb, '', false, (extract(epoch from now()) * 1000)::bigint, auth.uid(),
          'racing', m, nullif(p_cup->>'template_id', ''), current_season());
end $$;

-- v16: change one race's track in a cup, when a different track was raced than the one built. Admins only.
create or replace function public.set_cup_track(p_cup text, p_race int, p_track text) returns void
language plpgsql security definer set search_path = public as $$
declare m text[]; t text := left(trim(coalesce(p_track, '')), 60);
begin
  if not is_admin() then raise exception 'Only admins can change a cup''s tracks.'; end if;
  select maps into m from cups where id = p_cup for update;
  if not found then raise exception 'That cup doesn''t exist.'; end if;
  if cardinality(m) <> 4 then raise exception 'This cup has no tracks recorded to change.'; end if;
  if p_race not between 1 and 4 then raise exception 'Race must be 1 to 4.'; end if;
  if t = '' then raise exception 'Pick a track.'; end if;
  m[p_race] := t;
  perform set_config('kl.maps_unlocked', 'on', true);
  update cups set maps = m where id = p_cup;
  perform set_config('kl.maps_unlocked', '', true);
end $$;

-- Your own player, created from your profile the first time you need one.
create or replace function public.my_player_id() returns text
language plpgsql security definer set search_path = public as $$
declare pid text; prof profiles;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select id into pid from players where user_id = auth.uid();
  if pid is null then
    select * into prof from profiles where id = auth.uid();
    if not found then raise exception 'Your profile is still being set up. Refresh and try again.'; end if;
    pid := 'p' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
    insert into players (id, name, color, aliases, user_id, registered_at) values (pid, prof.display_name, prof.color, '{}', auth.uid(), prof.created_at);
  end if;
  return pid;
end $$;

-- Record a finishing position for one race. Racers enter their own; admins can enter for anyone (p_player).
create or replace function public.enter_race(p_cup text, p_race int, p_position int, p_character text default '', p_player text default null) returns void
language plpgsql security definer set search_path = public as $$
declare pid text; st text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select status into st from cups where id = p_cup;
  if st is null then raise exception 'That cup doesn''t exist.'; end if;
  if st <> 'racing' then raise exception 'This cup is finished. Ask an admin to reopen it to change results.'; end if;
  if p_race not between 1 and 4 then raise exception 'Race must be 1 to 4.'; end if;
  if p_position not between 1 and 12 then raise exception 'Position must be 1st to 12th.'; end if;
  if p_player is not null then
    if not is_admin() then raise exception 'Only admins can enter results for someone else.'; end if;
    if not exists (select 1 from players where id = p_player) then raise exception 'That player doesn''t exist.'; end if;
    pid := p_player;
  else
    pid := my_player_id();
  end if;
  insert into race_results (cup_id, race, player_id, position, points, character, entered_by, entered_at)
  values (p_cup, p_race, pid, p_position, race_points(p_position), left(coalesce(p_character, ''), 40), auth.uid(), (extract(epoch from now()) * 1000)::bigint)
  on conflict (cup_id, race, player_id) do update set position = excluded.position, points = excluded.points,
    character = excluded.character, entered_by = excluded.entered_by, entered_at = excluded.entered_at;
end $$;

create or replace function public.clear_race(p_cup text, p_race int, p_player text default null) returns void
language plpgsql security definer set search_path = public as $$
declare pid text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if (select status from cups where id = p_cup) is distinct from 'racing' then raise exception 'This cup is finished.'; end if;
  if p_player is not null then
    if not is_admin() then raise exception 'Only admins can clear someone else''s result.'; end if;
    pid := p_player;
  else
    select id into pid from players where user_id = auth.uid();
  end if;
  delete from race_results where cup_id = p_cup and race = p_race and player_id = pid;
end $$;

-- Close a cup: totals come from the race entries; the character is the one used most in the cup (latest wins ties).
-- p_unclaimed: [{pts, character}] for highlighted photo rows nobody entered.
create or replace function public.finish_cup(p_cup text, p_photo text default null, p_unclaimed jsonb default '[]'::jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare res jsonb;
begin
  if not is_admin() then raise exception 'Only admins can finish cups.'; end if;
  if (select status from cups where id = p_cup) is distinct from 'racing' then raise exception 'That cup isn''t in progress.'; end if;
  with tot as (
    select player_id, sum(points) pts from race_results where cup_id = p_cup group by player_id
  ), ch as (
    select distinct on (player_id) player_id, character from (
      select player_id, character, count(*) n, max(race) last_race from race_results
      where cup_id = p_cup and character <> '' group by player_id, character
    ) x order by player_id, n desc, last_race desc
  )
  select coalesce(jsonb_agg(jsonb_build_object('rid', 'p_' || t.player_id, 'p', t.player_id, 'pts', t.pts,
           'character', coalesce(c.character, ''), 'raw', '') order by t.pts desc), '[]'::jsonb)
    into res from tot t left join ch c using (player_id);
  -- A reopened cup keeps the unclaimed results it already had.
  select res || coalesce(jsonb_agg(r), '[]'::jsonb) into res
    from cups cu, jsonb_array_elements(cu.results) r where cu.id = p_cup and r->>'p' is null;
  select res || coalesce(jsonb_agg(jsonb_build_object('rid', 'u' || substr(md5(random()::text || ord::text), 1, 10), 'p', null,
           'pts', (u->>'pts')::int, 'character', coalesce(u->>'character', ''), 'raw', '')), '[]'::jsonb)
    into res from jsonb_array_elements(p_unclaimed) with ordinality as t(u, ord);
  if jsonb_array_length(res) = 0 then raise exception 'Nobody has entered any results for this cup yet.'; end if;
  update cups set results = res, status = 'complete', has_photo = has_photo or p_photo is not null where id = p_cup;
  if p_photo is not null then
    insert into photos (cup_id, data) values (p_cup, p_photo) on conflict (cup_id) do update set data = excluded.data;
  end if;
end $$;

-- Record finished cups in one go: a whole cup night, an approved member submission, or an edit to one cup.
-- p_cups: [{id, cup, date, week, max, notes, maps: [4 tracks] or [], has_photo, added_at,
--           results: [{rid, p, pts, character, raw}],
--           races?: [{player_id, race, position, character}],  -- present = replace this cup's race-by-race rows
--           submission?: id}]                                    -- the pending submission this cup approves
-- p_players: [{id, name, color}] new players to create first. Photos are saved separately (photos table).
create or replace function public.save_cup_night(p_cups jsonb, p_players jsonb default '[]'::jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  c jsonb; cid text; nm text; mx int; m text[]; n int := 0; old_status text; bad record;
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if not is_admin() then raise exception 'Only admins can save cups.'; end if;
  if jsonb_typeof(p_cups) is distinct from 'array' or jsonb_array_length(p_cups) = 0 then raise exception 'Add at least one cup.'; end if;
  insert into players (id, name, color, aliases)
    select x->>'id', left(trim(x->>'name'), 40), coalesce(nullif(x->>'color', ''), '#0090FF'), '{}'
    from jsonb_array_elements(coalesce(p_players, '[]'::jsonb)) x
  on conflict (id) do nothing;

  for c in select * from jsonb_array_elements(p_cups) loop
    n := n + 1;
    cid := c->>'id';
    nm := left(trim(coalesce(c->>'cup', '')), 40);
    mx := coalesce((c->>'max')::int, 60);
    m := array(select jsonb_array_elements_text(coalesce(c->'maps', '[]'::jsonb)));
    if coalesce(cid, '') = '' then raise exception 'Cup % is missing its id.', n; end if;
    if nm = '' then raise exception 'Cup % needs a name.', n; end if;
    if cardinality(m) not in (0, 4) or exists (select 1 from unnest(m) x where coalesce(trim(x), '') = '') then
      raise exception '% needs all 4 tracks, or none.', nm;
    end if;
    if jsonb_typeof(c->'results') is distinct from 'array' or jsonb_array_length(c->'results') = 0 then
      raise exception 'Nobody has a result in %.', nm;
    end if;
    if jsonb_array_length(c->'results') > 24 then raise exception '% has more than 24 results.', nm; end if;
    if exists (select 1 from jsonb_array_elements(c->'results') r
               where coalesce(r->>'pts', '') !~ '^\d{1,4}$' or (r->>'pts')::int > mx) then
      raise exception 'Points in % must be whole numbers from 0 to %.', nm, mx;
    end if;
    if exists (select r->>'p' from jsonb_array_elements(c->'results') r where r->>'p' is not null group by 1 having count(*) > 1) then
      raise exception 'The same player appears twice in %.', nm;
    end if;
    if exists (select 1 from jsonb_array_elements(c->'results') r
               where r->>'p' is not null and not exists (select 1 from players p where p.id = r->>'p')) then
      raise exception 'A result in % belongs to a player who no longer exists.', nm;
    end if;

    select status into old_status from cups where id = cid for update;
    if old_status = 'racing' then raise exception '% is still being raced. Finish it on Race night first.', nm; end if;

    insert into cups (id, cup, date, week, max, results, notes, has_photo, added_at, added_by, status, maps, season)
    values (cid, nm, (c->>'date')::date, coalesce((c->>'week')::int, 1), mx, c->'results', left(coalesce(c->>'notes', ''), 500),
            coalesce((c->>'has_photo')::boolean, false), coalesce((c->>'added_at')::bigint, now_ms + n), auth.uid(), 'complete', m,
            coalesce((select season from submissions where id = nullif(c->>'submission', '')), current_season()))
    on conflict (id) do update set cup = excluded.cup, date = excluded.date, week = excluded.week, max = excluded.max,
      results = excluded.results, notes = excluded.notes, has_photo = cups.has_photo or excluded.has_photo,
      maps = case when cardinality(cups.maps) > 0 then cups.maps else excluded.maps end;

    if c ? 'races' then
      delete from race_results where cup_id = cid;
      insert into race_results (cup_id, race, player_id, position, points, character, entered_by, entered_at)
        select cid, (x->>'race')::int, x->>'player_id', (x->>'position')::int, race_points((x->>'position')::int),
               left(coalesce(x->>'character', ''), 40), auth.uid(), now_ms
        from jsonb_array_elements(coalesce(c->'races', '[]'::jsonb)) x;
      select race, position into bad from race_results where cup_id = cid group by race, position having count(*) > 1 limit 1;
      if found then raise exception 'In %, race %: two racers finished in place %.', nm, bad.race, bad.position; end if;
      if exists (select 1 from (select player_id, sum(points) s from race_results where cup_id = cid group by player_id) t
                 where not exists (select 1 from jsonb_array_elements(c->'results') r where r->>'p' = t.player_id and (r->>'pts')::int = t.s)) then
        raise exception 'The race-by-race points in % don''t match the totals.', nm;
      end if;
    end if;

    if coalesce(c->>'submission', '') <> '' then
      update submissions set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now_ms, cup_id = cid
        where id = c->>'submission' and status = 'pending';
      if not found then raise exception 'The submission for % was already reviewed or withdrawn.', nm; end if;
      delete from submission_photos where id = c->>'submission';
    end if;
  end loop;
end $$;

-- Reopen a finished, race-by-race cup so entries can be corrected. Finishing it again rebuilds its totals.
create or replace function public.reopen_cup(p_cup text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only admins can reopen cups.'; end if;
  if not exists (select 1 from race_results where cup_id = p_cup) then raise exception 'Only cups raced race-by-race can be reopened.'; end if;
  update cups set status = 'racing' where id = p_cup;
  update claims set status = 'rejected', review_note = 'The cup was reopened.' where cup_id = p_cup and status = 'pending';
end $$;

-- Lets a signed-in person delete their own account. The owner can't.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if exists (select 1 from profiles where id = auth.uid() and role = 'owner') then raise exception 'The owner''s account can''t be deleted.'; end if;
  -- Your comments go with you; one that has replies stays as "deleted" so the replies keep their place.
  if to_regclass('public.news_comments') is not null then
    update news_comments c set deleted_at = now(), body = '', mentions = '{}', attachments = '[]'
      where c.user_id = auth.uid() and exists (select 1 from news_comments r where r.parent_id = c.id);
    delete from news_comments where user_id = auth.uid() and deleted_at is null;
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ============ cup nights ============

-- Queue one email of this kind for everyone who has cup night emails on (internal).
create or replace function public.queue_event_emails(p_event uuid, p_kind text, p_sequence int) returns void
language sql security definer set search_path = public as $$
  insert into email_outbox (event_id, user_id, kind, sequence)
  select p_event, p.id, p_kind, p_sequence from profiles p where p.email_cup_nights
  on conflict (event_id, user_id, kind, sequence) do nothing;
$$;

-- Admins schedule a cup night. Cups are optional (none = "Cup TBD"). Queues an invite for everyone opted in.
create or replace function public.create_event(p_starts_at timestamptz, p_cups text[] default '{}', p_notes text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare eid uuid; c text[] := event_cups(p_cups);
begin
  if not is_admin() then raise exception 'Only admins can schedule cup nights.'; end if;
  if p_starts_at is null then raise exception 'Pick a date and time.'; end if;
  if p_starts_at <= now() then raise exception 'That time has already passed.'; end if;
  if cardinality(c) > 8 then raise exception 'A cup night can have up to 8 cups.'; end if;
  insert into events (starts_at, cups, notes, created_by)
  values (p_starts_at, c, left(trim(coalesce(p_notes, '')), 500), auth.uid())
  returning id into eid;
  perform queue_event_emails(eid, 'invite', 0);
  return eid;
end $$;

-- Admins edit a cup night. A new date/time or different cups bumps the calendar sequence and queues an
-- update email; a notes-only edit changes nothing else.
create or replace function public.update_event(p_id uuid, p_starts_at timestamptz, p_cups text[] default '{}', p_notes text default '') returns void
language plpgsql security definer set search_path = public as $$
declare e events; c text[] := event_cups(p_cups); changed boolean;
begin
  if not is_admin() then raise exception 'Only admins can edit cup nights.'; end if;
  select * into e from events where id = p_id for update;
  if not found then raise exception 'That cup night doesn''t exist.'; end if;
  if e.status = 'cancelled' then raise exception 'This cup night was cancelled.'; end if;
  if p_starts_at is null then raise exception 'Pick a date and time.'; end if;
  if cardinality(c) > 8 then raise exception 'A cup night can have up to 8 cups.'; end if;
  if p_starts_at <> e.starts_at and p_starts_at <= now() then raise exception 'That time has already passed.'; end if;
  changed := p_starts_at <> e.starts_at or c is distinct from e.cups;
  update events set starts_at = p_starts_at, cups = c, notes = left(trim(coalesce(p_notes, '')), 500),
    sequence = e.sequence + case when changed then 1 else 0 end, updated_at = now()
  where id = p_id;
  if changed and p_starts_at > now() then perform queue_event_emails(p_id, 'update', e.sequence + 1); end if;
end $$;

-- Admins cancel a cup night. Cancelling twice does nothing the second time.
create or replace function public.cancel_event(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e events;
begin
  if not is_admin() then raise exception 'Only admins can cancel cup nights.'; end if;
  select * into e from events where id = p_id for update;
  if not found then raise exception 'That cup night doesn''t exist.'; end if;
  if e.status = 'cancelled' then return; end if;
  update events set status = 'cancelled', sequence = e.sequence + 1, updated_at = now() where id = p_id;
  if e.starts_at > now() then perform queue_event_emails(p_id, 'cancel', e.sequence + 1); end if;
end $$;

-- "I'm in" and "Leave". Both are safe to repeat. You can join until 3 hours after the start.
create or replace function public.join_event(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e events;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into e from events where id = p_id;
  if not found then raise exception 'That cup night doesn''t exist.'; end if;
  if e.status = 'cancelled' then raise exception 'This cup night was cancelled.'; end if;
  if e.starts_at < now() - interval '3 hours' then raise exception 'This cup night is over.'; end if;
  insert into event_commitments (event_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
end $$;

create or replace function public.leave_event(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  delete from event_commitments where event_id = p_id and user_id = auth.uid();
  delete from event_track_votes where event_id = p_id and user_id = auth.uid();
end $$;

-- Vote for a track for a cup night (suggesting a new one is the same call). Only people who are in can
-- vote, while the night is open (until 3 hours after the start), up to 8 tracks each. Safe to repeat.
create or replace function public.vote_track(p_event uuid, p_track text) returns void
language plpgsql security definer set search_path = public as $$
declare e events; t text := btrim(coalesce(p_track, ''));
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if t = '' or char_length(t) > 60 then raise exception 'Pick a track.'; end if;
  select * into e from events where id = p_event;
  if not found then raise exception 'That cup night doesn''t exist.'; end if;
  if e.status = 'cancelled' then raise exception 'This cup night was cancelled.'; end if;
  if e.starts_at < now() - interval '3 hours' then raise exception 'This cup night is over.'; end if;
  if not exists (select 1 from event_commitments where event_id = p_event and user_id = auth.uid()) then
    raise exception 'Say you''re in for this cup night to vote on tracks.';
  end if;
  if exists (select 1 from event_track_votes where event_id = p_event and user_id = auth.uid() and track = t) then return; end if;
  if (select count(*) from event_track_votes where event_id = p_event and user_id = auth.uid()) >= 8 then
    raise exception 'You''ve used all 8 votes. Take one back to vote for another track.';
  end if;
  insert into event_track_votes (event_id, user_id, track) values (p_event, auth.uid(), t);
end $$;

create or replace function public.unvote_track(p_event uuid, p_track text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  delete from event_track_votes where event_id = p_event and user_id = auth.uid() and track = btrim(coalesce(p_track, ''));
end $$;

-- The vote so far for a cup night, most votes first (ties: suggested first). Signed-in members only.
create or replace function public.track_vote_tally(p_event uuid)
returns table (track text, votes int, voters jsonb, mine boolean, first_at timestamptz)
language sql stable security definer set search_path = public as $$
  select v.track, count(*)::int,
         jsonb_agg(jsonb_build_object('name', coalesce(p.display_name, 'Racer'), 'color', p.color) order by v.created_at),
         coalesce(bool_or(v.user_id = auth.uid()), false), min(v.created_at)
  from event_track_votes v left join profiles p on p.id = v.user_id
  where v.event_id = p_event and auth.uid() is not null
  group by v.track
  order by count(*) desc, min(v.created_at);
$$;

-- Who's in, with display names (profiles are otherwise private to their owner and admins).
-- Who's in for each cup night. Account ids only go to signed-in members (to show "you're in").
create or replace function public.event_attendees() returns table (event_id uuid, user_id uuid, display_name text, color text, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.event_id, case when auth.uid() is null then null else c.user_id end, p.display_name, p.color, c.created_at
  from event_commitments c join profiles p on p.id = c.user_id
  order by c.created_at;
$$;

-- Everyone who has signed up (confirmed accounts only). Signed-in members only, and never emails: just what
-- the profile shows, plus which player each account is (added in v9) and the path of their profile picture
-- (v13; the site shows it next to their name everywhere). Changing the columns needs the drop first.
drop function if exists public.league_members();
create or replace function public.league_members()
returns table (display_name text, color text, role text, favorite_character text, favorite_tracks text[],
               joined_at timestamptz, player_id text, is_me boolean, user_id uuid, avatar_path text)
language sql stable security definer set search_path = public as $$
  select p.display_name, p.color, p.role, p.favorite_character, p.favorite_tracks, p.created_at,
         (select pl.id from players pl where pl.user_id = p.id limit 1), p.id = auth.uid(), p.id, p.avatar_path
  from profiles p join auth.users u on u.id = p.id
  where auth.uid() is not null and u.email_confirmed_at is not null
  order by p.created_at;
$$;

-- The unsubscribe link in every email. The token is the only credential, so signed-out visitors can use it.
-- p_list says which emails stop: 'cup_nights' (the default), 'newsletter' (v18) or 'mentions' (v21).
drop function if exists public.unsubscribe_email(uuid);
create or replace function public.unsubscribe_email(p_token uuid, p_list text default 'cup_nights') returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  select user_id into uid from email_tokens where token = p_token;
  if uid is null then return false; end if;
  if p_list = 'newsletter' then
    update profiles set email_newsletter = false, updated_at = now() where id = uid;
  elsif p_list = 'mentions' then
    update profiles set email_mentions = false, updated_at = now() where id = uid;
  else
    update profiles set email_cup_nights = false, updated_at = now() where id = uid;
  end if;
  return true;
end $$;

-- Day-of reminders for people who are in and have emails on. pg_cron runs this every 15 minutes; re-running
-- never queues a second reminder for the same person and event version. Reminders go out from
-- league.settings.reminderHour (default 9) in the league time zone, or sooner if the night starts within 2 hours.
create or replace function public.queue_event_reminders(p_now timestamptz default now()) returns int
language plpgsql security definer set search_path = public as $$
declare tz text := league_timezone(); hr int; n int;
begin
  select case when settings->>'reminderHour' ~ '^\d{1,2}$' then (settings->>'reminderHour')::int end into hr from league where id = 1;
  hr := coalesce(hr, 9);
  insert into email_outbox (event_id, user_id, kind, sequence)
  select e.id, c.user_id, 'reminder', e.sequence
  from events e
  join event_commitments c on c.event_id = e.id
  join profiles p on p.id = c.user_id
  where e.status = 'scheduled' and p.email_cup_nights and e.starts_at > p_now
    and (e.starts_at at time zone tz)::date = (p_now at time zone tz)::date
    and (extract(hour from p_now at time zone tz) >= hr or e.starts_at <= p_now + interval '2 hours')
  on conflict (event_id, user_id, kind, sequence) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- The background sender (send-emails Edge Function, service role only) calls this for a batch. It drops
-- emails that no longer apply and marks the rest 'sending'. Rows stuck in 'sending' for 10 minutes are
-- retried; the sender passes the row id to the email provider as an idempotency key, so a retry can't
-- deliver twice. Newsletter rows (v18) come with the issue's subject, html and text; "you were tagged" rows
-- (v21) with the comment: who wrote it, on which story, and its text as read.
drop function if exists public.claim_emails(int, timestamptz);
create or replace function public.claim_emails(p_limit int default 20, p_now timestamptz default now())
returns table (id bigint, kind text, seq int, email text, display_name text, unsubscribe_token uuid,
               event_id uuid, starts_at timestamptz, cups text[], notes text, timezone text,
               newsletter text, subject text, html text, body_text text,
               comment_id uuid, story text, story_title text, comment_text text, comment_author text, comment_pictures int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  update email_outbox o set status = 'pending' where o.status = 'sending' and o.locked_at < p_now - interval '10 minutes';
  insert into email_tokens (user_id)
  select distinct o.user_id from email_outbox o where o.status = 'pending'
  on conflict (user_id) do nothing;

  return query
  with due as (
    select o.id from email_outbox o
    where o.status = 'pending' and o.next_attempt_at <= p_now
    order by o.id limit greatest(p_limit, 1)
    for update skip locked
  ), judged as (
    select o.id, case
      when o.kind = 'newsletter' then case
        when coalesce(u.email, '') = '' then 'no email address'
        when o.sequence = 0 and not coalesce(p.email_newsletter, true) then 'opted out'
      end
      when o.kind = 'mention' then case
        when coalesce(u.email, '') = '' then 'no email address'
        when not coalesce(p.email_mentions, true) then 'opted out'
        when cm.id is null or cm.deleted_at is not null or not (o.user_id = any(cm.mentions)) then 'comment deleted'
      end
      when not coalesce(p.email_cup_nights, false) then 'opted out'
      when coalesce(u.email, '') = '' then 'no email address'
      when o.kind <> 'cancel' and e.status = 'cancelled' then 'cup night cancelled'
      when o.kind <> 'cancel' and e.starts_at <= p_now then 'cup night already started'
      when o.kind in ('invite', 'update') and exists (
        select 1 from email_outbox n where n.event_id = o.event_id and n.user_id = o.user_id
          and n.kind in ('invite', 'update') and n.sequence > o.sequence) then 'replaced by a newer update'
      when o.kind = 'reminder' and (o.sequence <> e.sequence or not exists (
        select 1 from event_commitments c where c.event_id = o.event_id and c.user_id = o.user_id)) then 'no longer applies'
      when o.kind = 'cancel' and not exists (
        select 1 from email_outbox s where s.event_id = o.event_id and s.user_id = o.user_id
          and s.kind in ('invite', 'update') and s.status in ('sent', 'logged')) then 'never invited'
    end as skip
    from email_outbox o
    join due d on d.id = o.id
    left join events e on e.id = o.event_id
    left join news_comments cm on cm.id = o.comment_id
    left join profiles p on p.id = o.user_id
    left join auth.users u on u.id = o.user_id
  ), skipped as (
    update email_outbox o set status = 'skipped', last_error = j.skip
    from judged j where o.id = j.id and j.skip is not null
    returning o.id
  ), claimed as (
    update email_outbox o set status = 'sending', attempts = o.attempts + 1, locked_at = p_now
    from judged j where o.id = j.id and j.skip is null
    returning o.id, o.kind, o.sequence, o.user_id, o.event_id, o.newsletter, o.comment_id, o.subject as own_subject, o.html as own_html, o.body_text as own_text
  )
  select c.id, c.kind, c.sequence, u.email::text, p.display_name, t.token, e.id, e.starts_at, e.cups, e.notes, league_timezone(),
         n.slug, coalesce(c.own_subject, n.subject), coalesce(c.own_html, n.html), coalesce(c.own_text, n.text),
         cm.id, cm.story, cm.story_title, left(comment_text(cm.body), 1000), coalesce(ap.display_name, 'Someone'),
         coalesce(jsonb_array_length(cm.attachments), 0)
  from claimed c
  left join events e on e.id = c.event_id
  left join newsletters n on n.slug = c.newsletter
  left join news_comments cm on cm.id = c.comment_id
  left join profiles ap on ap.id = cm.user_id
  join auth.users u on u.id = c.user_id
  join profiles p on p.id = c.user_id
  left join email_tokens t on t.user_id = c.user_id
  order by c.id;
end $$;

-- The sender reports each email back. Failures retry with backoff (2, 4, 8, 16 minutes), then stop at 'failed'.
create or replace function public.complete_email(p_id bigint, p_ok boolean, p_error text default null, p_logged boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_ok then
    update email_outbox set status = case when p_logged then 'logged' else 'sent' end, sent_at = now(), last_error = null
    where id = p_id and status = 'sending';
  else
    update email_outbox set status = case when attempts >= 5 then 'failed' else 'pending' end,
      next_attempt_at = now() + make_interval(mins => power(2, attempts)::int), last_error = left(coalesce(p_error, ''), 500)
    where id = p_id and status = 'sending';
  end if;
end $$;

revoke execute on function public.claim_ownership, public.set_role, public.save_cup, public.reject_submission,
  public.submit_cup, public.save_settings, public.delete_my_account, public.save_players, public.approve_claim,
  public.reject_claim, public.create_cup, public.my_player_id, public.enter_race, public.clear_race, public.finish_cup,
  public.reopen_cup, public.save_cup_night, public.set_cup_track from public, anon;
grant execute on function public.claim_ownership, public.set_role, public.save_cup, public.reject_submission,
  public.submit_cup, public.save_settings, public.delete_my_account, public.save_players, public.approve_claim,
  public.reject_claim, public.create_cup, public.my_player_id, public.enter_race, public.clear_race, public.finish_cup,
  public.reopen_cup, public.save_cup_night, public.set_cup_track to authenticated;
grant execute on function public.is_admin, public.league_has_owner, public.result_unclaimed, public.race_points, public.current_season to anon, authenticated;

revoke execute on function public.create_event, public.update_event, public.cancel_event, public.join_event, public.leave_event from public, anon;
grant execute on function public.create_event, public.update_event, public.cancel_event, public.join_event, public.leave_event to authenticated;
revoke execute on function public.vote_track, public.unvote_track, public.track_vote_tally from public, anon;
grant execute on function public.vote_track, public.unvote_track, public.track_vote_tally to authenticated;
revoke execute on function public.league_members from public, anon;
grant execute on function public.league_members to authenticated;
grant execute on function public.event_attendees, public.unsubscribe_email, public.league_timezone, public.event_cups to anon, authenticated;
-- Background-job functions: the service role (Edge Functions) and pg_cron only.
revoke execute on function public.queue_event_emails, public.queue_event_reminders, public.claim_emails, public.complete_email
  from public, anon, authenticated;
grant execute on function public.queue_event_emails, public.queue_event_reminders, public.claim_emails, public.complete_email to service_role;

-- ============ v6: results photos in Storage ============
-- A cup's photo lives in the private "cup-photos" bucket as cups/<cup id>/<version>.jpg (at most 1600px)
-- plus <version>-thumb.jpg (600px wide); cups.photo_path holds the full-size path. The site re-encodes
-- every photo in the browser before uploading, which drops EXIF (GPS, camera). Members read; admins write.
-- Photos still in public.photos are moved by an admin from Admin › Results photos.
alter table public.cups add column if not exists photo_path text check (photo_path is null or char_length(photo_path) <= 200);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('cup-photos', 'cup-photos', false, 2097152, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "cup photos: members read" on storage.objects;
create policy "cup photos: members read" on storage.objects for select to authenticated using (bucket_id = 'cup-photos');
drop policy if exists "cup photos: admins write" on storage.objects;
create policy "cup photos: admins write" on storage.objects for all to authenticated
  using (bucket_id = 'cup-photos' and public.is_admin()) with check (bucket_id = 'cup-photos' and public.is_admin());

-- ============ v11: profile pictures in Storage ============
-- A profile picture lives in the private "avatars" bucket as <user id>/<version>.jpg (a 256px square the
-- site re-encodes in the browser, so no EXIF), next to the original it was cut from (<version>-orig.jpg, at
-- most 1024px, also re-encoded); profiles.avatar_path points at the square, avatar_crop at the original. Signed-in members can
-- read pictures; each person writes and deletes only in their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('avatars', 'avatars', false, 524288, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "avatars: members read" on storage.objects;
create policy "avatars: members read" on storage.objects for select to authenticated using (bucket_id = 'avatars');
drop policy if exists "avatars: own folder" on storage.objects;
create policy "avatars: own folder" on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text)
  with check (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text);

-- ============ v14: comments on League news (v15: replies, likes/dislikes, @tags) ============
-- Members comment on a League news story (stories live in the site's code, so `story` is the story's slug).
-- Signed-in members read; you post as yourself and delete your own; admins delete any. All through the
-- functions below; the tables are readable (for live updates) but never written directly.
-- Replies are one level deep: parent_id is always a top-level comment. A tag is stored in the body as
-- @[Name](<user id>) and the tagged accounts in `mentions`. Deleting a comment that has replies keeps it as
-- "deleted" (body blanked, deleted_at set) so the replies stay; it goes for good with its last reply.
create table if not exists public.news_comments (
  id uuid primary key default gen_random_uuid(),
  story text not null check (char_length(story) between 1 and 120),
  user_id uuid references auth.users on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.news_comments add column if not exists parent_id uuid references public.news_comments on delete cascade;
alter table public.news_comments add column if not exists mentions uuid[] not null default '{}';
alter table public.news_comments add column if not exists deleted_at timestamptz;
alter table public.news_comments add column if not exists seq bigint generated always as identity; -- posting order
-- v20: up to 4 pictures or GIFs: { kind: 'image'|'gif', path, w, h } in the comment-media bucket, or
-- { kind: 'giphy', id, url, w, h, title } from GIPHY. Checked by post_comment.
alter table public.news_comments add column if not exists attachments jsonb not null default '[]'::jsonb;
-- v21: the story's headline when the comment was posted, for the "you were tagged" email.
alter table public.news_comments add column if not exists story_title text check (story_title is null or char_length(story_title) <= 200);
alter table public.email_outbox drop constraint if exists email_outbox_comment_id_fkey;
alter table public.email_outbox add constraint email_outbox_comment_id_fkey foreign key (comment_id) references public.news_comments on delete cascade;
create unique index if not exists email_outbox_mention on public.email_outbox (comment_id, user_id) where comment_id is not null;
alter table public.news_comments alter column user_id drop not null;
alter table public.news_comments drop constraint if exists news_comments_user_id_fkey;
alter table public.news_comments add constraint news_comments_user_id_fkey foreign key (user_id) references auth.users on delete set null;
alter table public.news_comments drop constraint if exists news_comments_body_check;
alter table public.news_comments add constraint news_comments_body_check
  check (char_length(body) <= 3000 and (deleted_at is not null or char_length(body) >= 1 or jsonb_array_length(attachments) > 0));
create index if not exists news_comments_story on public.news_comments (story, created_at);
create index if not exists news_comments_parent on public.news_comments (parent_id);
alter table public.news_comments enable row level security;
drop policy if exists "members read" on public.news_comments;
create policy "members read" on public.news_comments for select to authenticated using (true);
revoke insert, update, delete on public.news_comments from anon, authenticated;

-- One like (1) or dislike (-1) per person per comment.
create table if not exists public.news_comment_votes (
  comment_id uuid not null references public.news_comments on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  value smallint not null check (value in (-1, 1)),
  primary key (comment_id, user_id)
);
alter table public.news_comment_votes add column if not exists created_at timestamptz not null default now(); -- v20
alter table public.news_comment_votes enable row level security;
drop policy if exists "members read" on public.news_comment_votes;
create policy "members read" on public.news_comment_votes for select to authenticated using (true);
revoke insert, update, delete on public.news_comment_votes from anon, authenticated;

-- A comment's text as people read it: each tag @[Name](id) shown as @Name (internal).
create or replace function public.comment_text(p_body text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(coalesce(p_body, ''), '@\[([^\]\n]{1,60})\]\([0-9a-f-]{36}\)', '@\1', 'g');
$$;

-- A story's comments, oldest first (replies point at their top-level comment), with each commenter's name,
-- colour, picture and player, the likes and dislikes (and who gave them), your own vote, and its pictures. A deleted comment comes with no
-- text or author.
drop function if exists public.story_comments(text);
create or replace function public.story_comments(p_story text)
returns table (id uuid, parent_id uuid, body text, created_at timestamptz, user_id uuid, display_name text,
               color text, avatar_path text, player_id text, mine boolean, deleted boolean,
               likes int, dislikes int, my_vote int, attachments jsonb, voters jsonb)
language sql stable security definer set search_path = public as $$
  select c.id, c.parent_id,
         case when c.deleted_at is null then c.body else '' end, c.created_at,
         case when c.deleted_at is null then c.user_id end,
         case when c.deleted_at is null then p.display_name end,
         case when c.deleted_at is null then p.color end,
         case when c.deleted_at is null then p.avatar_path end,
         case when c.deleted_at is null then (select pl.id from players pl where pl.user_id = c.user_id limit 1) end,
         c.deleted_at is null and c.user_id = auth.uid(), c.deleted_at is not null,
         (select count(*)::int from news_comment_votes v where v.comment_id = c.id and v.value = 1),
         (select count(*)::int from news_comment_votes v where v.comment_id = c.id and v.value = -1),
         coalesce((select v.value::int from news_comment_votes v where v.comment_id = c.id and v.user_id = auth.uid()), 0),
         case when c.deleted_at is null then c.attachments else '[]'::jsonb end,
         -- who liked (1) and disliked (-1) it, newest first (v20)
         coalesce((select jsonb_agg(jsonb_build_object('user_id', v.user_id, 'name', coalesce(pv.display_name, 'Racer'), 'value', v.value,
                                                       'player_id', (select pl.id from players pl where pl.user_id = v.user_id limit 1))
                                    order by v.created_at desc)
                   from news_comment_votes v left join profiles pv on pv.id = v.user_id where v.comment_id = c.id), '[]'::jsonb)
  from news_comments c left join profiles p on p.id = c.user_id
  where auth.uid() is not null and c.story = p_story
  order by c.seq;
$$;

-- Post a comment on a story, or a reply (p_parent: the comment replied to; a reply to a reply joins the same
-- thread). Tags must name real accounts; at most 1000 characters as read. p_attachments (v20): up to 4
-- pictures/GIFs, each a file you uploaded to your own folder of comment-media, or a GIF from GIPHY.
-- Everyone tagged gets an email (v21; p_story_title is the story's headline for it), unless they turned
-- them off; at most 30 an hour from one person, so a run of tags can't flood anyone.
drop function if exists public.post_comment(text, text);
drop function if exists public.post_comment(text, text, uuid);
drop function if exists public.post_comment(text, text, uuid, jsonb);
create or replace function public.post_comment(p_story text, p_body text, p_parent uuid default null, p_attachments jsonb default '[]'::jsonb,
                                               p_story_title text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  b text := btrim(coalesce(p_body, ''), E' \t\r\n');
  s text := btrim(coalesce(p_story, ''));
  root uuid; par record; tagged uuid[]; new_id uuid;
  a jsonb := coalesce(p_attachments, '[]'::jsonb);
  clean jsonb := '[]'::jsonb;
  x jsonb; k text; w int; h int;
begin
  if auth.uid() is null then raise exception 'Sign in to comment.'; end if;
  if s = '' or char_length(s) > 120 then raise exception 'That story doesn''t exist.'; end if;
  if jsonb_typeof(a) <> 'array' then raise exception 'Those pictures can''t be posted.'; end if;
  if jsonb_array_length(a) > 4 then raise exception 'A comment can have at most 4 pictures or GIFs.'; end if;
  if b = '' and jsonb_array_length(a) = 0 then raise exception 'Write something first.'; end if;
  if char_length(comment_text(b)) > 1000 or char_length(b) > 3000 then raise exception 'Comments are at most 1000 characters.'; end if;
  for x in select * from jsonb_array_elements(a) loop
    k := x->>'kind';
    if coalesce(x->>'w', '') !~ '^[0-9]{1,5}$' or coalesce(x->>'h', '') !~ '^[0-9]{1,5}$' then raise exception 'Those pictures can''t be posted.'; end if;
    w := (x->>'w')::int; h := (x->>'h')::int;
    if w < 1 or h < 1 then raise exception 'Those pictures can''t be posted.'; end if;
    if k in ('image', 'gif') then
      if coalesce(x->>'path', '') !~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{1,64}\.' || case k when 'image' then 'jpg' else 'gif' end || '$')
         or not exists (select 1 from storage.objects o where o.bucket_id = 'comment-media' and o.name = x->>'path') then
        raise exception 'That picture didn''t upload. Try again.';
      end if;
      clean := clean || jsonb_build_array(jsonb_build_object('kind', k, 'path', x->>'path', 'w', w, 'h', h));
    elsif k = 'giphy' then
      if coalesce(x->>'id', '') !~ '^[A-Za-z0-9]{1,64}$'
         or char_length(coalesce(x->>'url', '')) > 600
         or coalesce(x->>'url', '') !~ '^https://(media[0-9]*|i)\.giphy\.com/[A-Za-z0-9/._~%?&=+-]+$' then
        raise exception 'That GIF can''t be posted.';
      end if;
      clean := clean || jsonb_build_array(jsonb_build_object('kind', k, 'id', x->>'id', 'url', x->>'url', 'w', w, 'h', h,
                                                              'title', left(coalesce(x->>'title', ''), 200)));
    else
      raise exception 'Those pictures can''t be posted.';
    end if;
  end loop;
  if p_parent is not null then
    select story, parent_id into par from news_comments where id = p_parent;
    if not found then raise exception 'That comment has been deleted.'; end if;
    if par.story <> s then raise exception 'That comment is on a different story.'; end if;
    root := coalesce(par.parent_id, p_parent);
  end if;
  select coalesce(array_agg(distinct pr.id), '{}') into tagged
  from regexp_matches(b, '@\[[^\]\n]{1,60}\]\(([0-9a-f-]{36})\)', 'g') m
  join profiles pr on pr.id::text = m[1];
  insert into news_comments (story, user_id, body, parent_id, mentions, attachments, story_title)
  values (s, auth.uid(), b, root, tagged, clean, nullif(left(btrim(coalesce(p_story_title, '')), 200), ''))
  returning id into new_id;
  if cardinality(tagged) > 0 and (select count(*) from email_outbox o join news_comments nc on nc.id = o.comment_id
                                  where o.kind = 'mention' and nc.user_id = auth.uid() and o.created_at > now() - interval '1 hour') < 30 then
    insert into email_outbox (user_id, kind, sequence, comment_id)
    select t, 'mention', 0, new_id from unnest(tagged) t
    join profiles pr on pr.id = t
    where t <> auth.uid() and pr.email_mentions
    on conflict (comment_id, user_id) where comment_id is not null do nothing;
  end if;
  return new_id;
end $$;

-- Delete a comment: your own, or anyone's if you're an admin. One with replies is kept as "deleted".
create or replace function public.delete_comment(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into c from news_comments where id = p_id and deleted_at is null and (user_id = auth.uid() or is_admin());
  if not found then raise exception 'You can only delete your own comments.'; end if;
  if exists (select 1 from news_comments where parent_id = p_id) then
    update news_comments set deleted_at = now(), body = '', mentions = '{}', attachments = '[]' where id = p_id;
    delete from news_comment_votes where comment_id = p_id;
  else
    delete from news_comments where id = p_id;
    -- the last reply under a deleted comment takes it with it
    delete from news_comments r where r.id = c.parent_id and r.deleted_at is not null
      and not exists (select 1 from news_comments x where x.parent_id = r.id);
  end if;
end $$;

-- Like (1), dislike (-1) or take your vote back (0).
create or replace function public.vote_comment(p_id uuid, p_value int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_value not in (-1, 0, 1) then raise exception 'A vote is like, dislike or none.'; end if;
  if not exists (select 1 from news_comments where id = p_id and deleted_at is null) then raise exception 'That comment has been deleted.'; end if;
  if p_value = 0 then
    delete from news_comment_votes where comment_id = p_id and user_id = auth.uid();
  else
    insert into news_comment_votes (comment_id, user_id, value) values (p_id, auth.uid(), p_value)
    on conflict (comment_id, user_id) do update set value = excluded.value;
  end if;
end $$;

-- Your replies and tags from the last 30 days, newest first: comments by others that reply to a comment of
-- yours or tag you. The profile shows the ones you haven't seen.
create or replace function public.my_comment_activity()
returns table (id uuid, story text, body text, created_at timestamptz, display_name text, kind text)
language sql stable security definer set search_path = public as $$
  select c.id, c.story,
         coalesce(nullif(comment_text(c.body), ''), case
           when exists (select 1 from jsonb_array_elements(c.attachments) x where x->>'kind' = 'image') then '(a picture)'
           when jsonb_array_length(c.attachments) > 0 then '(a GIF)' else '' end),
         c.created_at, p.display_name,
         case when auth.uid() = any(c.mentions) then 'tag' else 'reply' end
  from news_comments c join profiles p on p.id = c.user_id
  where auth.uid() is not null and c.user_id <> auth.uid() and c.deleted_at is null
    and c.created_at > now() - interval '30 days'
    and (auth.uid() = any(c.mentions)
         or exists (select 1 from news_comments r where r.id = c.parent_id and r.user_id = auth.uid()))
  order by c.seq desc
  limit 30;
$$;

revoke execute on function public.story_comments, public.post_comment, public.delete_comment, public.vote_comment,
  public.my_comment_activity from public, anon;
grant execute on function public.story_comments, public.post_comment, public.delete_comment, public.vote_comment,
  public.my_comment_activity to authenticated;

-- ============ v20: pictures and GIFs in comments ============
-- Pictures people attach to comments live in the private "comment-media" bucket as <user id>/<name>.jpg (re-
-- encoded in the browser, so no EXIF) or .gif (kept as uploaded, so it still moves). Members read them, like
-- the comments; each person writes and deletes in their own folder, and admins can delete any (with a
-- comment they delete). GIFs from GIPHY aren't stored here: the comment keeps their GIPHY link.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('comment-media', 'comment-media', false, 8388608, array['image/jpeg', 'image/gif'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "comment media: members read" on storage.objects;
create policy "comment media: members read" on storage.objects for select to authenticated using (bucket_id = 'comment-media');
drop policy if exists "comment media: own folder" on storage.objects;
create policy "comment media: own folder" on storage.objects for all to authenticated
  using (bucket_id = 'comment-media' and split_part(name, '/', 1) = auth.uid()::text)
  with check (bucket_id = 'comment-media' and split_part(name, '/', 1) = auth.uid()::text);
drop policy if exists "comment media: admins delete" on storage.objects;
create policy "comment media: admins delete" on storage.objects for delete to authenticated
  using (bucket_id = 'comment-media' and public.is_admin());

-- ============ v17: how many people have read each League news story ============
-- One row per story and reader: a signed-in reader counts once per account, a signed-out one once per
-- browser (a random id the site keeps in localStorage), so reloading doesn't add views. Nobody reads the
-- rows; the site only sees counts, through record_story_view (anyone, signed in or not: the one write a
-- signed-out visitor can make) and story_views.
create table if not exists public.news_story_views (
  story text not null check (story ~ '^[a-z0-9-]{1,120}$'),
  viewer uuid not null,
  viewed_at timestamptz not null default now(),
  primary key (story, viewer)
);
alter table public.news_story_views enable row level security;
revoke all on public.news_story_views from anon, authenticated;

-- Counts you as a reader of the story (once) and returns its number of readers.
create or replace function public.record_story_view(p_story text, p_viewer uuid default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  s text := btrim(coalesce(p_story, ''));
  who uuid := coalesce(auth.uid(), p_viewer);
  n bigint;
begin
  if s !~ '^[a-z0-9-]{1,120}$' then raise exception 'That story doesn''t exist.'; end if;
  if who is not null then
    insert into news_story_views (story, viewer) values (s, who) on conflict do nothing;
  end if;
  select count(*) into n from news_story_views where story = s;
  return n;
end $$;

-- Every story's number of readers.
create or replace function public.story_views() returns table (story text, views bigint)
language sql stable security definer set search_path = public as $$
  select story, count(*) from news_story_views group by story;
$$;

revoke execute on function public.record_story_view, public.story_views from public;
grant execute on function public.record_story_view, public.story_views to anon, authenticated;

-- ============ v18: sending the league newsletter (v19: personal issues) ============
-- An admin sends an issue from the Admin page: the site renders it (src/lib/newsletters.js) and passes the
-- subject, html and text here. With p_test it goes to the admin alone, as often as they like, and the issue
-- can still change; otherwise it's queued once for every confirmed member with the newsletter on, and the
-- issue is locked. Returns how many emails were queued.
create or replace function public.send_newsletter(p_slug text, p_subject text, p_html text, p_text text, p_test boolean default false)
returns int
language plpgsql security definer set search_path = public as $$
declare
  s text := btrim(coalesce(p_slug, ''));
  sent timestamptz;
  n int;
begin
  if not is_admin() then raise exception 'Only admins can send the newsletter.'; end if;
  if s !~ '^[a-z0-9-]{1,120}$' then raise exception 'That newsletter doesn''t exist.'; end if;
  if btrim(coalesce(p_subject, '')) = '' or btrim(coalesce(p_html, '')) = '' then raise exception 'The newsletter is empty.'; end if;
  select sent_at into sent from newsletters where slug = s;
  if sent is not null and not p_test then raise exception 'This newsletter has already been sent.'; end if;
  insert into newsletters (slug, subject, html, text) values (s, btrim(p_subject), p_html, coalesce(p_text, ''))
  on conflict (slug) do update set subject = excluded.subject, html = excluded.html, text = excluded.text, updated_at = now()
    where newsletters.sent_at is null;

  if p_test then
    insert into email_outbox (user_id, kind, sequence, newsletter)
    select auth.uid(), 'newsletter', coalesce(max(o.sequence), 0) + 1, s
    from email_outbox o where o.newsletter = s and o.user_id = auth.uid();
    return 1;
  end if;

  insert into email_outbox (user_id, kind, sequence, newsletter)
  select p.id, 'newsletter', 0, s
  from profiles p join auth.users u on u.id = p.id
  where p.email_newsletter and u.email_confirmed_at is not null and coalesce(u.email, '') <> ''
  on conflict (newsletter, user_id, sequence) where newsletter is not null do nothing;
  get diagnostics n = row_count;
  update newsletters set sent_at = now(), sent_by = auth.uid(), recipients = n where slug = s;
  return n;
end $$;

-- A personal issue (v19): the site builds every racer's own copy and sends them all here as
-- p_copies = [{ user_id, subject, html, text }]. Each is queued for its person if they're a confirmed member
-- with the newsletter on; others are dropped. With p_test, the first copy goes to the admin alone (to see
-- someone's copy before sending). Like send_newsletter, the real send happens once.
create or replace function public.send_personal_newsletter(p_slug text, p_subject text, p_copies jsonb, p_test boolean default false)
returns int
language plpgsql security definer set search_path = public as $$
declare
  s text := btrim(coalesce(p_slug, ''));
  sent timestamptz;
  c jsonb;
  n int;
begin
  if not is_admin() then raise exception 'Only admins can send the newsletter.'; end if;
  if s !~ '^[a-z0-9-]{1,120}$' then raise exception 'That newsletter doesn''t exist.'; end if;
  if jsonb_typeof(p_copies) is distinct from 'array' or jsonb_array_length(p_copies) = 0 then raise exception 'There''s nobody to send it to.'; end if;
  if jsonb_array_length(p_copies) > 500 then raise exception 'Too many copies.'; end if;
  for c in select * from jsonb_array_elements(p_copies) loop
    if btrim(coalesce(c->>'subject', '')) = '' or btrim(coalesce(c->>'html', '')) = '' then raise exception 'A copy of the newsletter is empty.'; end if;
  end loop;
  select sent_at into sent from newsletters where slug = s;
  if sent is not null and not p_test then raise exception 'This newsletter has already been sent.'; end if;
  insert into newsletters (slug, subject, html, text) values (s, coalesce(nullif(btrim(p_subject), ''), 'Newsletter'), '(a personal copy for each member)', '')
  on conflict (slug) do update set subject = excluded.subject, updated_at = now() where newsletters.sent_at is null;

  if p_test then
    c := p_copies->0;
    insert into email_outbox (user_id, kind, sequence, newsletter, subject, html, body_text)
    select auth.uid(), 'newsletter', coalesce(max(o.sequence), 0) + 1, s, c->>'subject', c->>'html', coalesce(c->>'text', '')
    from email_outbox o where o.newsletter = s and o.user_id = auth.uid();
    return 1;
  end if;

  insert into email_outbox (user_id, kind, sequence, newsletter, subject, html, body_text)
  select p.id, 'newsletter', 0, s, x->>'subject', x->>'html', coalesce(x->>'text', '')
  from jsonb_array_elements(p_copies) x
  join profiles p on p.id::text = x->>'user_id'
  join auth.users u on u.id = p.id
  where p.email_newsletter and u.email_confirmed_at is not null and coalesce(u.email, '') <> ''
  on conflict (newsletter, user_id, sequence) where newsletter is not null do nothing;
  get diagnostics n = row_count;
  update newsletters set sent_at = now(), sent_by = auth.uid(), recipients = n where slug = s;
  return n;
end $$;

-- For the Admin page: how many members get the newsletter, and each sent issue's delivery so far.
create or replace function public.newsletter_audience() returns int
language sql stable security definer set search_path = public as $$
  select case when is_admin() then (
    select count(*)::int from profiles p join auth.users u on u.id = p.id
    where p.email_newsletter and u.email_confirmed_at is not null and coalesce(u.email, '') <> ''
  ) end;
$$;

create or replace function public.newsletter_status()
returns table (slug text, sent_at timestamptz, recipients int, delivered int, failed int, waiting int)
language sql stable security definer set search_path = public as $$
  select n.slug, n.sent_at, n.recipients,
    count(o.id) filter (where o.sequence = 0 and o.status in ('sent', 'logged'))::int,
    count(o.id) filter (where o.sequence = 0 and o.status in ('failed', 'skipped'))::int,
    count(o.id) filter (where o.sequence = 0 and o.status in ('pending', 'sending'))::int
  from newsletters n left join email_outbox o on o.newsletter = n.slug
  where is_admin()
  group by n.slug, n.sent_at, n.recipients;
$$;

revoke execute on function public.send_newsletter, public.send_personal_newsletter, public.newsletter_audience, public.newsletter_status from public, anon;
grant execute on function public.send_newsletter, public.send_personal_newsletter, public.newsletter_audience, public.newsletter_status to authenticated;

-- ============ what signed-out visitors can see ============
-- Exactly what the public pages show: no account ids, no emails, no RSVPs, no photos, and never a write.
-- Signed-in members keep full read access to these tables (RLS still applies).
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke select on public.players, public.cups, public.race_results, public.cup_templates, public.events,
  public.event_commitments, public.event_track_votes, public.photos, public.news_comments, public.news_comment_votes from anon;
grant select (id, name, color, aliases, registered_at) on public.players to anon;
grant select (id, cup, date, week, max, results, notes, has_photo, added_at, status, maps, template_id, photo_path, season) on public.cups to anon;
grant select (cup_id, race, player_id, position, points, character, entered_at) on public.race_results to anon;
grant select (id, name, maps, created_at) on public.cup_templates to anon;
grant select (id, starts_at, cups, notes, status, sequence, created_at, updated_at) on public.events to anon;

-- ============ live updates ============
do $$
declare t text;
begin
  foreach t in array array['league', 'players', 'cups', 'submissions', 'profiles', 'claims', 'race_results', 'cup_templates',
                           'events', 'event_commitments', 'event_track_votes', 'news_comments', 'news_comment_votes'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ============ background jobs ============
-- Needs the pg_cron extension (Database › Extensions); skipped until it's on. The sender job also needs
-- pg_net, the send-emails Edge Function deployed, and its secret in Vault (README › Cup night emails).
-- cron.schedule replaces a job with the same name, so re-running this file is safe.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('queue-cup-night-reminders', '*/15 * * * *', 'select public.queue_event_reminders()');
    if exists (select 1 from pg_extension where extname = 'pg_net')
       and exists (select 1 from vault.secrets where name = 'email_worker_secret') then
      perform cron.schedule('send-cup-night-emails', '* * * * *', $job$
        select net.http_post(
          url := 'https://ikbcapdpatjwozjdgcqk.supabase.co/functions/v1/send-emails',
          headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
            'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'email_worker_secret')),
          body := '{}'::jsonb,
          timeout_milliseconds := 30000)
        where exists (select 1 from public.email_outbox
                      where (status = 'pending' and next_attempt_at <= now())
                         or (status = 'sending' and locked_at < now() - interval '10 minutes'))
      $job$);
    end if;
  end if;
end $$;
