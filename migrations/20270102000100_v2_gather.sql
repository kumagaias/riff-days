-- v2: interests (private unless shared with a band), gatherings and After Hours.
create table public.interests (
  user_id text not null default auth.uid() references public.profiles(id) on delete cascade,
  event_id uuid not null references public.discovery_events(id) on delete cascade,
  state text not null check (state in ('interested','going')),
  primary key (user_id, event_id)
);
create table public.interest_shares (
  user_id text not null default auth.uid(),
  event_id uuid not null,
  band_id uuid not null references public.bands(id) on delete cascade,
  primary key (user_id, event_id, band_id),
  foreign key (user_id, event_id) references public.interests(user_id, event_id) on delete cascade
);
alter table public.interests enable row level security;
create policy interests_own on public.interests for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, delete on public.interests to authenticated;
grant update (user_id, event_id, state) on public.interests to authenticated;
alter table public.interest_shares enable row level security;
create policy shares_own on public.interest_shares for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.is_member(band_id));
grant select, insert, delete on public.interest_shares to authenticated;

-- Only what members chose to share with this band, and only while they belong to it.
create function public.band_interests(p_band uuid) returns table (event_id uuid, title text, start_date date, name text, state text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  if not private.is_member(p_band) then raise exception 'FORBIDDEN'; end if;
  return query select e.id, e.title, e.start_date, p.display_name, i.state
    from public.interest_shares h
    join public.interests i on i.user_id = h.user_id and i.event_id = h.event_id
    join public.band_members m on m.band_id = h.band_id and m.user_id = h.user_id
    join public.profiles p on p.id = h.user_id
    join public.discovery_events e on e.id = h.event_id
    where h.band_id = p_band order by e.start_date, p.display_name;
end $$;
revoke execute on function public.band_interests(uuid) from public, anon;
grant execute on function public.band_interests(uuid) to authenticated;

create table public.gathers (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  event_id uuid references public.discovery_events(id) on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  meeting_place text not null default '' check (char_length(meeting_place) <= 120),
  starts_at timestamptz, ends_at timestamptz,
  note text not null default '' check (char_length(note) <= 1000),
  created_by text default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((starts_at is null and ends_at is null) or starts_at < ends_at)
);
create table public.gather_members (
  gather_id uuid not null references public.gathers(id) on delete cascade,
  user_id text not null default auth.uid() references public.profiles(id) on delete cascade,
  attendance text not null default 'maybe' check (attendance in ('yes','maybe','no')),
  ticket text not null default 'unknown' check (ticket in ('none','bought','unknown')),
  primary key (gather_id, user_id)
);
-- Lunch and drinks: names and links members add themselves. No shop database.
create table public.spots (
  id uuid primary key default gen_random_uuid(),
  gather_id uuid not null references public.gathers(id) on delete cascade,
  kind text not null check (kind in ('lunch','cafe','meal','pub')),
  label text not null check (char_length(label) between 1 and 120),
  url text not null default '' check (url = '' or (url ~ '^https://' and char_length(url) <= 500)),
  created_by text not null default auth.uid() references public.profiles(id) on delete cascade
);
create table public.spot_votes (
  spot_id uuid not null references public.spots(id) on delete cascade,
  user_id text not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (spot_id, user_id)
);
create function private.gather_band(p_gather uuid) returns uuid
language sql stable security definer set search_path = '' as $$ select band_id from public.gathers where id = p_gather $$;
create function private.spot_band(p_spot uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select g.band_id from public.spots s join public.gathers g on g.id = s.gather_id where s.id = p_spot
$$;
grant execute on function private.gather_band(uuid), private.spot_band(uuid) to authenticated;

alter table public.gathers enable row level security;
create policy gathers_read on public.gathers for select to authenticated using (private.is_member(band_id));
create policy gathers_insert on public.gathers for insert to authenticated
  with check (private.is_member(band_id) and created_by = (select auth.uid()));
create policy gathers_delete on public.gathers for delete to authenticated
  using (private.is_admin(band_id) or (created_by = (select auth.uid()) and private.is_member(band_id)));
grant select, insert, delete on public.gathers to authenticated;

alter table public.gather_members enable row level security;
create policy gm_read on public.gather_members for select to authenticated using (private.is_member(private.gather_band(gather_id)));
create policy gm_own on public.gather_members for all to authenticated
  using (user_id = (select auth.uid()) and private.is_member(private.gather_band(gather_id)))
  with check (user_id = (select auth.uid()) and private.is_member(private.gather_band(gather_id)));
grant select, insert, delete on public.gather_members to authenticated;
grant update (gather_id, user_id, attendance, ticket) on public.gather_members to authenticated;

alter table public.spots enable row level security;
create policy spots_read on public.spots for select to authenticated using (private.is_member(private.gather_band(gather_id)));
create policy spots_insert on public.spots for insert to authenticated
  with check (created_by = (select auth.uid()) and private.is_member(private.gather_band(gather_id)));
create policy spots_delete on public.spots for delete to authenticated
  using (created_by = (select auth.uid()) and private.is_member(private.gather_band(gather_id)));
grant select, insert, delete on public.spots to authenticated;

alter table public.spot_votes enable row level security;
create policy spot_votes_read on public.spot_votes for select to authenticated using (private.is_member(private.spot_band(spot_id)));
create policy spot_votes_own on public.spot_votes for all to authenticated
  using (user_id = (select auth.uid()) and private.is_member(private.spot_band(spot_id)))
  with check (user_id = (select auth.uid()) and private.is_member(private.spot_band(spot_id)));
grant select, insert, delete on public.spot_votes to authenticated;
