-- =============================================================================
-- 呈尚策划 · 头像店招系统 — Supabase 数据库 schema
--
-- 使用方法：
--   在 Supabase Dashboard → 左侧 SQL Editor → New query → 粘贴本文件 → Run
--   可重复执行（所有语句均为幂等）。
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. 扩展
-- -----------------------------------------------------------------------------
create extension if not exists "pgcrypto";
create extension if not exists "pg_cron";

-- -----------------------------------------------------------------------------
-- 1. 用户档案 profiles
--    关联 auth.users，存储角色 / 登录次数 / 最后登录时间 / 是否启用
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  display_name    text not null,
  role            text not null default 'user' check (role in ('user', 'admin')),
  login_count     integer not null default 0,
  last_login_at   timestamptz,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  deleted_at      timestamptz
);

comment on table public.profiles is '用户档案，1:1 关联 auth.users';
comment on column public.profiles.role is 'user 普通账号 / admin 管理员';
comment on column public.profiles.deleted_at is '软删除时间；非空时从后台账号列表和对接 API 过滤';

alter table public.profiles
  add column if not exists deleted_at timestamptz;

-- -----------------------------------------------------------------------------
-- 2. 生图记录 generation_logs
--    每张成功生成且归档到 OSS 的图片记录一条
-- -----------------------------------------------------------------------------
create table if not exists public.generation_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  shop_name     text not null,
  product_name  text,
  asset_kind    text not null check (asset_kind in ('avatar', 'storefront', 'poster', 'product', 'p_signboard', 'picture_wall', 'detail_page', 'brand_story', 'data_analysis', 'patrol_script', 'menu_design')),
  platform      text not null check (platform in ('meituan', 'taobao')),
  generation_line text check (generation_line in ('line1', 'line2', 'line3', 'line4', 'line5', 'line6', 'line7', 'line8', 'line9', 'line10', 'line11', 'line12')),
  oss_url       text not null,
  oss_key       text,
  elapsed_ms    integer,
  created_at    timestamptz not null default now()
);

alter table public.generation_logs
  add column if not exists generation_line text;

alter table public.generation_logs
  add column if not exists product_name text;

alter table public.generation_logs
  add column if not exists elapsed_ms integer;

alter table public.generation_logs
  drop constraint if exists generation_logs_asset_kind_check;

alter table public.generation_logs
  add constraint generation_logs_asset_kind_check
  check (asset_kind in ('avatar', 'storefront', 'poster', 'product', 'p_signboard', 'picture_wall', 'detail_page', 'brand_story', 'data_analysis', 'patrol_script', 'menu_design'));

alter table public.generation_logs
  drop constraint if exists generation_logs_generation_line_check;

alter table public.generation_logs
  add constraint generation_logs_generation_line_check
  check (generation_line in ('line1', 'line2', 'line3', 'line4', 'line5', 'line6', 'line7', 'line8', 'line9', 'line10', 'line11', 'line12'));

create index if not exists generation_logs_user_id_created_at_idx
  on public.generation_logs (user_id, created_at desc);

create index if not exists generation_logs_created_at_idx
  on public.generation_logs (created_at desc);

comment on table public.generation_logs is '生图记录，每张图一条';
comment on column public.generation_logs.product_name is '产品图对应的菜品名称，用于历史记录和批量导出按菜品名命名；非产品图可为空';

-- -----------------------------------------------------------------------------
-- 3. 永久累计 generation_totals + 月度累计 generation_monthly_totals
--    generation_logs 只保留近 7 天；累计表只增不随历史清理减少
-- -----------------------------------------------------------------------------
create table if not exists public.generation_totals (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  total_count integer not null default 0 check (total_count >= 0),
  updated_at  timestamptz not null default now()
);

comment on table public.generation_totals is '每个用户永久累计成功归档到 OSS 的生图数量';
comment on column public.generation_totals.total_count is '永久累计值，只在 generation_logs 插入时递增，不随 7 天历史清理递减';

create table if not exists public.generation_monthly_totals (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  stat_month  date not null,
  month_count integer not null default 0 check (month_count >= 0),
  updated_at  timestamptz not null default now(),
  primary key (user_id, stat_month)
);

comment on table public.generation_monthly_totals is '每个用户按 Asia/Shanghai 自然月累计成功归档到 OSS 的生图数量';
comment on column public.generation_monthly_totals.stat_month is '上海时区自然月第一天，例如 2026-07-01';
comment on column public.generation_monthly_totals.month_count is '月度累计值，只在 generation_logs 插入时递增，不随 7 天历史清理递减';

insert into public.generation_totals (user_id, total_count, updated_at)
select user_id, count(*)::integer as total_count, now()
from public.generation_logs
group by user_id
on conflict (user_id) do update
  set total_count = greatest(public.generation_totals.total_count, excluded.total_count),
      updated_at = now();

insert into public.generation_monthly_totals (user_id, stat_month, month_count, updated_at)
select
  user_id,
  date_trunc('month', created_at at time zone 'Asia/Shanghai')::date as stat_month,
  count(*)::integer as month_count,
  now()
from public.generation_logs
group by user_id, stat_month
on conflict (user_id, stat_month) do update
  set month_count = greatest(public.generation_monthly_totals.month_count, excluded.month_count),
      updated_at = now();

create or replace function public.increment_generation_counters()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  shanghai_month date := date_trunc('month', new.created_at at time zone 'Asia/Shanghai')::date;
begin
  insert into public.generation_totals (user_id, total_count, updated_at)
  values (new.user_id, 1, now())
  on conflict (user_id) do update
    set total_count = public.generation_totals.total_count + 1,
        updated_at = now();

  insert into public.generation_monthly_totals (user_id, stat_month, month_count, updated_at)
  values (new.user_id, shanghai_month, 1, now())
  on conflict (user_id, stat_month) do update
    set month_count = public.generation_monthly_totals.month_count + 1,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_generation_log_insert_increment_total on public.generation_logs;
drop trigger if exists on_generation_log_insert_increment_counters on public.generation_logs;
create trigger on_generation_log_insert_increment_counters
  after insert on public.generation_logs
  for each row execute function public.increment_generation_counters();

-- -----------------------------------------------------------------------------
-- 4. 登录日志 login_logs（可选，用于审计）
-- -----------------------------------------------------------------------------
begin;
lock table public.generation_logs in share row exclusive mode;

create table if not exists public.generation_archive_receipts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  asset_kind text not null,
  archive_identity text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, asset_kind, archive_identity)
);
alter table public.generation_archive_receipts enable row level security;
revoke all on public.generation_archive_receipts from public, anon, authenticated;

create or replace function public.generation_archive_identity(oss_url text)
returns text language sql immutable strict
set search_path = pg_catalog
as $$
  select encode(sha256(convert_to(regexp_replace(btrim(oss_url), '[?#].*$', ''), 'UTF8')), 'hex');
$$;

insert into public.generation_archive_receipts (user_id, asset_kind, archive_identity)
select distinct user_id, asset_kind, public.generation_archive_identity(oss_url)
from public.generation_logs
on conflict do nothing;

create or replace function public.claim_generation_archive()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.generation_archive_receipts (user_id, asset_kind, archive_identity)
  values (new.user_id, new.asset_kind, public.generation_archive_identity(new.oss_url))
  on conflict do nothing;
  if not found then
    return null;
  end if;
  return new;
end;
$$;
revoke all on function public.claim_generation_archive() from public, anon, authenticated;
drop trigger if exists before_generation_log_claim_archive on public.generation_logs;
create trigger before_generation_log_claim_archive
  before insert on public.generation_logs
  for each row execute function public.claim_generation_archive();
commit;

create table if not exists public.login_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  logged_in_at    timestamptz not null default now(),
  user_agent      text
);

create index if not exists login_logs_user_id_logged_in_at_idx
  on public.login_logs (user_id, logged_in_at desc);

-- -----------------------------------------------------------------------------
-- 5. 辅助函数（SECURITY DEFINER）
--    用于打破 RLS 在 profiles 自查时的递归
-- -----------------------------------------------------------------------------
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = uid and role = 'admin' and is_active
  );
$$;

-- 当 auth.users 插入时自动建一条 profiles（display_name 取 user_metadata.display_name 或邮箱前缀）
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'user')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 登录成功后由前端调用：累加 login_count + 刷新 last_login_at + 写 login_logs
create or replace function public.record_login(p_user_agent text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'record_login: 必须已登录';
  end if;

  update public.profiles
    set login_count   = login_count + 1,
        last_login_at = now()
    where id = uid;

  insert into public.login_logs (user_id, user_agent)
  values (uid, p_user_agent);
end;
$$;

-- 全库历史由受控角色和定时任务清理；保留参数仅兼容已有调用签名。
create or replace function public.cleanup_expired_generation_logs(
  p_cutoff timestamptz default (now() - interval '7 days')
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.generation_logs
   where created_at < (now() - interval '7 days');

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.cleanup_expired_generation_logs(timestamptz) from public;
revoke all on function public.cleanup_expired_generation_logs(timestamptz) from anon;
revoke all on function public.cleanup_expired_generation_logs(timestamptz) from authenticated;
grant execute on function public.cleanup_expired_generation_logs(timestamptz) to service_role;

-- 每天 04:10 UTC 自动清理 7 天前已失效的 OSS 历史记录
select cron.schedule(
  'cleanup-expired-generation-logs',
  '10 4 * * *',
  $$ select public.cleanup_expired_generation_logs(); $$
);

-- -----------------------------------------------------------------------------
-- 6. 视图：每日生图统计 daily_generation_stats
--    按 Asia/Shanghai 切日，前端可直接 select 出每个用户每天的图数量
-- -----------------------------------------------------------------------------
create or replace view public.daily_generation_stats
with (security_invoker = true) as
select
  user_id,
  (created_at at time zone 'Asia/Shanghai')::date as stat_day,
  count(*)                                              as total_count,
  count(*) filter (where asset_kind = 'avatar')         as avatar_count,
  count(*) filter (where asset_kind = 'storefront')     as storefront_count,
  count(*) filter (where asset_kind = 'poster')         as poster_count,
  count(*) filter (where asset_kind = 'product')        as product_count,
  count(*) filter (where asset_kind = 'p_signboard')    as p_signboard_count,
  count(*) filter (where asset_kind = 'picture_wall')   as picture_wall_count,
  count(*) filter (where asset_kind = 'detail_page')    as detail_page_count,
  count(*) filter (where asset_kind = 'brand_story')    as brand_story_count,
  count(*) filter (where asset_kind = 'data_analysis')  as data_analysis_count,
  count(*) filter (where asset_kind = 'patrol_script')  as patrol_script_count
from public.generation_logs
group by user_id, stat_day;

comment on view public.daily_generation_stats is '按用户与日期聚合的生图数量；security_invoker=true 表示沿用调用者的 RLS';

-- -----------------------------------------------------------------------------
-- 7. 桌面软件可选更新发布配置 app_update_config
-- -----------------------------------------------------------------------------
create table if not exists public.app_update_config (
  id text primary key default 'desktop',
  latest_version text not null,
  force_update boolean not null default false,
  installer_url text not null default '',
  installer_sha256 text,
  update_enabled boolean not null default false,
  release_notes text not null default '',
  updated_at timestamptz not null default now(),
  constraint app_update_config_singleton check (id = 'desktop'),
  constraint app_update_config_installer_sha256
    check (installer_sha256 is null or installer_sha256 ~ '^[a-fA-F0-9]{64}$')
);

alter table public.app_update_config
  add column if not exists installer_sha256 text,
  add column if not exists update_enabled boolean;
update public.app_update_config set update_enabled = force_update where update_enabled is null;
alter table public.app_update_config
  alter column update_enabled set default false,
  alter column update_enabled set not null;
alter table public.app_update_config drop constraint if exists app_update_config_installer_sha256;
alter table public.app_update_config add constraint app_update_config_installer_sha256
  check (installer_sha256 is null or installer_sha256 ~ '^[a-fA-F0-9]{64}$');

comment on table public.app_update_config is '桌面软件可选更新发布配置';
comment on column public.app_update_config.update_enabled is '是否向新客户端提示该版本；暂存或暂停时为 false';
comment on column public.app_update_config.installer_sha256 is '安装包 SHA-256 摘要；缺少时新客户端禁止自动安装';
comment on column public.app_update_config.latest_version is '最新桌面版本号，需高于本机版本才触发强制更新';
comment on column public.app_update_config.force_update is '旧客户端更新提示兼容字段，与发布可见性同步维护';
comment on column public.app_update_config.installer_url is '可公开访问的 .msi 或 .exe 安装包地址';
comment on column public.app_update_config.release_notes is '启动弹窗展示的更新内容，每行一条';

insert into public.app_update_config (id, latest_version, force_update, installer_url, release_notes)
values ('desktop', '3.0.1', false, '', '')
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 8. 行级安全（RLS）
-- -----------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.generation_logs enable row level security;
alter table public.generation_totals enable row level security;
alter table public.generation_monthly_totals enable row level security;
alter table public.login_logs      enable row level security;
alter table public.app_update_config enable row level security;

-- ---- profiles ---------------------------------------------------------------
drop policy if exists "profiles: self read"    on public.profiles;
drop policy if exists "profiles: admin read"   on public.profiles;
drop policy if exists "profiles: self update"  on public.profiles;
drop policy if exists "profiles: admin update" on public.profiles;

create policy "profiles: self read"
  on public.profiles for select
  using (id = auth.uid());

create policy "profiles: admin read"
  on public.profiles for select
  using (public.is_admin(auth.uid()));

-- 普通用户只能改 display_name；role/is_active 由 RLS 阻止改写
create policy "profiles: self update"
  on public.profiles for update
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role      = (select role      from public.profiles where id = auth.uid())
    and is_active = (select is_active from public.profiles where id = auth.uid())
  );

create policy "profiles: admin update"
  on public.profiles for update
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- ---- generation_logs --------------------------------------------------------
drop policy if exists "logs: self insert" on public.generation_logs;
drop policy if exists "logs: self read"   on public.generation_logs;
drop policy if exists "logs: admin read"  on public.generation_logs;

create policy "logs: self insert"
  on public.generation_logs for insert
  with check (user_id = auth.uid());

create policy "logs: self read"
  on public.generation_logs for select
  using (user_id = auth.uid());

create policy "logs: admin read"
  on public.generation_logs for select
  using (public.is_admin(auth.uid()));

-- ---- generation_totals ------------------------------------------------------
drop policy if exists "totals: self read"  on public.generation_totals;
drop policy if exists "totals: admin read" on public.generation_totals;
drop policy if exists "monthly_totals: self read"  on public.generation_monthly_totals;
drop policy if exists "monthly_totals: admin read" on public.generation_monthly_totals;

create policy "totals: self read"
  on public.generation_totals for select
  using (user_id = auth.uid());

create policy "totals: admin read"
  on public.generation_totals for select
  using (public.is_admin(auth.uid()));

create policy "monthly_totals: self read"
  on public.generation_monthly_totals for select
  using (user_id = auth.uid());

create policy "monthly_totals: admin read"
  on public.generation_monthly_totals for select
  using (public.is_admin(auth.uid()));

-- ---- app_update_config ------------------------------------------------------
drop policy if exists "app_update_config: public read" on public.app_update_config;

create policy "app_update_config: public read"
  on public.app_update_config for select
  to anon, authenticated
  using (true);

-- ---- login_logs -------------------------------------------------------------
drop policy if exists "login: self insert" on public.login_logs;
drop policy if exists "login: self read"   on public.login_logs;
drop policy if exists "login: admin read"  on public.login_logs;

create policy "login: self insert"
  on public.login_logs for insert
  with check (user_id = auth.uid());

create policy "login: self read"
  on public.login_logs for select
  using (user_id = auth.uid());

create policy "login: admin read"
  on public.login_logs for select
  using (public.is_admin(auth.uid()));

-- -----------------------------------------------------------------------------
-- 9. 微信助手成功回复调用统计（独立 schema，不记录聊天正文）
--    生产增量变更见 migrations/20261017_add_jev_chat_usage_stats.sql
-- -----------------------------------------------------------------------------
create schema if not exists jev_chat_stats;
revoke all on schema jev_chat_stats from public, anon, authenticated;
grant usage on schema jev_chat_stats to service_role;

create table if not exists jev_chat_stats.success_calls (
  request_id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  stat_date date not null,
  created_at timestamptz not null default now()
);

create table if not exists jev_chat_stats.daily_counts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  stat_date date not null,
  success_count bigint not null default 0 check (success_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, stat_date)
);

create table if not exists jev_chat_stats.total_counts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  success_count bigint not null default 0 check (success_count >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists success_calls_user_created_idx
  on jev_chat_stats.success_calls (user_id, created_at desc);

alter table jev_chat_stats.success_calls enable row level security;
alter table jev_chat_stats.daily_counts enable row level security;
alter table jev_chat_stats.total_counts enable row level security;
revoke all on all tables in schema jev_chat_stats from public, anon, authenticated;
grant select, insert on jev_chat_stats.success_calls to service_role;
grant select, insert, update on jev_chat_stats.daily_counts to service_role;
grant select, insert, update on jev_chat_stats.total_counts to service_role;

create or replace function public.record_jev_chat_success(p_user_id uuid, p_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, jev_chat_stats
as $$
declare
  v_date date := (now() at time zone 'Asia/Shanghai')::date;
begin
  if p_user_id is null or p_request_id is null then
    raise exception 'user_id and request_id are required';
  end if;
  insert into jev_chat_stats.success_calls (request_id, user_id, stat_date)
  values (p_request_id, p_user_id, v_date)
  on conflict (request_id) do nothing;
  if not found then
    return false;
  end if;
  insert into jev_chat_stats.daily_counts (user_id, stat_date, success_count, updated_at)
  values (p_user_id, v_date, 1, now())
  on conflict (user_id, stat_date) do update
    set success_count = jev_chat_stats.daily_counts.success_count + 1, updated_at = now();
  insert into jev_chat_stats.total_counts (user_id, success_count, updated_at)
  values (p_user_id, 1, now())
  on conflict (user_id) do update
    set success_count = jev_chat_stats.total_counts.success_count + 1, updated_at = now();
  return true;
end;
$$;

create or replace function public.get_jev_chat_usage(p_user_id uuid)
returns jsonb
language sql
security definer
set search_path = pg_catalog, public, jev_chat_stats
stable
as $$
  select jsonb_build_object(
    'today', coalesce((select success_count from jev_chat_stats.daily_counts
      where user_id = p_user_id and stat_date = (now() at time zone 'Asia/Shanghai')::date), 0),
    'total', coalesce((select success_count from jev_chat_stats.total_counts
      where user_id = p_user_id), 0)
  );
$$;

revoke all on function public.record_jev_chat_success(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_jev_chat_usage(uuid) from public, anon, authenticated;
grant execute on function public.record_jev_chat_success(uuid, uuid) to service_role;
grant execute on function public.get_jev_chat_usage(uuid) to service_role;

comment on schema jev_chat_stats is '微信助手成功回复调用统计，独立于美工生图数据';
comment on table jev_chat_stats.success_calls is '微信助手每次成功生成候选的去重事件，不含聊天内容';
comment on table jev_chat_stats.daily_counts is '微信助手账号按 Asia/Shanghai 自然日累计成功调用次数';
comment on table jev_chat_stats.total_counts is '微信助手账号永久累计成功调用次数';


-- Model food animation jobs and isolated cloud history (2026-11-12).
-- Separate cloud animation history keeps older clients from decoding GIFs as JPEG.
create table if not exists public.product_animation_jobs (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_hash text not null,
  source_key text not null,
  spec jsonb not null,
  status text not null default 'queued' check(status in ('queued','submitting','running','processing','reconciling','succeeded','failed')),
  upstream_id text,
  credential_hash text,
  result jsonb,
  error text,
  lease_owner uuid,
  lease_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists product_animation_one_active_user on public.product_animation_jobs(user_id)
  where status not in ('succeeded','failed');
create index if not exists product_animation_user_history on public.product_animation_jobs(user_id,created_at desc);
alter table public.product_animation_jobs enable row level security;
revoke all on public.product_animation_jobs from public,anon,authenticated;
grant select,insert,update,delete on public.product_animation_jobs to service_role;

create or replace function public.enqueue_product_animation(p_id uuid,p_user uuid,p_hash text,p_source text,p_spec jsonb)
returns setof public.product_animation_jobs language plpgsql security definer set search_path=public as $$
declare existing public.product_animation_jobs;
begin
  perform pg_advisory_xact_lock(61112026);
  select * into existing from public.product_animation_jobs where id=p_id;
  if found then
    if existing.user_id<>p_user or existing.request_hash<>p_hash then
      raise unique_violation using message='request id conflict';
    end if;
    return next existing; return;
  end if;
  if (select count(*) from public.product_animation_jobs where status not in ('succeeded','failed')) >= 20 then
    raise exception using errcode='53300',message='animation queue full';
  end if;
  return query insert into public.product_animation_jobs(id,user_id,request_hash,source_key,spec)
    values(p_id,p_user,p_hash,p_source,p_spec) returning *;
end $$;

create or replace function public.claim_product_animation(p_worker uuid,p_allow_new boolean default true)
returns setof public.product_animation_jobs language plpgsql security definer set search_path=public as $$
declare chosen uuid;
begin
  perform pg_advisory_xact_lock(61112026);
  -- A crash after sending a paid request must never cause another submission.
  update public.product_animation_jobs set status='reconciling',error='提交状态待核对，请勿重复生成',lease_owner=null,lease_until=null,updated_at=now()
    where status='submitting' and lease_until<now();
  select id into chosen from public.product_animation_jobs
    where (lease_until is null or lease_until<now()) and (
      status in ('running','processing') or (status='reconciling' and upstream_id is not null))
    order by updated_at for update skip locked limit 1;
  if chosen is null and p_allow_new and (select count(*) from public.product_animation_jobs where status in ('submitting','running','processing','reconciling')) < 2 then
    select id into chosen from public.product_animation_jobs where status='queued'
      order by created_at for update skip locked limit 1;
  end if;
  if chosen is not null then
    return query update public.product_animation_jobs set lease_owner=p_worker,lease_until=now()+interval '10 minutes',
      status=case when status='queued' then 'submitting' else status end,updated_at=now()
      where id=chosen returning *;
  end if;
end $$;
revoke all on function public.enqueue_product_animation(uuid,uuid,text,text,jsonb) from public,anon,authenticated;
revoke all on function public.claim_product_animation(uuid,boolean) from public,anon,authenticated;
grant execute on function public.enqueue_product_animation(uuid,uuid,text,text,jsonb) to service_role;
grant execute on function public.claim_product_animation(uuid,boolean) to service_role;

-- Animations made on the desktop "动图制作" page and uploaded to OSS by the gateway.
-- Video clips (style = 'video') are listed in "动图展示". Only the gateway (service_role) reads or writes.
create table if not exists public.animation_uploads (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  style text not null check (style ~ '^[a-z]{2,20}$'),
  title text not null default '' check (char_length(title) <= 60),
  format text not null check (format in ('gif', 'webp')),
  width integer not null check (width between 1 and 4096),
  height integer not null check (height between 1 and 4096),
  duration_ms integer not null check (duration_ms between 2000 and 5000),
  frames integer not null check (frames between 2 and 100),
  bytes integer not null check (bytes between 1 and 5000000),
  oss_key text not null check (oss_key like 'product-animations/%'),
  poster_key text not null check (poster_key like 'product-animations/%'),
  created_at timestamptz not null default now()
);
create index if not exists animation_uploads_style_recent on public.animation_uploads(style, created_at desc);
alter table public.animation_uploads enable row level security;
revoke all on public.animation_uploads from public, anon, authenticated;
grant select, insert on public.animation_uploads to service_role;
