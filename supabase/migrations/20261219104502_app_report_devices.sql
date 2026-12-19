-- 공개 게시글과 분리하고, 모델명이나 요청 헤더 원문은 저장하지 않는다.
create table public.app_report_devices (
  post_id uuid primary key references public.posts(id) on delete cascade,
  device text not null check (device in ('apple', 'galaxy', 'android'))
);

alter table public.app_report_devices enable row level security;
revoke all on table public.app_report_devices from public, anon, authenticated, service_role;
grant select, insert on table public.app_report_devices to service_role;
