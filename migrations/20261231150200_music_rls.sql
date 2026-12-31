-- Access rules for music and scheduling tables.
-- Support members see only events they attend and the songs in those setlists.
create function private.can_see_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events e where e.id = p_event and (
    private.is_member(e.band_id)
    or (private.my_role(e.band_id) = 'support' and exists (
      select 1 from public.event_attendees a
      where a.event_id = e.id and a.user_id = (select auth.uid())))))
$$;
create function private.event_band(p_event uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select band_id from public.events where id = p_event
$$;
-- A song belongs to a band when the band owns it or it is shared with the band.
create function private.band_has_song(p_band uuid, p_song uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.songs where id = p_song and owner_band_id = p_band)
      or exists (select 1 from public.song_shares where song_id = p_song and band_id = p_band)
$$;
create function private.can_see_song(p_song uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.songs s where s.id = p_song and (
    s.owner_user_id = (select auth.uid())
    or private.is_member(s.owner_band_id)
    or exists (select 1 from public.song_shares h where h.song_id = s.id and private.is_member(h.band_id))
    or exists (select 1 from public.setlist_items i
      join public.events e on e.id = i.event_id
      join public.event_attendees a on a.event_id = e.id and a.user_id = (select auth.uid())
      where i.song_id = s.id and private.my_role(e.band_id) = 'support'
        and private.band_has_song(e.band_id, s.id))))
$$;
create function private.can_edit_song(p_song uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.songs s where s.id = p_song and (
    s.owner_user_id = (select auth.uid())
    or private.is_member(s.owner_band_id)
    or exists (select 1 from public.song_shares h
      where h.song_id = s.id and h.can_edit and private.is_member(h.band_id))))
$$;
create function private.owns_song(p_song uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.songs where id = p_song and owner_user_id = (select auth.uid()))
$$;
create function private.poll_band(p_poll uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select band_id from public.polls where id = p_poll
$$;
create function private.slot_open_to_me(p_slot uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.poll_slots s join public.polls p on p.id = s.poll_id
    where s.id = p_slot and p.status = 'OPEN' and private.is_member(p.band_id))
$$;
grant execute on function private.can_see_event(uuid), private.event_band(uuid),
  private.band_has_song(uuid, uuid), private.can_see_song(uuid), private.can_edit_song(uuid),
  private.owns_song(uuid), private.poll_band(uuid), private.slot_open_to_me(uuid) to authenticated;

alter table public.songs enable row level security;
-- The first two arms let an insert ... returning see its own new row.
create policy songs_read on public.songs for select to authenticated
  using (owner_user_id = (select auth.uid()) or private.is_member(owner_band_id) or private.can_see_song(id));
create policy songs_insert on public.songs for insert to authenticated
  with check (owner_user_id = (select auth.uid()) or private.is_member(owner_band_id));
create policy songs_update on public.songs for update to authenticated
  using (private.can_edit_song(id)) with check (private.can_edit_song(id));
create policy songs_delete on public.songs for delete to authenticated
  using (owner_user_id = (select auth.uid()) or private.is_admin(owner_band_id));
grant select, insert, delete on public.songs to authenticated;
grant update (title, status, credits, story, song_key, bpm, time_signature, genre, estimated_seconds)
  on public.songs to authenticated;

alter table public.song_shares enable row level security;
create policy shares_read on public.song_shares for select to authenticated
  using (private.owns_song(song_id) or private.is_member(band_id));
create policy shares_write on public.song_shares for all to authenticated
  using (private.owns_song(song_id))
  with check (private.owns_song(song_id) and private.is_member(band_id));
grant select, insert, update, delete on public.song_shares to authenticated;

-- Versions are immutable and written only by save_song_version().
alter table public.song_versions enable row level security;
create policy versions_read on public.song_versions for select to authenticated
  using (private.can_see_song(song_id));
grant select on public.song_versions to authenticated;

alter table public.song_links enable row level security;
create policy links_read on public.song_links for select to authenticated using (private.can_see_song(song_id));
create policy links_insert on public.song_links for insert to authenticated with check (private.can_edit_song(song_id));
create policy links_delete on public.song_links for delete to authenticated using (private.can_edit_song(song_id));
grant select, insert, delete on public.song_links to authenticated;

alter table public.studios enable row level security;
create policy studios_read on public.studios for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid())
    or exists (select 1 from public.events e where e.studio_id = studios.id));
create policy studios_insert on public.studios for insert to authenticated
  with check (owner_id = (select auth.uid()) and data_kind = 'user');
create policy studios_update on public.studios for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and data_kind = 'user');
create policy studios_delete on public.studios for delete to authenticated using (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.studios to authenticated;

alter table public.events enable row level security;
create policy events_read on public.events for select to authenticated
  using (private.is_member(band_id) or private.can_see_event(id));
create policy events_insert on public.events for insert to authenticated with check (private.is_admin(band_id));
create policy events_update on public.events for update to authenticated
  using (private.is_admin(band_id)) with check (private.is_admin(band_id));
create policy events_delete on public.events for delete to authenticated using (private.is_admin(band_id));
grant select, insert, delete on public.events to authenticated;
grant update (title, starts_at, ends_at, time_zone, status, venue_name, venue_url, studio_id, room,
  reservation_status, reservation_ref, total_cost, slot_seconds, count_changeover, run_sheet, review, notes)
  on public.events to authenticated;

alter table public.event_attendees enable row level security;
create policy attendees_read on public.event_attendees for select to authenticated using (private.can_see_event(event_id));
create policy attendees_insert on public.event_attendees for insert to authenticated
  with check (private.is_admin(private.event_band(event_id)));
create policy attendees_delete on public.event_attendees for delete to authenticated
  using (private.is_admin(private.event_band(event_id)));
grant select, insert, delete on public.event_attendees to authenticated;

alter table public.personal_events enable row level security;
create policy personal_own on public.personal_events for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.personal_events to authenticated;

alter table public.polls enable row level security;
create policy polls_read on public.polls for select to authenticated using (private.is_member(band_id));
create policy polls_insert on public.polls for insert to authenticated
  with check (private.is_member(band_id) and created_by = (select auth.uid()) and status = 'OPEN' and event_id is null);
create policy polls_delete on public.polls for delete to authenticated using (private.is_admin(band_id));
grant select, insert, delete on public.polls to authenticated;

alter table public.poll_slots enable row level security;
create policy slots_read on public.poll_slots for select to authenticated using (private.is_member(private.poll_band(poll_id)));
create policy slots_insert on public.poll_slots for insert to authenticated
  with check (private.is_member(private.poll_band(poll_id)));
grant select, insert on public.poll_slots to authenticated;

alter table public.poll_votes enable row level security;
create policy votes_read on public.poll_votes for select to authenticated
  using (user_id = (select auth.uid()) or exists (select 1 from public.poll_slots s where s.id = slot_id));
create policy votes_insert on public.poll_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and private.slot_open_to_me(slot_id));
create policy votes_update on public.poll_votes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.slot_open_to_me(slot_id));
grant select, insert, update on public.poll_votes to authenticated;

alter table public.setlist_items enable row level security;
create policy setlist_read on public.setlist_items for select to authenticated using (private.can_see_event(event_id));
create policy setlist_insert on public.setlist_items for insert to authenticated
  with check (private.is_admin(private.event_band(event_id))
    and (song_id is null or private.band_has_song(private.event_band(event_id), song_id)));
create policy setlist_update on public.setlist_items for update to authenticated
  using (private.is_admin(private.event_band(event_id)))
  with check (private.is_admin(private.event_band(event_id))
    and (song_id is null or private.band_has_song(private.event_band(event_id), song_id)));
create policy setlist_delete on public.setlist_items for delete to authenticated
  using (private.is_admin(private.event_band(event_id)));
grant select, insert, update, delete on public.setlist_items to authenticated;

alter table public.tasks enable row level security;
create policy tasks_member on public.tasks for all to authenticated
  using (private.is_member(band_id))
  with check (private.is_member(band_id) and (song_id is null or private.band_has_song(band_id, song_id)));
grant select, insert, update, delete on public.tasks to authenticated;

alter table public.song_readiness enable row level security;
create policy readiness_read on public.song_readiness for select to authenticated using (private.is_member(band_id));
create policy readiness_insert on public.song_readiness for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_member(band_id) and private.band_has_song(band_id, song_id));
create policy readiness_update on public.song_readiness for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.is_member(band_id));
grant select, insert, update on public.song_readiness to authenticated;
