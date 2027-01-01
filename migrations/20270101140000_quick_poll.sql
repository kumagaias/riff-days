-- A date poll anyone can make and answer without an account. Reached only
-- through these functions; the tables have no API grants.
create table public.quick_polls (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  title text not null check (char_length(title) between 1 and 80),
  created_at timestamptz not null default now()
);
create table public.quick_slots (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.quick_polls(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at and ends_at <= starts_at + interval '12 hours')
);
create table public.quick_people (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.quick_polls(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  secret_hash text not null,
  answers jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (poll_id, secret_hash)
);
alter table public.quick_polls enable row level security;
alter table public.quick_slots enable row level security;
alter table public.quick_people enable row level security;

create function private.quick_id(p_token text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.quick_polls
    where token_hash = private.hash(coalesce(p_token, '')) and created_at > now() - interval '90 days';
  if v_id is null then raise exception 'LINK_INVALID'; end if;
  return v_id;
end $$;

-- Anyone may call this, so the number of polls per day is capped and old ones are removed.
create function public.quick_create(p_title text, p_starts timestamptz[], p_hours int) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); v_id uuid;
begin
  if p_starts is null or cardinality(p_starts) not between 1 and 20 or p_hours is null or p_hours not between 1 and 12
    then raise exception 'INVALID_INPUT'; end if;
  perform pg_advisory_xact_lock(hashtext('quick_create'));
  delete from public.quick_polls where created_at <= now() - interval '90 days';
  if (select count(*) from public.quick_polls where created_at > now() - interval '1 day') >= 300
    then raise exception 'GUEST_LIMIT'; end if;
  insert into public.quick_polls (token_hash, title) values (private.hash(v_token), btrim(p_title)) returning id into v_id;
  insert into public.quick_slots (poll_id, starts_at, ends_at)
    select v_id, s, s + make_interval(hours => p_hours) from (select distinct unnest(p_starts) s) x where s is not null;
  return v_token;
end $$;

create function public.quick_get(p_token text, p_secret text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.quick_id(p_token);
begin
  return jsonb_build_object(
    'title', (select title from public.quick_polls where id = v_id),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'poll_id', v_id, 'poll', '', 'place', '',
        'starts_at', s.starts_at, 'ends_at', s.ends_at,
        'answers', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'a', g.answers ->> s.id::text, 'guest', false) order by g.created_at)
          from public.quick_people g where g.poll_id = v_id and g.answers ? s.id::text), '[]'))
        order by s.starts_at)
      from public.quick_slots s where s.poll_id = v_id), '[]'),
    'me', (select jsonb_build_object('name', g.name, 'dates', g.answers, 'songs', '{}'::jsonb)
      from public.quick_people g where g.poll_id = v_id and g.secret_hash = private.hash(coalesce(p_secret, ''))));
end $$;

create function public.quick_answer(p_token text, p_secret text, p_name text, p_dates jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.quick_id(p_token); v_clean jsonb;
begin
  if char_length(coalesce(p_secret, '')) not between 32 and 100 then raise exception 'INVALID_INPUT'; end if;
  perform 1 from public.quick_polls where id = v_id for update;
  -- Keep only this poll's dates and the three marks.
  select coalesce(jsonb_object_agg(s.id, p_dates ->> s.id::text), '{}') into v_clean from public.quick_slots s
    where s.poll_id = v_id and p_dates ->> s.id::text in ('yes','maybe','no');
  if not exists (select 1 from public.quick_people where poll_id = v_id and secret_hash = private.hash(p_secret))
    and (select count(*) from public.quick_people where poll_id = v_id) >= 30 then raise exception 'GUEST_LIMIT'; end if;
  insert into public.quick_people (poll_id, name, secret_hash, answers) values (v_id, btrim(p_name), private.hash(p_secret), v_clean)
    on conflict (poll_id, secret_hash) do update set name = excluded.name, answers = public.quick_people.answers || excluded.answers;
end $$;

revoke execute on function public.quick_create(text, timestamptz[], int), public.quick_get(text, text),
  public.quick_answer(text, text, text, jsonb) from public;
grant execute on function public.quick_create(text, timestamptz[], int), public.quick_get(text, text),
  public.quick_answer(text, text, text, jsonb) to anon, authenticated;
