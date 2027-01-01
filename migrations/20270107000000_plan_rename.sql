-- The organizer can retitle a plan; the management token is the only key.
create function public.plan_rename(p_manage text, p_title text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := private.plan_id(p_manage);
begin
  update public.quick_polls set title = btrim(p_title) where id = v_id;
end $$;
revoke execute on function public.plan_rename(text, text) from public;
grant execute on function public.plan_rename(text, text) to anon, authenticated;
