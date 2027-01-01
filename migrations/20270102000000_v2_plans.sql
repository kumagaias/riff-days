-- v2: an account-free plan has a management link (organizer) and an answer link.
-- The answer token is derived from the management token, so only hashes are stored.
create table public.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  label_ja text not null, label_en text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  sort int not null default 100
);
insert into public.countries values
  ('JP','日本','Japan','JPY',1), ('US','アメリカ','United States','USD',2), ('GB','イギリス','United Kingdom','GBP',3),
  ('DE','ドイツ','Germany','EUR',4), ('CA','カナダ','Canada','CAD',5), ('AU','オーストラリア','Australia','AUD',6);

-- Curated catalogs: facts checked on an official page, written only by migrations.
create table public.catalog_studios (
  id uuid primary key default gen_random_uuid(),
  country text not null references public.countries(code),
  city text not null, station text not null default '', name text not null,
  features text not null default '', capacity int check (capacity between 1 and 200), price_note text not null default '',
  booking_url text not null check (booking_url ~ '^https://'),
  source_url text not null check (source_url ~ '^https://'),
  verified_on date not null
);
create table public.discovery_events (
  id uuid primary key default gen_random_uuid(),
  country text not null references public.countries(code),
  city text not null, venue text not null default '', title text not null,
  kind text not null check (kind in ('festival','live')),
  start_date date, end_date date,
  status text not null default 'scheduled' check (status in ('scheduled','postponed','cancelled','unknown')),
  artists text not null default '', genres text not null default '',
  official_url text not null unique check (official_url ~ '^https://'),
  verified_on date not null,
  check (end_date is null or end_date >= start_date)
);
create index discovery_events_search on public.discovery_events (country, start_date);
alter table public.countries enable row level security;
alter table public.catalog_studios enable row level security;
alter table public.discovery_events enable row level security;
create policy countries_read on public.countries for select to anon, authenticated using (true);
create policy catalog_read on public.catalog_studios for select to anon, authenticated using (true);
create policy events_read on public.discovery_events for select to anon, authenticated using (true);
grant select on public.countries, public.catalog_studios, public.discovery_events to anon, authenticated;

-- Plans (extends the account-free date poll).
alter table public.quick_polls
  add column manage_hash text unique,
  add column chosen_slot uuid,
  add column chosen_candidate uuid,
  add column claimed_band uuid references public.bands(id) on delete set null;
create table public.quick_candidates (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.quick_polls(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 160),
  url text not null default '' check (url = '' or (url ~ '^https://' and char_length(url) <= 500)),
  created_at timestamptz not null default now(),
  unique (poll_id, label)
);
alter table public.quick_candidates enable row level security;
alter table public.quick_people add column picks jsonb not null default '{}';

drop function public.quick_create(text, timestamptz[], int);
drop function public.quick_answer(text, text, text, jsonb);

create function public.plan_create(p_title text, p_starts timestamptz[], p_hours int) returns text
language plpgsql security definer set search_path = '' as $$
declare v_manage text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); v_id uuid;
begin
  if p_starts is null or cardinality(p_starts) not between 1 and 20 or p_hours is null or p_hours not between 1 and 12
    then raise exception 'INVALID_INPUT'; end if;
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

create function private.plan_id(p_manage text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.quick_polls
    where manage_hash = private.hash(coalesce(p_manage, '')) and created_at > now() - interval '90 days' for update;
  if v_id is null then raise exception 'LINK_INVALID'; end if;
  return v_id;
end $$;

create function private.plan_data(v_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', p.title, 'chosen_slot', p.chosen_slot, 'chosen_candidate', p.chosen_candidate,
    'slots', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'poll_id', v_id, 'poll', '', 'place', '',
        'starts_at', s.starts_at, 'ends_at', s.ends_at,
        'answers', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'a', g.answers ->> s.id::text, 'guest', false) order by g.created_at)
          from public.quick_people g where g.poll_id = v_id and g.answers ? s.id::text), '[]'))
        order by s.starts_at)
      from public.quick_slots s where s.poll_id = v_id), '[]'),
    'candidates', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'url', c.url,
        'votes', (select count(*) from public.quick_people g where g.poll_id = v_id and g.picks -> c.id::text = 'true'::jsonb))
        order by c.created_at)
      from public.quick_candidates c where c.poll_id = v_id), '[]'))
  from public.quick_polls p where p.id = v_id
$$;

create or replace function public.quick_get(p_token text, p_secret text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.quick_id(p_token);
begin
  return private.plan_data(v_id) || jsonb_build_object('me', (select jsonb_build_object('name', g.name, 'dates', g.answers, 'picks', g.picks, 'songs', '{}'::jsonb)
    from public.quick_people g where g.poll_id = v_id and g.secret_hash = private.hash(coalesce(p_secret, ''))));
end $$;

create function public.quick_answer(p_token text, p_secret text, p_name text, p_dates jsonb default '{}', p_picks jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.quick_id(p_token); v_dates jsonb; v_picks jsonb;
begin
  if char_length(coalesce(p_secret, '')) not between 32 and 100 then raise exception 'INVALID_INPUT'; end if;
  perform 1 from public.quick_polls where id = v_id for update;
  select coalesce(jsonb_object_agg(s.id, p_dates ->> s.id::text), '{}') into v_dates from public.quick_slots s
    where s.poll_id = v_id and p_dates ->> s.id::text in ('yes','maybe','no');
  select coalesce(jsonb_object_agg(c.id, p_picks -> c.id::text), '{}') into v_picks from public.quick_candidates c
    where c.poll_id = v_id and p_picks -> c.id::text in ('true'::jsonb, 'false'::jsonb);
  if not exists (select 1 from public.quick_people where poll_id = v_id and secret_hash = private.hash(p_secret))
    and (select count(*) from public.quick_people where poll_id = v_id) >= 30 then raise exception 'GUEST_LIMIT'; end if;
  insert into public.quick_people (poll_id, name, secret_hash, answers, picks)
    values (v_id, btrim(p_name), private.hash(p_secret), v_dates, v_picks)
    on conflict (poll_id, secret_hash) do update set name = excluded.name,
      answers = public.quick_people.answers || excluded.answers, picks = public.quick_people.picks || excluded.picks;
end $$;

-- Organizer: everything through the management token.
create function public.plan_get(p_manage text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.plan_id(p_manage);
begin
  return private.plan_data(v_id) || jsonb_build_object('token', private.hash('answer:' || p_manage));
end $$;

-- A catalog row supplies its own name and link; other studios are typed in.
create function public.plan_add(p_manage text, p_ref uuid default null, p_label text default '', p_url text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.plan_id(p_manage); v_label text := btrim(coalesce(p_label, '')); v_url text := coalesce(p_url, '');
begin
  if p_ref is not null then select name, booking_url into strict v_label, v_url from public.catalog_studios where id = p_ref; end if;
  if (select count(*) from public.quick_candidates where poll_id = v_id) >= 10 then raise exception 'GUEST_LIMIT'; end if;
  insert into public.quick_candidates (poll_id, label, url) values (v_id, v_label, v_url) on conflict (poll_id, label) do nothing;
end $$;

create function public.plan_remove(p_manage text, p_candidate uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.plan_id(p_manage);
begin
  delete from public.quick_candidates where id = p_candidate and poll_id = v_id;
  update public.quick_polls set chosen_candidate = null where id = v_id and chosen_candidate = p_candidate;
end $$;

-- One date or studio at a time, so a screen that has not reloaded yet cannot undo the other choice.
create function public.plan_decide(p_manage text, p_item uuid, p_on boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.plan_id(p_manage);
begin
  if exists (select 1 from public.quick_slots where id = p_item and poll_id = v_id) then
    update public.quick_polls set chosen_slot = case when p_on then p_item end where id = v_id;
  elsif exists (select 1 from public.quick_candidates where id = p_item and poll_id = v_id) then
    update public.quick_polls set chosen_candidate = case when p_on then p_item end where id = v_id;
  else raise exception 'INVALID_INPUT';
  end if;
end $$;

-- After signing up, the organizer moves the decided plan into a band, once.
-- The management link stops working; the answer link stays.
create function public.plan_claim(p_manage text, p_band uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_plan public.quick_polls; v_slot public.quick_slots; v_cand public.quick_candidates; v_event uuid;
begin
  perform private.require_user();
  -- The same rule as creating an event: owners and admins.
  if not private.is_admin(p_band) then raise exception 'FORBIDDEN'; end if;
  v_id := private.plan_id(p_manage);
  select * into v_plan from public.quick_polls where id = v_id;
  select * into v_slot from public.quick_slots where id = v_plan.chosen_slot;
  if v_slot.id is null then raise exception 'NOT_DECIDED'; end if;
  select * into v_cand from public.quick_candidates where id = v_plan.chosen_candidate;
  insert into public.events (band_id, type, title, starts_at, ends_at, venue_name, venue_url)
    values (p_band, 'REHEARSAL', v_plan.title, v_slot.starts_at, v_slot.ends_at, left(coalesce(v_cand.label, ''), 120), nullif(v_cand.url, ''))
    returning id into v_event;
  if v_cand.id is not null then
    insert into public.band_studios (band_id, name, url) values (p_band, left(v_cand.label, 80), v_cand.url);
  end if;
  update public.quick_polls set manage_hash = null, claimed_band = p_band where id = v_id;
  return v_event;
end $$;

revoke execute on function public.plan_create(text, timestamptz[], int), public.plan_get(text), public.plan_add(text, uuid, text, text),
  public.plan_remove(text, uuid), public.plan_decide(text, uuid, boolean), public.plan_claim(text, uuid),
  public.quick_answer(text, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.plan_create(text, timestamptz[], int), public.plan_get(text), public.plan_add(text, uuid, text, text),
  public.plan_remove(text, uuid), public.plan_decide(text, uuid, boolean), public.quick_answer(text, text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.plan_claim(text, uuid) to authenticated;
