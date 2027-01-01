-- A band's plan for one festival day: acts typed in once, and who wants to see each.
create table public.fest_acts (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  event_id uuid not null references public.discovery_events(id) on delete cascade,
  day date not null,
  starts time not null,
  ends time not null,
  artist text not null check (char_length(artist) between 1 and 120),
  stage text not null default '' check (char_length(stage) <= 60),
  created_by text default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends > starts),
  unique (band_id, event_id, day, starts, artist)
);
create table public.fest_wants (
  act_id uuid not null references public.fest_acts(id) on delete cascade,
  user_id text not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (act_id, user_id)
);

-- The day must belong to the festival, and one band's list stays bounded.
create function private.check_fest_act() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.discovery_events e where e.id = new.event_id
      and new.day between e.start_date and coalesce(e.end_date, e.start_date))
    then raise exception 'INVALID_INPUT'; end if;
  if (select count(*) from public.fest_acts where band_id = new.band_id and event_id = new.event_id) >= 200
    then raise exception 'GUEST_LIMIT'; end if;
  return new;
end $$;
create trigger fest_acts_check before insert on public.fest_acts for each row execute function private.check_fest_act();

alter table public.fest_acts enable row level security;
create policy fest_acts_read on public.fest_acts for select to authenticated using (private.is_member(band_id));
create policy fest_acts_add on public.fest_acts for insert to authenticated
  with check (private.is_member(band_id) and created_by = (select auth.uid()));
create policy fest_acts_remove on public.fest_acts for delete to authenticated
  using (private.is_admin(band_id) or (created_by = (select auth.uid()) and private.is_member(band_id)));
grant select, insert, delete on public.fest_acts to authenticated;

-- The subquery is itself filtered by the acts policy, so only band members match.
alter table public.fest_wants enable row level security;
create policy fest_wants_read on public.fest_wants for select to authenticated
  using (exists (select 1 from public.fest_acts a where a.id = act_id));
create policy fest_wants_add on public.fest_wants for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.fest_acts a where a.id = act_id));
create policy fest_wants_remove on public.fest_wants for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, delete on public.fest_wants to authenticated;
