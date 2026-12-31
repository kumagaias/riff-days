-- Public band sites (allowlisted snapshot only), AI drafts and quotas, demo studios.
create table public.band_sites (
  band_id uuid primary key references public.bands(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'
    and slug not in ('admin','api','app','auth','demo','join','www','riffdays')),
  intro_ja text not null default '' check (char_length(intro_ja) <= 2000),
  intro_en text not null default '' check (char_length(intro_en) <= 2000),
  youtube_url text check (youtube_url ~ '^https://(www\.youtube\.com|youtu\.be)/'),
  sns_url text check (sns_url ~ '^https://' and char_length(sns_url) <= 2048),
  show_area boolean not null default false,
  show_lives boolean not null default true
);
-- anon reads this table only; its payload is built by publish_band().
create table public.public_sites (
  slug text primary key,
  band_id uuid not null unique references public.bands(id) on delete cascade,
  payload jsonb not null,
  published boolean not null default true,
  published_at timestamptz not null default now()
);

alter table public.band_sites enable row level security;
create policy sites_read on public.band_sites for select to authenticated using (private.is_member(band_id));
create policy sites_insert on public.band_sites for insert to authenticated with check (private.is_admin(band_id));
create policy sites_update on public.band_sites for update to authenticated
  using (private.is_admin(band_id)) with check (private.is_admin(band_id));
grant select, insert, update on public.band_sites to authenticated;

alter table public.public_sites enable row level security;
create policy public_read on public.public_sites for select to anon, authenticated using (published);
grant select (slug, payload, published, published_at) on public.public_sites to anon, authenticated;
grant select (band_id) on public.public_sites to authenticated;

create function private.site_payload(p_band uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', b.name, 'genres', b.genres,
    'area', case when s.show_area then b.area else '' end,
    'intro_ja', s.intro_ja, 'intro_en', s.intro_en,
    'youtube_url', s.youtube_url, 'sns_url', s.sns_url,
    'members', coalesce((select jsonb_agg(jsonb_build_object('name', p.display_name, 'part', m.instruments) order by m.joined_at)
      from public.band_members m join public.profiles p on p.id = m.user_id
      where m.band_id = b.id and m.public_ok and m.role <> 'support'), '[]'::jsonb),
    'lives', case when s.show_lives then coalesce((select jsonb_agg(jsonb_build_object(
        'title', e.title, 'starts_at', e.starts_at, 'venue', e.venue_name, 'venue_url', e.venue_url) order by e.starts_at)
      from public.events e where e.band_id = b.id and e.type = 'LIVE' and e.status = 'CONFIRMED' and e.ends_at > now()), '[]'::jsonb)
      else '[]'::jsonb end)
  from public.bands b join public.band_sites s on s.band_id = b.id where b.id = p_band
$$;

create function public.preview_site(p_band uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  if not private.is_admin(p_band) then raise exception 'FORBIDDEN'; end if;
  return private.site_payload(p_band);
end $$;

create function public.publish_band(p_band uuid, p_published boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_slug text;
begin
  perform private.require_user();
  if not private.is_admin(p_band) then raise exception 'FORBIDDEN'; end if;
  if not p_published then
    update public.public_sites set published = false where band_id = p_band;
    return;
  end if;
  select slug into v_slug from public.band_sites where band_id = p_band;
  if v_slug is null then raise exception 'NOT_FOUND'; end if;
  delete from public.public_sites where band_id = p_band;
  insert into public.public_sites (slug, band_id, payload) values (v_slug, p_band, private.site_payload(p_band));
end $$;

create table public.ai_drafts (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  actor_id text not null,
  feature text not null check (feature in ('mc','story')),
  input_hash text not null,
  result text check (char_length(result) <= 8000),
  created_at timestamptz not null default now(),
  unique (band_id, feature, input_hash)
);
create index ai_drafts_actor_idx on public.ai_drafts (actor_id, created_at);
create table public.ai_limits (
  id boolean primary key default true check (id),
  user_daily int not null default 5,
  total_daily int not null default 30,
  total_monthly int not null default 300
);
insert into public.ai_limits default values;
create table public.ai_calls (
  id bigint generated always as identity primary key,
  actor_id text not null,
  created_at timestamptz not null default now()
);
alter table public.ai_drafts enable row level security;
create policy drafts_read on public.ai_drafts for select to authenticated using (private.is_member(band_id));
grant select on public.ai_drafts to authenticated;
alter table public.ai_limits enable row level security;
alter table public.ai_calls enable row level security;

-- Returns the cached draft, or reserves one model call before it is made.
create function public.ai_reserve(p_band uuid, p_feature text, p_hash text)
returns table (draft_id uuid, cached text)
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user(); lim public.ai_limits; v_id uuid; v_result text;
begin
  if not private.is_member(p_band) then raise exception 'FORBIDDEN'; end if;
  select * into lim from public.ai_limits for update;
  select d.id, d.result into v_id, v_result from public.ai_drafts d
    where d.band_id = p_band and d.feature = p_feature and d.input_hash = p_hash;
  if v_result is not null then return query select v_id, v_result; return; end if;
  if (select count(*) from public.ai_calls where actor_id = uid and created_at > now() - interval '1 day') >= lim.user_daily
    or (select count(*) from public.ai_calls where created_at > now() - interval '1 day') >= lim.total_daily
    or (select count(*) from public.ai_calls where created_at > date_trunc('month', now())) >= lim.total_monthly
    then raise exception 'AI_QUOTA'; end if;
  insert into public.ai_calls (actor_id) values (uid);
  insert into public.ai_drafts (band_id, actor_id, feature, input_hash) values (p_band, uid, p_feature, p_hash)
  on conflict (band_id, feature, input_hash) do update set actor_id = excluded.actor_id
  returning id into v_id;
  return query select v_id, null::text;
end $$;

create function public.ai_complete(p_draft uuid, p_result text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid text := private.require_user();
begin
  update public.ai_drafts set result = p_result where id = p_draft and actor_id = uid and result is null;
end $$;

revoke execute on function public.preview_site(uuid), public.publish_band(uuid, boolean),
  public.ai_reserve(uuid, text, text), public.ai_complete(uuid, text) from public, anon;
grant execute on function public.preview_site(uuid), public.publish_band(uuid, boolean),
  public.ai_reserve(uuid, text, text), public.ai_complete(uuid, text) to authenticated;

-- Fictional studios so search can be tried. They are labelled as demo data in the UI.
insert into public.studios (owner_id, name, area, station, data_kind, price_per_hour, capacity, equipment, solo_practice) values
  (null, 'Demo Studio Kite (架空)', '下北沢', '下北沢', 'demo', 2200, 6, 'Guitar amp x2, bass amp, drum kit', true),
  (null, 'Demo Studio Harbor (架空)', '横浜', '関内', 'demo', 1800, 5, 'Guitar amp x2, bass amp, drum kit, keyboard', false),
  (null, 'Demo Studio Lantern (架空)', '高円寺', '高円寺', 'demo', 1500, 4, 'Guitar amp, bass amp, electronic drums', true);
