-- "Next session": song candidates and votes, shared studios, recordings, and a
-- band board that guests answer through one link without an account.

create table public.band_studios (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  station text not null default '' check (char_length(station) <= 80),
  url text not null default '' check (url = '' or (url ~ '^https://' and char_length(url) <= 500)),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create table public.board_guests (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  secret_hash text not null,
  created_at timestamptz not null default now(),
  unique (band_id, secret_hash)
);

create table public.guest_votes (
  slot_id uuid not null references public.poll_slots(id) on delete cascade,
  guest_id uuid not null references public.board_guests(id) on delete cascade,
  availability text not null check (availability in ('yes','maybe','no')),
  primary key (slot_id, guest_id)
);

-- Titles and reference links only: no lyrics, scores or audio of other people's songs.
create table public.song_candidates (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  artist text not null default '' check (char_length(artist) <= 120),
  url text not null default '' check (url = '' or (url ~ '^https://' and char_length(url) <= 500)),
  chosen boolean not null default false,
  proposed_by text default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.candidate_votes (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.song_candidates(id) on delete cascade,
  user_id text references public.profiles(id) on delete cascade,
  guest_id uuid references public.board_guests(id) on delete cascade,
  want boolean not null default false,
  part text not null default 'practice' check (part in ('ok','practice','no')),
  check ((user_id is null) <> (guest_id is null)),
  unique (candidate_id, user_id),
  unique (candidate_id, guest_id)
);

-- Only the hash of the link is stored; making a new link ends the old one.
create table public.band_links (
  band_id uuid primary key references public.bands(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);

create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  object_key text not null unique,
  content_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  ready boolean not null default false,
  uploaded_by text default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index recordings_band_idx on public.recordings (band_id, created_at desc);

create table public.recording_comments (
  id uuid primary key default gen_random_uuid(),
  recording_id uuid not null references public.recordings(id) on delete cascade,
  user_id text not null default auth.uid() references public.profiles(id) on delete cascade,
  at_seconds int not null check (at_seconds between 0 and 36000),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create function private.guest_band(p_guest uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select band_id from public.board_guests where id = p_guest
$$;
create function private.candidate_band(p_candidate uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select band_id from public.song_candidates where id = p_candidate
$$;
create function private.recording_band(p_recording uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select band_id from public.recordings where id = p_recording
$$;
grant execute on function private.guest_band(uuid), private.candidate_band(uuid),
  private.recording_band(uuid) to authenticated;

alter table public.band_studios enable row level security;
create policy band_studios_all on public.band_studios for all to authenticated
  using (private.is_member(band_id)) with check (private.is_member(band_id));
grant select, insert, delete on public.band_studios to authenticated;

alter table public.board_guests enable row level security;
create policy guests_read on public.board_guests for select to authenticated using (private.is_member(band_id));
create policy guests_delete on public.board_guests for delete to authenticated using (private.is_admin(band_id));
grant select (id, band_id, name, created_at), delete on public.board_guests to authenticated;

alter table public.guest_votes enable row level security;
create policy guest_votes_read on public.guest_votes for select to authenticated
  using (private.is_member(private.guest_band(guest_id)));
grant select on public.guest_votes to authenticated;

alter table public.song_candidates enable row level security;
create policy candidates_read on public.song_candidates for select to authenticated using (private.is_member(band_id));
create policy candidates_insert on public.song_candidates for insert to authenticated
  with check (private.is_member(band_id) and proposed_by = (select auth.uid()));
create policy candidates_update on public.song_candidates for update to authenticated
  using (private.is_member(band_id)) with check (private.is_member(band_id));
create policy candidates_delete on public.song_candidates for delete to authenticated
  using (private.is_admin(band_id) or (proposed_by = (select auth.uid()) and private.is_member(band_id)));
grant select, insert, delete on public.song_candidates to authenticated;
grant update (chosen) on public.song_candidates to authenticated;

alter table public.candidate_votes enable row level security;
create policy candidate_votes_read on public.candidate_votes for select to authenticated
  using (private.is_member(private.candidate_band(candidate_id)));
create policy candidate_votes_own on public.candidate_votes for all to authenticated
  using (user_id = (select auth.uid()) and private.is_member(private.candidate_band(candidate_id)))
  with check (user_id = (select auth.uid()) and guest_id is null and private.is_member(private.candidate_band(candidate_id)));
grant select, insert, delete on public.candidate_votes to authenticated;
-- An upsert updates every column it sends; the policy still pins user_id to the caller.
grant update (candidate_id, user_id, want, part) on public.candidate_votes to authenticated;

alter table public.band_links enable row level security;

-- Recordings are for members only and are written through reserve_recording().
alter table public.recordings enable row level security;
create policy recordings_read on public.recordings for select to authenticated using (private.is_member(band_id));
create policy recordings_delete on public.recordings for delete to authenticated
  using (private.is_admin(band_id) or (uploaded_by = (select auth.uid()) and private.is_member(band_id)));
create policy recordings_ready on public.recordings for update to authenticated
  using (uploaded_by = (select auth.uid()) and private.is_member(band_id))
  with check (uploaded_by = (select auth.uid()) and private.is_member(band_id));
grant select, delete on public.recordings to authenticated;
grant update (ready) on public.recordings to authenticated;

alter table public.recording_comments enable row level security;
create policy comments_read on public.recording_comments for select to authenticated
  using (private.is_member(private.recording_band(recording_id)));
create policy comments_insert on public.recording_comments for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_member(private.recording_band(recording_id)));
create policy comments_delete on public.recording_comments for delete to authenticated
  using (user_id = (select auth.uid()) and private.is_member(private.recording_band(recording_id)));
grant select, insert, delete on public.recording_comments to authenticated;

-- 50 MB per file and 1 GB per band keep storage cost in cents.
create function public.reserve_recording(p_band uuid, p_title text, p_type text, p_size bigint)
returns table (id uuid, object_key text)
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user(); v_id uuid := gen_random_uuid(); v_key text;
begin
  if not private.is_member(p_band) then raise exception 'FORBIDDEN'; end if;
  if p_type not in ('audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/webm','audio/ogg')
    then raise exception 'INVALID_TYPE'; end if;
  if p_size is null or p_size <= 0 or p_size > 52428800 then raise exception 'FILE_LIMIT'; end if;
  perform 1 from public.bands b where b.id = p_band for update;
  if (select coalesce(sum(r.size_bytes), 0) from public.recordings r where r.band_id = p_band) + p_size > 1073741824
    then raise exception 'STORAGE_LIMIT'; end if;
  v_key := p_band::text || '/' || v_id::text;
  insert into public.recordings (id, band_id, title, object_key, content_type, size_bytes, uploaded_by)
  values (v_id, p_band, p_title, v_key, p_type, p_size, uid);
  return query select v_id, v_key;
end $$;

create function private.hash(p_value text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_value, 'UTF8')), 'hex')
$$;

create function public.create_board_link(p_band uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform private.require_user();
  if not private.is_member(p_band) then raise exception 'FORBIDDEN'; end if;
  insert into public.band_links (band_id, token_hash) values (p_band, private.hash(v_token))
    on conflict (band_id) do update set token_hash = excluded.token_hash, created_at = now();
  return v_token;
end $$;

create function public.revoke_board_link(p_band uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  if not private.is_admin(p_band) then raise exception 'FORBIDDEN'; end if;
  delete from public.band_links where band_id = p_band;
end $$;

create function private.linked_band(p_token text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_band uuid;
begin
  select band_id into v_band from public.band_links where token_hash = private.hash(coalesce(p_token, ''));
  if v_band is null then raise exception 'LINK_INVALID'; end if;
  return v_band;
end $$;

-- What the "next session" screen shows. No user ids, recordings or private plans.
create function private.board_data(v_band uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'band', (select name from public.bands where id = v_band),
    'next', (select jsonb_build_object('id', e.id, 'title', e.title, 'starts_at', e.starts_at, 'ends_at', e.ends_at,
        'venue', e.venue_name, 'venue_url', e.venue_url, 'reservation', e.reservation_status)
      from public.events e where e.band_id = v_band and e.type = 'REHEARSAL' and e.ends_at > now() and e.status = 'CONFIRMED'
      order by e.starts_at limit 1),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'poll_id', p.id, 'poll', p.title, 'starts_at', s.starts_at,
        'ends_at', s.ends_at, 'place', s.place,
        'answers', coalesce((select jsonb_agg(a) from (
          select jsonb_build_object('name', f.display_name, 'a', v.availability, 'guest', false) a
            from public.poll_votes v join public.profiles f on f.id = v.user_id where v.slot_id = s.id
          union all
          select jsonb_build_object('name', g.name, 'a', v.availability, 'guest', true)
            from public.guest_votes v join public.board_guests g on g.id = v.guest_id where v.slot_id = s.id) x), '[]'))
        order by s.starts_at)
      from public.poll_slots s join public.polls p on p.id = s.poll_id where p.band_id = v_band and p.status = 'OPEN' and p.event_type = 'REHEARSAL'), '[]'),
    'songs', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'artist', c.artist,
        'url', c.url, 'chosen', c.chosen,
        'want', (select count(*) from public.candidate_votes v where v.candidate_id = c.id and v.want),
        'ok', (select count(*) from public.candidate_votes v where v.candidate_id = c.id and v.part = 'ok'),
        'practice', (select count(*) from public.candidate_votes v where v.candidate_id = c.id and v.part = 'practice'),
        'no', (select count(*) from public.candidate_votes v where v.candidate_id = c.id and v.part = 'no'))
        order by c.created_at)
      from public.song_candidates c where c.band_id = v_band), '[]'))
$$;

create function public.board(p_token text, p_secret text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_band uuid := private.linked_band(p_token); v_me uuid;
begin
  select id into v_me from public.board_guests where band_id = v_band and secret_hash = private.hash(coalesce(p_secret, ''));
  return private.board_data(v_band) || jsonb_build_object('me', (select jsonb_build_object('name', g.name,
      'dates', coalesce((select jsonb_object_agg(v.slot_id, v.availability) from public.guest_votes v where v.guest_id = g.id), '{}'),
      'songs', coalesce((select jsonb_object_agg(c.candidate_id, jsonb_build_object('want', c.want, 'part', c.part))
        from public.candidate_votes c where c.guest_id = g.id), '{}'))
    from public.board_guests g where g.id = v_me));
end $$;

create function public.member_board(p_band uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user();
begin
  if not private.is_member(p_band) then raise exception 'FORBIDDEN'; end if;
  return private.board_data(p_band) || jsonb_build_object('me', jsonb_build_object(
    'name', (select display_name from public.profiles where id = uid),
    'dates', coalesce((select jsonb_object_agg(v.slot_id, v.availability) from public.poll_votes v where v.user_id = uid), '{}'),
    'songs', coalesce((select jsonb_object_agg(c.candidate_id, jsonb_build_object('want', c.want, 'part', c.part))
      from public.candidate_votes c where c.user_id = uid), '{}')));
end $$;

-- A guest creates or changes their own answers; the secret lives in their browser.
create function public.guest_answer(p_token text, p_secret text, p_name text,
  p_dates jsonb default '{}', p_songs jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare v_band uuid := private.linked_band(p_token); v_guest uuid; k text; v jsonb;
begin
  if char_length(coalesce(p_secret, '')) not between 32 and 100 then raise exception 'INVALID_INPUT'; end if;
  if (select count(*) from jsonb_object_keys(p_dates)) > 60 or (select count(*) from jsonb_object_keys(p_songs)) > 100
    then raise exception 'INVALID_INPUT'; end if;
  perform 1 from public.bands where id = v_band for update;
  select id into v_guest from public.board_guests where band_id = v_band and secret_hash = private.hash(p_secret);
  if v_guest is null then
    if (select count(*) from public.board_guests where band_id = v_band) >= 30 then raise exception 'GUEST_LIMIT'; end if;
    insert into public.board_guests (band_id, name, secret_hash) values (v_band, btrim(p_name), private.hash(p_secret))
    returning id into v_guest;
  else
    update public.board_guests set name = btrim(p_name) where id = v_guest;
  end if;
  for k, v in select * from jsonb_each(p_dates) loop
    insert into public.guest_votes (slot_id, guest_id, availability)
    select s.id, v_guest, v #>> '{}' from public.poll_slots s join public.polls p on p.id = s.poll_id
      where s.id = k::uuid and p.band_id = v_band and p.status = 'OPEN' and p.event_type = 'REHEARSAL'
    on conflict (slot_id, guest_id) do update set availability = excluded.availability;
  end loop;
  for k, v in select * from jsonb_each(p_songs) loop
    insert into public.candidate_votes (candidate_id, guest_id, want, part)
    select c.id, v_guest, coalesce((v ->> 'want')::boolean, false), coalesce(v ->> 'part', 'practice')
      from public.song_candidates c where c.id = k::uuid and c.band_id = v_band
    on conflict (candidate_id, guest_id) do update set want = excluded.want, part = excluded.part;
  end loop;
end $$;

revoke execute on function public.reserve_recording(uuid, text, text, bigint), public.create_board_link(uuid),
  public.revoke_board_link(uuid), public.board(text, text), public.member_board(uuid), public.guest_answer(text, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.reserve_recording(uuid, text, text, bigint), public.create_board_link(uuid),
  public.revoke_board_link(uuid), public.member_board(uuid) to authenticated;
grant execute on function public.board(text, text), public.guest_answer(text, text, text, jsonb, jsonb) to anon, authenticated;
