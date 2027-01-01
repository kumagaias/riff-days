-- A guest's short note on each candidate date.
alter table public.quick_people add column notes jsonb not null default '{}';

create or replace function private.plan_data(v_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', p.title, 'chosen_slot', p.chosen_slot, 'chosen_candidate', p.chosen_candidate, 'deadline', p.deadline,
    'comments', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'comment', g.comment) order by g.created_at)
      from public.quick_people g where g.poll_id = v_id and g.comment <> ''), '[]'),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'poll_id', v_id, 'poll', '', 'place', '',
        'starts_at', s.starts_at, 'ends_at', s.ends_at,
        'answers', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'a', g.answers ->> s.id::text, 'guest', false,
            'note', coalesce(g.notes ->> s.id::text, '')) order by g.created_at)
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
      'dates', g.answers, 'notes', g.notes, 'picks', g.picks, 'songs', '{}'::jsonb)
    from public.quick_people g where g.poll_id = v_id and g.secret_hash = private.hash(coalesce(p_secret, ''))));
end $$;

drop function public.quick_answer(text, text, text, jsonb, jsonb, text);
create function public.quick_answer(p_token text, p_secret text, p_name text, p_dates jsonb default '{}', p_picks jsonb default '{}',
  p_comment text default null, p_notes jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.quick_id(p_token); v_dates jsonb; v_picks jsonb; v_notes jsonb; v_deadline timestamptz;
begin
  if char_length(coalesce(p_secret, '')) not between 32 and 100 then raise exception 'INVALID_INPUT'; end if;
  perform private.throttle('answer', 120, interval '10 minutes');
  select deadline into v_deadline from public.quick_polls where id = v_id for update;
  if v_deadline <= now() then raise exception 'CLOSED'; end if;
  select coalesce(jsonb_object_agg(s.id, p_dates ->> s.id::text), '{}') into v_dates from public.quick_slots s
    where s.poll_id = v_id and p_dates ->> s.id::text in ('yes','maybe','no');
  select coalesce(jsonb_object_agg(s.id, left(btrim(p_notes ->> s.id::text), 60)), '{}') into v_notes from public.quick_slots s
    where s.poll_id = v_id and p_notes ->> s.id::text is not null;
  select coalesce(jsonb_object_agg(c.id, p_picks -> c.id::text), '{}') into v_picks from public.quick_candidates c
    where c.poll_id = v_id and p_picks -> c.id::text in ('true'::jsonb, 'false'::jsonb);
  if not exists (select 1 from public.quick_people where poll_id = v_id and secret_hash = private.hash(p_secret))
    and (select count(*) from public.quick_people where poll_id = v_id) >= 30 then raise exception 'GUEST_LIMIT'; end if;
  insert into public.quick_people (poll_id, name, secret_hash, answers, picks, comment, notes)
    values (v_id, btrim(p_name), private.hash(p_secret), v_dates, v_picks, btrim(coalesce(p_comment, '')), v_notes)
    on conflict (poll_id, secret_hash) do update set name = excluded.name,
      answers = public.quick_people.answers || excluded.answers, picks = public.quick_people.picks || excluded.picks,
      notes = public.quick_people.notes || excluded.notes,
      comment = case when p_comment is null then public.quick_people.comment else excluded.comment end;
end $$;

revoke execute on function public.quick_answer(text, text, text, jsonb, jsonb, text, jsonb) from public;
grant execute on function public.quick_answer(text, text, text, jsonb, jsonb, text, jsonb) to anon, authenticated;
