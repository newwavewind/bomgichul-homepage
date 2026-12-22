-- The service endpoint is the sole writer. No phone numbers or Kakao IDs.
create table public.daily_share_rewards (
  id uuid primary key default gen_random_uuid(),
  sender text not null check (length(sender)=64),
  event_id text not null unique,
  direct_room text,
  reward_day date not null default ((now() at time zone 'Asia/Seoul')::date),
  created_at timestamptz not null default now(),
  unique (sender, reward_day, direct_room)
);
alter table public.daily_share_rewards enable row level security;
revoke all on public.daily_share_rewards from public, anon, authenticated;
grant select,insert on public.daily_share_rewards to service_role;
create index mullyu_reward_lookup on public.daily_share_rewards(sender,created_at);
