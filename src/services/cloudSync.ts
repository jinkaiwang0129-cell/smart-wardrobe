import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AppSettings, WardrobeWorkspaceData } from '../types';
import { dataUrlToBlob } from './imageTools';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function isSupabaseConfigured(settings: AppSettings): boolean {
  return (
    settings.supabaseUrl.trim().startsWith('http') &&
    settings.supabaseAnonKey.trim().length > 20
  );
}

export function getSupabaseClient(settings: AppSettings): SupabaseClient | null {
  if (!isSupabaseConfigured(settings)) return null;
  const key = `${settings.supabaseUrl.trim()}::${settings.supabaseAnonKey.trim()}`;
  if (cachedClient && cachedKey === key) return cachedClient;

  cachedClient = createClient(
    settings.supabaseUrl.trim().replace(/\/+$/, ''),
    settings.supabaseAnonKey.trim(),
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    }
  );
  cachedKey = key;
  return cachedClient;
}

export async function getCurrentUser(settings: AppSettings): Promise<User | null> {
  const client = getSupabaseClient(settings);
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

export async function signInSupabase(
  settings: AppSettings,
  email: string,
  password: string
): Promise<User> {
  const client = getSupabaseClient(settings);
  if (!client) throw new Error('请先填写 Supabase URL 和 Anon Key');
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new Error(error?.message || '登录失败');
  return data.user;
}

export async function signUpSupabase(
  settings: AppSettings,
  email: string,
  password: string
): Promise<{ user: User | null; needsConfirm: boolean }> {
  const client = getSupabaseClient(settings);
  if (!client) throw new Error('请先填写 Supabase URL 和 Anon Key');
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw new Error(error.message);
  return {
    user: data.user ?? null,
    needsConfirm: Boolean(data.user && !data.session),
  };
}

export async function signOutSupabase(settings: AppSettings): Promise<void> {
  const client = getSupabaseClient(settings);
  if (!client) return;
  await client.auth.signOut();
}

/**
 * Uploads a base64 image to Supabase Storage (`wardrobe-media`) if authenticated,
 * gracefully falling back to keeping the original dataUrl if bucket isn't created yet.
 */
async function uploadDataUrlIfNeeded(
  client: SupabaseClient,
  userId: string,
  imageUrl: string,
  folder: 'garments' | 'outfits' | 'mannequin',
  fileKey: string
): Promise<string> {
  if (!imageUrl || !imageUrl.startsWith('data:image/') || imageUrl.startsWith('data:image/svg')) {
    return imageUrl;
  }
  try {
    const blob = await dataUrlToBlob(imageUrl);
    const ext = blob.type.includes('jpeg') ? 'jpg' : 'png';
    const path = `${userId}/${folder}/${fileKey}.${ext}`;
    const { error } = await client.storage.from('wardrobe-media').upload(path, blob, {
      upsert: true,
      contentType: blob.type || 'image/png',
    });
    if (error) return imageUrl;
    const { data } = client.storage.from('wardrobe-media').getPublicUrl(path);
    return data.publicUrl || imageUrl;
  } catch {
    return imageUrl;
  }
}

export async function pushWorkspaceToCloud(
  settings: AppSettings,
  workspace: WardrobeWorkspaceData
): Promise<WardrobeWorkspaceData> {
  const client = getSupabaseClient(settings);
  if (!client) throw new Error('Supabase 未配置');
  const { data: userData } = await client.auth.getUser();
  const user = userData.user;
  if (!user) throw new Error('请先登录云端账号');

  // Upload any local base64 images to Supabase Storage first
  const uploadedGarments = await Promise.all(
    workspace.garments.map(async (g) => ({
      ...g,
      imageUrl: await uploadDataUrlIfNeeded(client, user.id, g.imageUrl, 'garments', g.id),
      originalImageUrl: g.originalImageUrl
        ? await uploadDataUrlIfNeeded(client, user.id, g.originalImageUrl, 'garments', `${g.id}_orig`)
        : undefined,
    }))
  );

  const uploadedOutfits = await Promise.all(
    workspace.outfits.map(async (o) => ({
      ...o,
      previewImageUrl: await uploadDataUrlIfNeeded(
        client,
        user.id,
        o.previewImageUrl,
        'outfits',
        o.id
      ),
    }))
  );

  const customPhotoUrl = workspace.mannequin.customPhotoUrl
    ? await uploadDataUrlIfNeeded(
        client,
        user.id,
        workspace.mannequin.customPhotoUrl,
        'mannequin',
        'custom_model'
      )
    : undefined;

  const customPhotos = Array.isArray(workspace.mannequin.customPhotos)
    ? await Promise.all(
        workspace.mannequin.customPhotos.map(async (p) => ({
          ...p,
          imageUrl: await uploadDataUrlIfNeeded(client, user.id, p.imageUrl, 'mannequin', p.id),
        }))
      )
    : undefined;

  const nextWorkspace: WardrobeWorkspaceData = {
    ...workspace,
    garments: uploadedGarments,
    outfits: uploadedOutfits,
    mannequin: {
      ...workspace.mannequin,
      customPhotoUrl,
      customPhotos,
    },
    // Exclude ephemeral local try-on cache from cloud JSON to keep sync lean & fast
    tryOnCache: undefined,
    updatedAt: new Date().toISOString(),
  };

  const { error } = await client.from('wardrobe_workspaces').upsert(
    {
      user_id: user.id,
      data: nextWorkspace,
      updated_at: nextWorkspace.updatedAt,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(`云端保存失败：${error.message}（请确认已执行 supabase/wardrobe_schema.sql）`);
  }
  return nextWorkspace;
}

export async function pullWorkspaceFromCloud(
  settings: AppSettings
): Promise<WardrobeWorkspaceData | null> {
  const client = getSupabaseClient(settings);
  if (!client) throw new Error('Supabase 未配置');
  const { data: userData } = await client.auth.getUser();
  if (!userData.user) throw new Error('请先登录云端账号');

  const { data, error } = await client
    .from('wardrobe_workspaces')
    .select('data')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (error) {
    throw new Error(`云端拉取失败：${error.message}`);
  }
  return (data?.data as WardrobeWorkspaceData | undefined) ?? null;
}

export const WARDROBE_SCHEMA_SQL = `-- 复用现有 Supabase 项目建表（与 ocean-workbench 共用项目与账号）
create table if not exists public.wardrobe_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.wardrobe_workspaces enable row level security;

drop policy if exists "wardrobe_workspaces_owner_all" on public.wardrobe_workspaces;
create policy "wardrobe_workspaces_owner_all"
  on public.wardrobe_workspaces for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('wardrobe-media', 'wardrobe-media', true)
on conflict (id) do nothing;

drop policy if exists "wardrobe_media_select_public" on storage.objects;
create policy "wardrobe_media_select_public"
  on storage.objects for select
  using (bucket_id = 'wardrobe-media');

drop policy if exists "wardrobe_media_insert_own" on storage.objects;
create policy "wardrobe_media_insert_own"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "wardrobe_media_update_own" on storage.objects;
create policy "wardrobe_media_update_own"
  on storage.objects for update to authenticated
  using (bucket_id = 'wardrobe-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "wardrobe_media_delete_own" on storage.objects;
create policy "wardrobe_media_delete_own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe-media' and (storage.foldername(name))[1] = auth.uid()::text);`;
