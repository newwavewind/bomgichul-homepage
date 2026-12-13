-- 학습홈 과목·직렬 즐겨찾기 (로그인 계정 동기화)

create table if not exists public.hub_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id text not null,
  target_type text not null check (target_type in ('subject', 'series')),
  target_id text not null,
  created_at timestamptz default now() not null,
  unique (user_id, exam_id, target_type, target_id)
);

create index if not exists hub_favorites_user_exam_idx
  on public.hub_favorites(user_id, exam_id, created_at desc);

alter table public.hub_favorites enable row level security;

create policy "본인 허브 즐겨찾기만 조회"
  on public.hub_favorites for select using (auth.uid() = user_id);

create policy "본인 허브 즐겨찾기만 생성"
  on public.hub_favorites for insert with check (auth.uid() = user_id);

create policy "본인 허브 즐겨찾기만 삭제"
  on public.hub_favorites for delete using (auth.uid() = user_id);
