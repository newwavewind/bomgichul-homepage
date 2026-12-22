create table public.card_exhibits (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 app text not null, card_key text not null,
 created_at timestamptz not null default now(),
 hidden boolean not null default false,
 unique(user_id, app, card_key)
);
create index card_exhibits_latest on public.card_exhibits(created_at desc) where not hidden;
create table public.card_comments (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.card_exhibits on delete cascade,
 user_id uuid not null references auth.users on delete cascade,
 parent_id uuid,
 body text not null check (length(trim(body)) between 1 and 300),
 hidden boolean not null default false,
 created_at timestamptz not null default now(),
 unique(post_id,id),
 foreign key(post_id,parent_id) references public.card_comments(post_id,id) on delete cascade
);
create index card_comments_parent on public.card_comments(post_id,parent_id);
create index card_comments_writer on public.card_comments(user_id,created_at);
create table public.card_hearts (
 post_id uuid not null references public.card_exhibits on delete cascade,
 user_id uuid not null references auth.users on delete cascade,
 primary key(post_id,user_id)
);
create index card_hearts_user on public.card_hearts(user_id);
create table public.card_reports (
 user_id uuid not null references auth.users on delete cascade,
 target uuid not null,
 kind text not null check (kind in ('comment','post')),
 created_at timestamptz not null default now(),
 primary key(user_id,target)
);
create table public.card_blocks (
 user_id uuid not null references auth.users on delete cascade,
 blocked_id uuid not null references auth.users on delete cascade,
 primary key(user_id,blocked_id), check(user_id<>blocked_id)
);
create index card_blocks_reverse on public.card_blocks(blocked_id);
alter table public.card_exhibits enable row level security;
alter table public.card_comments enable row level security;
alter table public.card_hearts enable row level security;
alter table public.card_reports enable row level security;
alter table public.card_blocks enable row level security;
revoke all on public.card_exhibits,public.card_hearts,public.card_comments,public.card_reports,public.card_blocks from anon, authenticated, public;
grant select,insert,update,delete on public.card_exhibits,public.card_hearts,public.card_comments,public.card_reports,public.card_blocks to service_role;
create view public.card_wall with(security_invoker = true) as
 select p.id, p.user_id, p.app, p.card_key, p.created_at,
 (select count(*) from public.card_hearts h where h.post_id=p.id) likes,
 (select count(*) from public.card_comments c where c.post_id=p.id and not c.hidden) replies
 from public.card_exhibits p where not p.hidden;
revoke all on public.card_wall from public,anon,authenticated;
grant select on public.card_wall to service_role;
