-- Profiles, bands, memberships, invites. User ids are text (auth.uid()).
create schema if not exists private;
grant usage on schema private to authenticated, anon;

create table public.profiles (
  id text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  locale text not null default 'ja' check (locale in ('ja','en')),
  timezone text not null default 'Asia/Tokyo' check (char_length(timezone) <= 64),
  bio text not null default '' check (char_length(bio) <= 500),
  instruments text not null default '' check (char_length(instruments) <= 200),
  genres text not null default '' check (char_length(genres) <= 200),
  availability text not null default '' check (char_length(availability) <= 200),
  created_at timestamptz not null default now()
);

create table public.bands (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  name_origin text not null default '' check (char_length(name_origin) <= 1000),
  formed_on date,
  genres text not null default '' check (char_length(genres) <= 200),
  area text not null default '' check (char_length(area) <= 100),
  concept text not null default '' check (char_length(concept) <= 1000),
  created_by text not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.band_members (
  band_id uuid not null references public.bands(id) on delete cascade,
  user_id text not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner','admin','member','support')),
  instruments text not null default '' check (char_length(instruments) <= 200),
  public_ok boolean not null default false,
  expires_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (band_id, user_id)
);
create index band_members_user_idx on public.band_members (user_id);

create table public.band_invites (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  token_hash text not null unique,
  granted_role text not null check (granted_role in ('admin','member','support')),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  max_uses int not null default 10 check (max_uses between 1 and 30),
  used_count int not null default 0,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table public.ownership_offers (
  band_id uuid primary key references public.bands(id) on delete cascade,
  to_user_id text not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.activity_history (
  id bigint generated always as identity primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  kind text not null,
  occurred_at timestamptz not null,
  band_label text not null,
  own_role text not null default ''
);

-- Membership helpers live in a schema the Data API does not serve.
create function private.my_role(p_band uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.band_members
  where band_id = p_band and user_id = (select auth.uid())
    and (expires_at is null or expires_at > now())
$$;
create function private.is_member(p_band uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role(p_band) in ('owner','admin','member'), false)
$$;
create function private.is_admin(p_band uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role(p_band) in ('owner','admin'), false)
$$;
create function private.shares_band(p_user text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.band_members m
    where m.user_id = p_user and private.my_role(m.band_id) is not null)
$$;
grant execute on function private.my_role(uuid), private.is_member(uuid),
  private.is_admin(uuid), private.shares_band(text) to authenticated;

alter table public.profiles enable row level security;
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_band(id));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select, insert on public.profiles to authenticated;
grant update (display_name, locale, timezone, bio, instruments, genres, availability)
  on public.profiles to authenticated;

alter table public.bands enable row level security;
create policy bands_read on public.bands for select to authenticated
  using (private.my_role(id) is not null);
create policy bands_update on public.bands for update to authenticated
  using (private.is_admin(id)) with check (private.is_admin(id));
grant select on public.bands to authenticated;
grant update (name, name_origin, formed_on, genres, area, concept) on public.bands to authenticated;

-- Membership rows change only through the functions below (no insert/delete grant).
alter table public.band_members enable row level security;
create policy members_read on public.band_members for select to authenticated
  using (user_id = (select auth.uid()) or private.is_member(band_id));
create policy members_update_self on public.band_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select on public.band_members to authenticated;
grant update (instruments, public_ok) on public.band_members to authenticated;

alter table public.band_invites enable row level security;
create policy invites_read on public.band_invites for select to authenticated
  using (private.is_admin(band_id));
grant select (id, band_id, granted_role, expires_at, revoked_at, max_uses, used_count, created_at)
  on public.band_invites to authenticated;

alter table public.ownership_offers enable row level security;
create policy offers_read on public.ownership_offers for select to authenticated
  using (private.is_member(band_id));
grant select on public.ownership_offers to authenticated;

alter table public.activity_history enable row level security;
create policy history_read on public.activity_history for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.activity_history to authenticated;
