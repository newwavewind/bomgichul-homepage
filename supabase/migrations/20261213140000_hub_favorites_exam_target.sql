-- 홈 시험 카드 즐겨찾기: target_type 에 exam 추가

alter table public.hub_favorites
  drop constraint if exists hub_favorites_target_type_check;

alter table public.hub_favorites
  add constraint hub_favorites_target_type_check
  check (target_type in ('subject', 'series', 'exam'));
