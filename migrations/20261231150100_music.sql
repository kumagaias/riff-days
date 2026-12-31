-- Original songs, immutable versions, sharing, events, polls, setlists, tasks.
create table public.songs (
  id uuid primary key default gen_random_uuid(),
  owner_user_id text references public.profiles(id) on delete cascade,
  owner_band_id uuid references public.bands(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  status text not null default 'IDEA' check (status in ('IDEA','WRITING','REHEARSING','READY','ARCHIVED')),
  credits text not null default '' check (char_length(credits) <= 300),
  story text not null default '' check (char_length(story) <= 2000),
  song_key text not null default '' check (char_length(song_key) <= 20),
  bpm int check (bpm between 30 and 300),
  time_signature text not null default '4/4' check (char_length(time_signature) <= 10),
  genre text not null default '' check (char_length(genre) <= 60),
  estimated_seconds int not null default 240 check (estimated_seconds between 0 and 7200),
  rights_attested_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check ((owner_user_id is null) <> (owner_band_id is null))
);
create index songs_band_idx on public.songs (owner_band_id);
create index songs_user_idx on public.songs (owner_user_id);

create table public.song_shares (
  song_id uuid not null references public.songs(id) on delete cascade,
  band_id uuid not null references public.bands(id) on delete cascade,
  can_edit boolean not null default false,
  primary key (song_id, band_id)
);

create table public.song_versions (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references public.songs(id) on delete cascade,
  version_no int not null,
  lyrics text not null default '' check (octet_length(lyrics) <= 65536),
  notes text not null default '' check (octet_length(notes) <= 65536),
  summary text not null default '' check (char_length(summary) <= 200),
  editor_id text not null,
  created_at timestamptz not null default now(),
  unique (song_id, version_no),
  unique (id, song_id)
);

create table public.song_links (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references public.songs(id) on delete cascade,
  label text not null default '' check (char_length(label) <= 80),
  url text not null check (url ~ '^https://' and char_length(url) <= 2048)
);

create table public.studios (
  id uuid primary key default gen_random_uuid(),
  owner_id text default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  area text not null default '' check (char_length(area) <= 80),
  station text not null default '' check (char_length(station) <= 80),
  website_url text check (website_url ~ '^https://' and char_length(website_url) <= 2048),
  booking_url text check (booking_url ~ '^https://' and char_length(booking_url) <= 2048),
  source_url text check (source_url ~ '^https://' and char_length(source_url) <= 2048),
  verified_on date,
  data_kind text not null default 'user' check (data_kind in ('user','verified','demo')),
  price_per_hour int check (price_per_hour >= 0),
  capacity int check (capacity between 1 and 100),
  equipment text not null default '' check (char_length(equipment) <= 500),
  solo_practice boolean not null default false
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  type text not null check (type in ('REHEARSAL','LIVE','OTHER')),
  title text not null check (char_length(title) between 1 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  time_zone text not null default 'Asia/Tokyo',
  status text not null default 'CONFIRMED' check (status in ('DRAFT','CONFIRMED','COMPLETED','CANCELLED')),
  venue_name text not null default '' check (char_length(venue_name) <= 120),
  venue_url text check (venue_url ~ '^https://' and char_length(venue_url) <= 2048),
  studio_id uuid references public.studios(id) on delete set null,
  room text not null default '' check (char_length(room) <= 60),
  reservation_status text not null default 'NONE' check (reservation_status in ('NONE','REQUESTED','BOOKED','CANCELLED')),
  reservation_ref text not null default '' check (char_length(reservation_ref) <= 80),
  total_cost int check (total_cost >= 0),
  slot_seconds int not null default 1800 check (slot_seconds between 0 and 86400),
  count_changeover boolean not null default true,
  run_sheet text not null default '' check (char_length(run_sheet) <= 4000),
  review text not null default '' check (char_length(review) <= 4000),
  notes text not null default '' check (char_length(notes) <= 4000),
  created_at timestamptz not null default now(),
  check (starts_at < ends_at),
  unique (id, band_id)
);
create index events_band_idx on public.events (band_id, starts_at);

create table public.event_attendees (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id text not null references public.profiles(id) on delete cascade,
  primary key (event_id, user_id)
);

create table public.personal_events (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.uid() references public.profiles(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (starts_at < ends_at)
);
create index personal_events_user_idx on public.personal_events (user_id, starts_at);

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  event_type text not null default 'REHEARSAL' check (event_type in ('REHEARSAL','LIVE','OTHER')),
  status text not null default 'OPEN' check (status in ('OPEN','CONFIRMED','CANCELLED')),
  event_id uuid references public.events(id) on delete set null,
  created_by text not null default auth.uid(),
  created_at timestamptz not null default now()
);
create table public.poll_slots (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  place text not null default '' check (char_length(place) <= 120),
  check (starts_at < ends_at)
);
create table public.poll_votes (
  slot_id uuid not null references public.poll_slots(id) on delete cascade,
  user_id text not null default auth.uid() references public.profiles(id) on delete cascade,
  availability text not null check (availability in ('yes','maybe','no')),
  comment text not null default '' check (char_length(comment) <= 200),
  primary key (slot_id, user_id)
);

create table public.setlist_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  position int not null,
  kind text not null check (kind in ('SONG','MC','SE','CHANGEOVER','BREAK','OTHER')),
  song_id uuid references public.songs(id) on delete restrict,
  song_version_id uuid,
  duration_seconds int not null default 0 check (duration_seconds between 0 and 7200),
  label text not null default '' check (char_length(label) <= 120),
  script text not null default '' check (char_length(script) <= 4000),
  speaker_id text references public.profiles(id) on delete set null,
  unique (event_id, position) deferrable initially deferred,
  foreign key (song_version_id, song_id) references public.song_versions(id, song_id),
  check ((kind = 'SONG') = (song_id is not null))
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  event_id uuid,
  song_id uuid references public.songs(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  assignee_id text references public.profiles(id) on delete set null,
  due_on date,
  done boolean not null default false,
  foreign key (event_id, band_id) references public.events(id, band_id) on delete cascade
);
create index tasks_band_idx on public.tasks (band_id);

create table public.song_readiness (
  band_id uuid not null references public.bands(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  user_id text not null default auth.uid() references public.profiles(id) on delete cascade,
  level int not null check (level between 1 and 5),
  primary key (band_id, song_id, user_id)
);
