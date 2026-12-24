-- ============================================================================
-- 衣境 · 智能电子衣柜 — 复用现有 Supabase 项目的建表脚本
-- 与 ocean-workbench 共用同一 Supabase 项目和登录账号，互不干扰！
-- 使用方法：打开 Supabase 控制台 -> SQL Editor -> New query -> 粘贴并点击 Run
-- ============================================================================

-- 1. 衣柜元数据表（单品清单、位置备注、穿搭集、身材偏好）
create table if not exists public.wardrobe_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.wardrobe_workspaces enable row level security;

drop policy if exists "wardrobe_workspaces_owner_all" on public.wardrobe_workspaces;
create policy "wardrobe_workspaces_owner_all"
  on public.wardrobe_workspaces
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. 图片存储桶（存放抠图后的衣物单品图与 AI 试穿成品图）
insert into storage.buckets (id, name, public)
values ('wardrobe-media', 'wardrobe-media', true)
on conflict (id) do nothing;

-- 允许已登录用户仅管理自己 user_id 目录下的图片
drop policy if exists "wardrobe_media_select_public" on storage.objects;
create policy "wardrobe_media_select_public"
  on storage.objects for select
  using (bucket_id = 'wardrobe-media');

drop policy if exists "wardrobe_media_insert_own" on storage.objects;
create policy "wardrobe_media_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'wardrobe-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "wardrobe_media_update_own" on storage.objects;
create policy "wardrobe_media_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'wardrobe-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "wardrobe_media_delete_own" on storage.objects;
create policy "wardrobe_media_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'wardrobe-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
