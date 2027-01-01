-- v2 follow-up: per-source limits, fuller guest plans, private bookmarks, external takes and notes.

-- Per-source limits. The platform's edge sets the viewer address and overwrites what a caller sends.
-- Only a salted hash is kept, and only for a day.
create table private.salt (value text not null);
insert into private.salt values (gen_random_uuid()::text || gen_random_uuid()::text);
create table private.hits (source text not null, action text not null, at timestamptz not null default now());
create index hits_lookup on private.hits (source, action, at);

create function private.throttle(p_action text, p_max int, p_window interval) returns void
language plpgsql security definer set search_path = '' as $$
declare h jsonb := nullif(current_setting('request.headers', true), '')::jsonb; v_ip text; v_source text;
begin
  v_ip := coalesce(regexp_replace(h ->> 'cloudfront-viewer-address', ':[0-9]+$', ''), h ->> 'x-forwarded-for');
  if v_ip is null then return; end if;
  v_source := private.hash((select value from private.salt) || v_ip);
  delete from private.hits where at < now() - interval '1 day';
  if (select count(*) from private.hits where source = v_source and action = p_action and at > now() - p_window) >= p_max
    then raise exception 'GUEST_LIMIT'; end if;
  insert into private.hits (source, action) values (v_source, p_action);
end $$;

-- Guest plans: answer deadline, deletion, a short comment, and festival options next to studios.
alter table public.quick_polls add column deadline timestamptz;
alter table public.quick_people add column comment text not null default '' check (char_length(comment) <= 140);
alter table public.quick_candidates add column kind text not null default 'studio' check (kind in ('studio','event'));

create or replace function public.plan_create(p_title text, p_starts timestamptz[], p_hours int) returns text
language plpgsql security definer set search_path = '' as $$
declare v_manage text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); v_id uuid;
begin
  if p_starts is null or cardinality(p_starts) not between 1 and 20 or p_hours is null or p_hours not between 1 and 12
    then raise exception 'INVALID_INPUT'; end if;
  perform private.throttle('plan', 10, interval '1 day');
  perform pg_advisory_xact_lock(hashtext('quick_create'));
  delete from public.quick_polls where created_at <= now() - interval '90 days';
  if (select count(*) from public.quick_polls where created_at > now() - interval '1 day') >= 300
    then raise exception 'GUEST_LIMIT'; end if;
  insert into public.quick_polls (token_hash, manage_hash, title)
    values (private.hash(private.hash('answer:' || v_manage)), private.hash(v_manage), btrim(p_title)) returning id into v_id;
  insert into public.quick_slots (poll_id, starts_at, ends_at)
    select v_id, s, s + make_interval(hours => p_hours) from (select distinct unnest(p_starts) s) x where s is not null;
  return v_manage;
end $$;

create or replace function private.plan_data(v_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', p.title, 'chosen_slot', p.chosen_slot, 'chosen_candidate', p.chosen_candidate, 'deadline', p.deadline,
    'comments', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'comment', g.comment) order by g.created_at)
      from public.quick_people g where g.poll_id = v_id and g.comment <> ''), '[]'),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'poll_id', v_id, 'poll', '', 'place', '',
        'starts_at', s.starts_at, 'ends_at', s.ends_at,
        'answers', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'a', g.answers ->> s.id::text, 'guest', false) order by g.created_at)
          from public.quick_people g where g.poll_id = v_id and g.answers ? s.id::text), '[]'))
        order by s.starts_at)
      from public.quick_slots s where s.poll_id = v_id), '[]'),
    'candidates', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'label', c.label, 'url', c.url,
        'votes', (select count(*) from public.quick_people g where g.poll_id = v_id and g.picks -> c.id::text = 'true'::jsonb))
        order by c.created_at)
      from public.quick_candidates c where c.poll_id = v_id), '[]'))
  from public.quick_polls p where p.id = v_id
$$;

create or replace function public.quick_get(p_token text, p_secret text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.quick_id(p_token);
begin
  return private.plan_data(v_id) || jsonb_build_object('me', (select jsonb_build_object('name', g.name, 'comment', g.comment,
      'dates', g.answers, 'picks', g.picks, 'songs', '{}'::jsonb)
    from public.quick_people g where g.poll_id = v_id and g.secret_hash = private.hash(coalesce(p_secret, ''))));
end $$;

drop function public.quick_answer(text, text, text, jsonb, jsonb);
create function public.quick_answer(p_token text, p_secret text, p_name text, p_dates jsonb default '{}', p_picks jsonb default '{}',
  p_comment text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.quick_id(p_token); v_dates jsonb; v_picks jsonb; v_deadline timestamptz;
begin
  if char_length(coalesce(p_secret, '')) not between 32 and 100 then raise exception 'INVALID_INPUT'; end if;
  perform private.throttle('answer', 120, interval '10 minutes');
  select deadline into v_deadline from public.quick_polls where id = v_id for update;
  if v_deadline <= now() then raise exception 'CLOSED'; end if;
  select coalesce(jsonb_object_agg(s.id, p_dates ->> s.id::text), '{}') into v_dates from public.quick_slots s
    where s.poll_id = v_id and p_dates ->> s.id::text in ('yes','maybe','no');
  select coalesce(jsonb_object_agg(c.id, p_picks -> c.id::text), '{}') into v_picks from public.quick_candidates c
    where c.poll_id = v_id and p_picks -> c.id::text in ('true'::jsonb, 'false'::jsonb);
  if not exists (select 1 from public.quick_people where poll_id = v_id and secret_hash = private.hash(p_secret))
    and (select count(*) from public.quick_people where poll_id = v_id) >= 30 then raise exception 'GUEST_LIMIT'; end if;
  insert into public.quick_people (poll_id, name, secret_hash, answers, picks, comment)
    values (v_id, btrim(p_name), private.hash(p_secret), v_dates, v_picks, btrim(coalesce(p_comment, '')))
    on conflict (poll_id, secret_hash) do update set name = excluded.name,
      answers = public.quick_people.answers || excluded.answers, picks = public.quick_people.picks || excluded.picks,
      comment = case when p_comment is null then public.quick_people.comment else excluded.comment end;
end $$;

drop function public.plan_add(text, uuid, text, text);
create function public.plan_add(p_manage text, p_ref uuid default null, p_label text default '', p_url text default '',
  p_kind text default 'studio') returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.plan_id(p_manage); v_label text := btrim(coalesce(p_label, '')); v_url text := coalesce(p_url, '');
begin
  if p_ref is not null and p_kind = 'studio' then select name, booking_url into strict v_label, v_url from public.catalog_studios where id = p_ref;
  elsif p_ref is not null then select title, official_url into strict v_label, v_url from public.discovery_events where id = p_ref;
  end if;
  if (select count(*) from public.quick_candidates where poll_id = v_id) >= 10 then raise exception 'GUEST_LIMIT'; end if;
  insert into public.quick_candidates (poll_id, kind, label, url) values (v_id, p_kind, v_label, v_url) on conflict (poll_id, label) do nothing;
end $$;

create function public.plan_deadline(p_manage text, p_deadline timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.plan_id(p_manage);
begin
  update public.quick_polls set deadline = p_deadline where id = v_id;
end $$;

create function public.plan_delete(p_manage text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.plan_id(p_manage);
begin
  delete from public.quick_polls where id = v_id;
end $$;

-- Only a studio choice names the venue of the saved rehearsal; a festival option does not.
create or replace function public.plan_claim(p_manage text, p_band uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_plan public.quick_polls; v_slot public.quick_slots; v_cand public.quick_candidates; v_event uuid;
begin
  perform private.require_user();
  if not private.is_admin(p_band) then raise exception 'FORBIDDEN'; end if;
  v_id := private.plan_id(p_manage);
  select * into v_plan from public.quick_polls where id = v_id;
  select * into v_slot from public.quick_slots where id = v_plan.chosen_slot;
  if v_slot.id is null then raise exception 'NOT_DECIDED'; end if;
  select * into v_cand from public.quick_candidates where id = v_plan.chosen_candidate and kind = 'studio';
  insert into public.events (band_id, type, title, starts_at, ends_at, venue_name, venue_url)
    values (p_band, 'REHEARSAL', v_plan.title, v_slot.starts_at, v_slot.ends_at, left(coalesce(v_cand.label, ''), 120), nullif(v_cand.url, ''))
    returning id into v_event;
  if v_cand.id is not null then
    insert into public.band_studios (band_id, name, url) values (p_band, left(v_cand.label, 80), v_cand.url);
  end if;
  update public.quick_polls set manage_hash = null, claimed_band = p_band where id = v_id;
  return v_event;
end $$;

revoke execute on function public.quick_answer(text, text, text, jsonb, jsonb, text), public.plan_add(text, uuid, text, text, text),
  public.plan_deadline(text, timestamptz), public.plan_delete(text) from public;
grant execute on function public.quick_answer(text, text, text, jsonb, jsonb, text), public.plan_add(text, uuid, text, text, text),
  public.plan_deadline(text, timestamptz), public.plan_delete(text) to anon, authenticated;

-- "Attending" joins "interested" and "want to go"; an unlisted event can be kept as a private link.
alter table public.interests drop constraint interests_state_check;
alter table public.interests add constraint interests_state_check check (state in ('interested','going','attending'));
create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  url text not null check (url ~ '^https://' and char_length(url) <= 500),
  created_at timestamptz not null default now()
);
alter table public.bookmarks enable row level security;
create policy bookmarks_own on public.bookmarks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, delete on public.bookmarks to authenticated;

alter table public.profiles add column country text not null default '' check (country = '' or country ~ '^[A-Z]{2}$');
grant update (country) on public.profiles to authenticated;

-- Who leads a song candidate and what to practise.
alter table public.song_candidates
  add column assignee_id text references public.profiles(id) on delete set null,
  add column note text not null default '' check (char_length(note) <= 300);
grant update (assignee_id, note) on public.song_candidates to authenticated;

-- Takes kept elsewhere: a link the band may share, with the same timestamp comments.
alter table public.recordings
  add column external_url text check (external_url ~ '^https://' and char_length(external_url) <= 500),
  alter column object_key drop not null,
  alter column content_type drop not null,
  alter column size_bytes drop not null,
  add constraint recordings_source check ((external_url is null) = (object_key is not null));
create function public.add_recording_link(p_band uuid, p_title text, p_url text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_user();
  if not private.is_member(p_band) then raise exception 'FORBIDDEN'; end if;
  if (select count(*) from public.recordings where band_id = p_band and external_url is not null) >= 100
    then raise exception 'GUEST_LIMIT'; end if;
  insert into public.recordings (band_id, title, external_url, ready) values (p_band, btrim(p_title), p_url, true) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.add_recording_link(uuid, text, text) from public, anon;
grant execute on function public.add_recording_link(uuid, text, text) to authenticated;

-- A short note on an after-hours option: meeting time, budget.
alter table public.spots add column note text not null default '' check (char_length(note) <= 200);

-- Facts read on the linked pages on 2027-01-01.
insert into public.discovery_events (country, city, venue, title, kind, start_date, end_date, official_url, verified_on)
select v.country, v.city, v.venue, v.title, 'festival', v.s::date, v.e::date, v.url, date '2027-01-01' from (values
  ('JP','宮城県柴田郡川崎町','国営みちのく杜の湖畔公園 エコキャンプみちのく','ARABAKI ROCK FEST.27','2027-04-24','2027-04-25','https://www.arabaki.com/about/'),
  ('JP','','京都府立山城総合運動公園','京都大作戦2027（7/3-4・10-11）','2027-07-03','2027-07-11','https://www.kyoto-daisakusen.kyoto/'),
  ('AU','','Meredith Supernatural Amphitheatre','Golden Plains Nineteen','2027-03-06','2027-03-08','https://goldenplains.com.au/'),
  ('AU','Adelaide','Botanic Park/Tainmuntilla','WOMADelaide 2027','2027-03-05','2027-03-08','https://www.womadelaide.com.au/'),
  ('CA','Calgary','Prince’s Island Park','Calgary Folk Music Festival','2027-07-22','2027-07-25','https://calgaryfolkfest.com/'),
  ('CA','Quebec City','','Festival d''été de Québec','2027-07-08','2027-07-18','https://www.feq.ca/'),
  ('CA','','Birds Hill Provincial Park','Winnipeg Folk Festival','2027-07-08','2027-07-11','https://www.winnipegfolkfestival.ca/2027-tickets-on-sale/'),
  ('CA','Montréal','','Festival International de Jazz de Montréal','2027-06-25','2027-07-04','https://www.montrealjazzfest.com/')
) as v(country, city, venue, title, s, e, url);
