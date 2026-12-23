alter table public.card_exhibits
  add column view_count bigint not null default 0 check (view_count >= 0);

create or replace view public.card_wall with (security_invoker = true) as
 select p.id, p.user_id, p.app, p.card_key, p.created_at,
 (select count(*) from public.card_hearts h where h.post_id=p.id) likes,
 (select count(*) from public.card_comments c where c.post_id=p.id and not c.hidden) replies,
 p.view_count
 from public.card_exhibits p where not p.hidden;

create function public.record_card_view(p_id uuid) returns bigint
language sql volatile security invoker set search_path = '' as $$
  update public.card_exhibits set view_count = view_count + 1
  where id = p_id and not hidden returning view_count;
$$;
revoke all on function public.record_card_view(uuid) from public, anon, authenticated;
grant execute on function public.record_card_view(uuid) to service_role;
