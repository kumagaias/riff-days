-- Multi-row operations. Each checks the caller and runs atomically.
create function private.require_user() returns text language plpgsql stable set search_path = '' as $$
declare uid text := auth.uid();
begin
  if uid is null then raise exception 'UNAUTHENTICATED'; end if;
  return uid;
end $$;
grant execute on function private.require_user() to authenticated;

create function public.create_band(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user(); v_id uuid;
begin
  perform 1 from public.profiles where id = uid for update;
  if (select count(*) from public.bands where created_by = uid) >= 10 then raise exception 'BAND_LIMIT'; end if;
  insert into public.bands (name, created_by) values (p_name, uid) returning id into v_id;
  insert into public.band_members (band_id, user_id, role) values (v_id, uid, 'owner');
  return v_id;
end $$;

create function public.create_invite(p_band uuid, p_role text, p_max_uses int default 10) returns text
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user(); v_token text;
begin
  if not private.is_admin(p_band) then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('admin','member','support') then raise exception 'INVALID_ROLE'; end if;
  if p_role = 'admin' and private.my_role(p_band) <> 'owner' then raise exception 'FORBIDDEN'; end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.band_invites (band_id, token_hash, granted_role, expires_at, max_uses, created_by)
  values (p_band, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), p_role, now() + interval '7 days', p_max_uses, uid);
  return v_token;
end $$;

create function public.revoke_invite(p_invite uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  update public.band_invites set revoked_at = now() where id = p_invite and private.is_admin(band_id);
  if not found then raise exception 'FORBIDDEN'; end if;
end $$;

create function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user(); inv public.band_invites;
begin
  select * into inv from public.band_invites
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if inv.id is null or inv.revoked_at is not null or inv.expires_at <= now() or inv.used_count >= inv.max_uses
    then raise exception 'INVITE_INVALID'; end if;
  if exists (select 1 from public.band_members where band_id = inv.band_id and user_id = uid
      and (expires_at is null or expires_at > now())) then return inv.band_id; end if;
  perform 1 from public.bands where id = inv.band_id for update;
  if (select count(*) from public.band_members where band_id = inv.band_id) >= 30 then raise exception 'MEMBER_LIMIT'; end if;
  insert into public.band_members (band_id, user_id, role, expires_at)
  values (inv.band_id, uid, inv.granted_role,
    case when inv.granted_role = 'support' then now() + interval '30 days' end)
  on conflict (band_id, user_id) do update set role = excluded.role, expires_at = excluded.expires_at;
  update public.band_invites set used_count = used_count + 1 where id = inv.id;
  return inv.band_id;
end $$;

create function public.set_member_role(p_band uuid, p_user text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  if private.my_role(p_band) is distinct from 'owner' then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('admin','member','support') then raise exception 'INVALID_ROLE'; end if;
  update public.band_members set role = p_role,
    expires_at = case when p_role = 'support' then now() + interval '30 days' end
  where band_id = p_band and user_id = p_user and role <> 'owner';
  if not found then raise exception 'FORBIDDEN'; end if;
end $$;

-- Ownership moves only after both sides act.
create function public.offer_ownership(p_band uuid, p_user text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  if private.my_role(p_band) is distinct from 'owner' then raise exception 'FORBIDDEN'; end if;
  if not exists (select 1 from public.band_members where band_id = p_band and user_id = p_user and role in ('admin','member'))
    then raise exception 'FORBIDDEN'; end if;
  insert into public.ownership_offers (band_id, to_user_id) values (p_band, p_user)
  on conflict (band_id) do update set to_user_id = excluded.to_user_id, created_at = now();
end $$;

create function public.accept_ownership(p_band uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user();
begin
  delete from public.ownership_offers where band_id = p_band and to_user_id = uid;
  if not found or not private.is_member(p_band) then raise exception 'FORBIDDEN'; end if;
  update public.band_members set role = 'admin' where band_id = p_band and role = 'owner';
  update public.band_members set role = 'owner' where band_id = p_band and user_id = uid;
end $$;

create function private.keep_setlist_titles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.setlist_items i set label = s.title
  from public.songs s, public.events e
  where i.song_id = old.song_id and s.id = old.song_id and e.id = i.event_id and e.band_id = old.band_id and i.label = '';
  return old;
end $$;
create trigger song_share_removed before delete on public.song_shares
  for each row execute function private.keep_setlist_titles();

-- Leave (p_user = self) or remove a member. Keeps a minimal personal history.
create function public.remove_member(p_band uuid, p_user text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user(); target public.band_members;
begin
  select * into target from public.band_members where band_id = p_band and user_id = p_user for update;
  if target.user_id is null then raise exception 'NOT_FOUND'; end if;
  if target.role = 'owner' then raise exception 'LAST_OWNER'; end if;
  if p_user <> uid and not (private.my_role(p_band) = 'owner'
      or (private.my_role(p_band) = 'admin' and target.role in ('member','support')))
    then raise exception 'FORBIDDEN'; end if;
  insert into public.activity_history (user_id, kind, occurred_at, band_label, own_role)
  select p_user, e.type, e.starts_at, b.name, target.instruments
  from public.events e join public.bands b on b.id = e.band_id
  where e.band_id = p_band and e.starts_at < now() and e.status <> 'CANCELLED' and e.starts_at >= target.joined_at;
  delete from public.event_attendees a using public.events e
    where a.event_id = e.id and e.band_id = p_band and a.user_id = p_user;
  delete from public.song_shares h using public.songs s
    where h.song_id = s.id and h.band_id = p_band and s.owner_user_id = p_user;
  delete from public.ownership_offers where band_id = p_band and to_user_id = p_user;
  delete from public.band_members where band_id = p_band and user_id = p_user;
end $$;

create function public.dissolve_band(p_band uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  if private.my_role(p_band) is distinct from 'owner' then raise exception 'FORBIDDEN'; end if;
  delete from public.setlist_items i using public.events e where i.event_id = e.id and e.band_id = p_band;
  delete from public.bands where id = p_band;
end $$;

-- A deleted account leaves only titles in other bands' setlists.
create function private.release_setlist_songs() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.setlist_items i set kind = 'OTHER', label = s.title, song_id = null, song_version_id = null
  from public.songs s where i.song_id = s.id and s.owner_user_id = old.id;
  return old;
end $$;
create trigger profile_removed before delete on public.profiles
  for each row execute function private.release_setlist_songs();

-- Removes app data. Owners must transfer or dissolve their bands first.
create function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user();
begin
  if exists (select 1 from public.band_members where user_id = uid and role = 'owner')
    then raise exception 'LAST_OWNER'; end if;
  delete from public.profiles where id = uid;
end $$;

-- Immutable version with optimistic concurrency; at most 20 per song.
create function public.save_song_version(p_song uuid, p_base int, p_lyrics text, p_notes text, p_summary text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user(); v_last int; v_id uuid;
begin
  if not private.can_edit_song(p_song) then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.songs where id = p_song for update;
  select coalesce(max(version_no), 0) into v_last from public.song_versions where song_id = p_song;
  if v_last <> p_base then raise exception 'VERSION_CONFLICT'; end if;
  if v_last >= 20 then raise exception 'VERSION_LIMIT'; end if;
  insert into public.song_versions (song_id, version_no, lyrics, notes, summary, editor_id)
  values (p_song, v_last + 1, p_lyrics, p_notes, p_summary, uid) returning id into v_id;
  return v_id;
end $$;

-- The new order must name every item of the event exactly once.
create function public.reorder_setlist(p_event uuid, p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  if not private.is_admin(private.event_band(p_event)) then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.events where id = p_event for update;
  if (select count(*) from public.setlist_items where event_id = p_event) <> cardinality(p_ids)
    or (select count(distinct i.id) from public.setlist_items i where i.event_id = p_event and i.id = any(p_ids)) <> cardinality(p_ids)
    then raise exception 'ORDER_CONFLICT'; end if;
  update public.setlist_items set position = array_position(p_ids, id) where event_id = p_event;
end $$;

create function public.confirm_poll(p_poll uuid, p_slot uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_poll public.polls; v_slot public.poll_slots; v_event uuid;
begin
  perform private.require_user();
  select * into v_poll from public.polls where id = p_poll for update;
  if v_poll.id is null or not private.is_admin(v_poll.band_id) then raise exception 'FORBIDDEN'; end if;
  if v_poll.status <> 'OPEN' then raise exception 'ALREADY_CONFIRMED'; end if;
  select * into v_slot from public.poll_slots where id = p_slot and poll_id = p_poll;
  if v_slot.id is null then raise exception 'NOT_FOUND'; end if;
  insert into public.events (band_id, type, title, starts_at, ends_at, venue_name)
  values (v_poll.band_id, v_poll.event_type, v_poll.title, v_slot.starts_at, v_slot.ends_at, v_slot.place)
  returning id into v_event;
  update public.polls set status = 'CONFIRMED', event_id = v_event where id = p_poll;
  return v_event;
end $$;

revoke execute on function public.create_band(text), public.create_invite(uuid, text, int),
  public.revoke_invite(uuid), public.accept_invite(text), public.set_member_role(uuid, text, text),
  public.offer_ownership(uuid, text), public.accept_ownership(uuid), public.remove_member(uuid, text),
  public.dissolve_band(uuid), public.delete_my_data(), public.save_song_version(uuid, int, text, text, text),
  public.reorder_setlist(uuid, uuid[]), public.confirm_poll(uuid, uuid) from public, anon;
grant execute on function public.create_band(text), public.create_invite(uuid, text, int),
  public.revoke_invite(uuid), public.accept_invite(text), public.set_member_role(uuid, text, text),
  public.offer_ownership(uuid, text), public.accept_ownership(uuid), public.remove_member(uuid, text),
  public.dissolve_band(uuid), public.delete_my_data(), public.save_song_version(uuid, int, text, text, text),
  public.reorder_setlist(uuid, uuid[]), public.confirm_poll(uuid, uuid) to authenticated;
