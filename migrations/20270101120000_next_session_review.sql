-- Fixes from the review of the "next session" release.

-- "I want it" must not also answer whether the person can play the song.
alter table public.candidate_votes alter column part drop not null, alter column part drop default;

create table private.upload_log (
  user_id text references public.profiles(id) on delete set null,
  size_bytes bigint not null,
  created_at timestamptz not null default now()
);

create or replace function public.reserve_recording(p_band uuid, p_title text, p_type text, p_size bigint)
returns table (id uuid, object_key text)
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user(); v_id uuid := gen_random_uuid(); v_key text;
begin
  if not private.is_member(p_band) then raise exception 'FORBIDDEN'; end if;
  if p_type not in ('audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/x-wav','audio/webm','audio/ogg')
    then raise exception 'INVALID_TYPE'; end if;
  if p_size is null or p_size <= 0 or p_size > 52428800 then raise exception 'FILE_LIMIT'; end if;
  perform 1 from public.bands b where b.id = p_band for update;
  -- An upload that never finished stops counting against the band after an hour.
  delete from public.recordings r where r.band_id = p_band and not r.ready and r.created_at < now() - interval '1 hour';
  -- Deleting a row does not hand these back, so storage cost stays bounded even if objects are left behind.
  perform pg_advisory_xact_lock(hashtext('upload_log'));
  if (select coalesce(sum(l.size_bytes), 0) from private.upload_log l where l.user_id = uid and l.created_at > now() - interval '1 day') + p_size > 524288000
    or (select coalesce(sum(l.size_bytes), 0) from private.upload_log l where l.created_at > now() - interval '30 days') + p_size > 21474836480
    then raise exception 'STORAGE_LIMIT'; end if;
  insert into private.upload_log (user_id, size_bytes) values (uid, p_size);
  if (select coalesce(sum(r.size_bytes), 0) from public.recordings r where r.band_id = p_band) + p_size > 1073741824
    then raise exception 'STORAGE_LIMIT'; end if;
  v_key := p_band::text || '/' || v_id::text;
  insert into public.recordings (id, band_id, title, object_key, content_type, size_bytes, uploaded_by)
  values (v_id, p_band, p_title, v_key, p_type, p_size, uid);
  return query select v_id, v_key;
end $$;

-- Replacing the link kills the one already in the group chat: admins only, like stopping it.
create or replace function public.create_board_link(p_band uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform private.require_user();
  if not private.is_admin(p_band) then raise exception 'FORBIDDEN'; end if;
  insert into public.band_links (band_id, token_hash) values (p_band, private.hash(v_token))
    on conflict (band_id) do update set token_hash = excluded.token_hash, created_at = now();
  return v_token;
end $$;

-- Dates that have passed leave the board.
create or replace function private.board_data(v_band uuid) returns jsonb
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
      from public.poll_slots s join public.polls p on p.id = s.poll_id where p.band_id = v_band and p.status = 'OPEN' and p.event_type = 'REHEARSAL' and s.ends_at > now()), '[]'),
    'songs', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'artist', c.artist,
        'url', c.url, 'chosen', c.chosen,
        'want', (select count(*) from public.candidate_votes v where v.candidate_id = c.id and v.want),
        'ok', (select count(*) from public.candidate_votes v where v.candidate_id = c.id and v.part = 'ok'),
        'practice', (select count(*) from public.candidate_votes v where v.candidate_id = c.id and v.part = 'practice'),
        'no', (select count(*) from public.candidate_votes v where v.candidate_id = c.id and v.part = 'no'))
        order by c.created_at)
      from public.song_candidates c where c.band_id = v_band), '[]'))
$$;

create or replace function public.guest_answer(p_token text, p_secret text, p_name text,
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
      where s.id = k::uuid and p.band_id = v_band and p.status = 'OPEN' and p.event_type = 'REHEARSAL' and s.ends_at > now()
    on conflict (slot_id, guest_id) do update set availability = excluded.availability;
  end loop;
  for k, v in select * from jsonb_each(p_songs) loop
    insert into public.candidate_votes (candidate_id, guest_id, want, part)
    select c.id, v_guest, coalesce((v ->> 'want')::boolean, false), v ->> 'part'
      from public.song_candidates c where c.id = k::uuid and c.band_id = v_band
    on conflict (candidate_id, guest_id) do update set
      want = case when v ? 'want' then excluded.want else public.candidate_votes.want end,
      part = coalesce(excluded.part, public.candidate_votes.part);
  end loop;
end $$;
