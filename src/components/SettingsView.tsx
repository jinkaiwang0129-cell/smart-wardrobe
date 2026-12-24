import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  Download,
  KeyRound,
  Loader2,
  LogOut,
  RotateCcw,
  Ruler,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  PRESET_TRYON_MODELS,
  type AppSettings,
  type MannequinProfile,
  type TryOnProtocol,
  type WardrobeWorkspaceData,
} from '../types';
import { fetchRelayModels, testRelayConnection } from '../services/aiService';
import {
  getCurrentUser,
  isSupabaseConfigured,
  pullWorkspaceFromCloud,
  pushWorkspaceToCloud,
  signInSupabase,
  signOutSupabase,
  signUpSupabase,
  WARDROBE_SCHEMA_SQL,
} from '../services/cloudSync';
import { MannequinControlPanel } from './MannequinControlPanel';
import { describeMannequinProportions } from '../services/mannequinSvg';

interface SettingsViewProps {
  settings: AppSettings;
  mannequin: MannequinProfile;
  workspace: WardrobeWorkspaceData;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateMannequin: (patch: Partial<MannequinProfile>) => void;
  onReplaceWorkspace: (next: WardrobeWorkspaceData) => void;
  onResetDemo: () => void;
  onClearAllData: () => void;
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  mannequin,
  workspace,
  onUpdateSettings,
  onUpdateMannequin,
  onReplaceWorkspace,
  onResetDemo,
  onClearAllData,
  onToast,
}) => {
  const [testingRelay, setTestingRelay] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [modelFilter, setModelFilter] = useState('');
  const [testingDeepSeek, setTestingDeepSeek] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [showSql, setShowSql] = useState(false);

  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cloudBusy, setCloudBusy] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured(settings)) {
      setCloudUser(null);
      return;
    }
    void getCurrentUser(settings).then(setCloudUser).catch(() => setCloudUser(null));
  }, [settings.supabaseUrl, settings.supabaseAnonKey]);

  const handleTestRelay = async () => {
    setTestingRelay(true);
    const res = await testRelayConnection(
      settings.tryOnApiBase,
      settings.tryOnApiKey,
      settings.corsProxyUrl
    );
    setTestingRelay(false);
    onToast(res.message);
  };

  const handleFetchRelayModels = async () => {
    setLoadingModels(true);
    try {
      const list = await fetchRelayModels(
        settings.tryOnApiBase,
        settings.tryOnApiKey,
        settings.corsProxyUrl
      );
      setFetchedModels(list);
      onToast(`已从当前中转站拉取 ${list.length} 个可用模型（生图模型已排最前）`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '拉取模型列表失败');
    } finally {
      setLoadingModels(false);
    }
  };

  const handleTestDeepSeek = async () => {
    setTestingDeepSeek(true);
    const res = await testRelayConnection(
      settings.deepseekApiBase,
      settings.deepseekApiKey,
      settings.corsProxyUrl
    );
    setTestingDeepSeek(false);
    onToast(res.message);
  };

  const handleSignIn = async (isRegister: boolean) => {
    if (!email.trim() || !password) {
      onToast('请输入邮箱和密码');
      return;
    }
    try {
      setCloudBusy(isRegister ? '正在注册...' : '正在登录...');
      if (isRegister) {
        const res = await signUpSupabase(settings, email.trim(), password);
        if (res.needsConfirm) {
          onToast('注册成功，请去邮箱点击确认链接后再登录');
        } else {
          setCloudUser(res.user);
          onToast('注册并登录成功');
        }
      } else {
        const u = await signInSupabase(settings, email.trim(), password);
        setCloudUser(u);
        onToast('云端登录成功');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : '认证失败');
    } finally {
      setCloudBusy('');
    }
  };

  const handlePushCloud = async () => {
    try {
      setCloudBusy('正在同步至云端...');
      const synced = await pushWorkspaceToCloud(settings, workspace);
      onReplaceWorkspace(synced);
      onToast('已推送到 Supabase 云端');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '云端推送失败');
    } finally {
      setCloudBusy('');
    }
  };

  const handlePullCloud = async () => {
    try {
      setCloudBusy('正在从云端拉取...');
      const remote = await pullWorkspaceFromCloud(settings);
      if (!remote) {
        onToast('云端暂无备份，先点一次「推送至云端」');
      } else {
        onReplaceWorkspace(remote);
        onToast(`已拉取 ${remote.garments.length} 件单品与 ${remote.outfits.length} 套穿搭`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : '云端拉取失败');
    } finally {
      setCloudBusy('');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-wardrobe-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('已导出本地 JSON 备份');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WardrobeWorkspaceData;
      if (!Array.isArray(parsed.garments)) throw new Error('格式不对');
      onReplaceWorkspace(parsed);
      onToast(`成功恢复 ${parsed.garments.length} 件衣物`);
    } catch {
      onToast('导入失败，请确认是本应用导出的备份文件');
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto px-5 pt-5 pb-32 space-y-4">
      <header>
        <p className="text-[10px] font-semibold tracking-[0.22em] text-[#939087] uppercase">
          PREFERENCES
        </p>
        <h1 className="text-[24px] font-bold tracking-tight text-[#141413] leading-tight mt-0.5">
          设置与接口
        </h1>
      </header>

      {/* 1. Mannequin Profile & Saved Custom Photos */}
      <section className="atelier-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#141413] inline-flex items-center gap-1.5">
            <Ruler className="w-4 h-4 text-[#b45309]" />
            身材比例 & 自传照库
          </h2>
          <span className="text-[11px] font-semibold text-[#5e5c56] truncate">
            {describeMannequinProportions(mannequin).zhSummary}
          </span>
        </div>

        <MannequinControlPanel
          mannequin={mannequin}
          onUpdateMannequin={onUpdateMannequin}
          onToast={onToast}
        />
      </section>

      {/* 2. Relay Image Generation API */}
      <section className="atelier-card rounded-[24px] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#141413] inline-flex items-center gap-1.5 min-w-0">
            <Wand2 className="w-4 h-4 shrink-0 text-[#b45309]" />
            <span className="truncate">中转站 AI 试穿配置</span>
          </h2>
          <button
            type="button"
            disabled={testingRelay}
            onClick={handleTestRelay}
            className="px-3 py-1 rounded-full bg-[#f0eee8] text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {testingRelay ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
            测连通
          </button>
        </div>

        <div className="space-y-2.5">
          <div>
            <label className="text-[11px] font-semibold text-[#8c8980] block mb-1">
              中转站 API Base URL
            </label>
            <input
              type="url"
              value={settings.tryOnApiBase}
              onChange={(e) => onUpdateSettings({ tryOnApiBase: e.target.value })}
              placeholder="https://你的中转站域名/v1"
              className="w-full px-3.5 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#8c8980] block mb-1">API Key</label>
            <input
              type="password"
              value={settings.tryOnApiKey}
              onChange={(e) => onUpdateSettings({ tryOnApiKey: e.target.value })}
              placeholder="sk-..."
              className="w-full px-3.5 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-[11px] font-semibold text-[#8c8980]">
                模型选择（可点选、拉取站点列表或手填任意名）
              </label>
              <button
                type="button"
                disabled={loadingModels}
                onClick={handleFetchRelayModels}
                className="px-2.5 py-0.5 rounded-full bg-[#f0eee8] text-[10px] font-bold text-[#141413] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                {loadingModels && <Loader2 className="w-2.5 h-2.5 animate-spin" />}
                拉取站点模型
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {PRESET_TRYON_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateSettings({ tryOnModel: m.id })}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 inline-flex items-center ${
                    settings.tryOnModel === m.id
                      ? 'bg-[#141413] text-white border-[#141413]'
                      : 'bg-[#faf9f6] text-[#5e5c56] border-[#e7e4dc]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {fetchedModels.length > 0 && (
              <div className="mb-2 p-2.5 rounded-xl bg-[#f7f6f2] border border-[#e7e4dc] space-y-2">
                <input
                  type="text"
                  value={modelFilter}
                  onChange={(e) => setModelFilter(e.target.value)}
                  placeholder={`在 ${fetchedModels.length} 个站点模型中筛选（如 image / banana / flux）...`}
                  className="w-full px-2.5 py-1.5 text-[11px] bg-white rounded-lg border border-[#e5e2d9] focus:outline-none focus:border-[#141413]"
                />
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {fetchedModels
                    .filter((id) =>
                      !modelFilter.trim()
                        ? true
                        : id.toLowerCase().includes(modelFilter.trim().toLowerCase())
                    )
                    .slice(0, 40)
                    .map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ tryOnModel: id });
                          onToast(`已切换模型：${id}`);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-medium border whitespace-nowrap ${
                          settings.tryOnModel === id
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
                        }`}
                      >
                        {id}
                      </button>
                    ))}
                </div>
              </div>
            )}
            <input
              type="text"
              value={settings.tryOnModel}
              onChange={(e) => onUpdateSettings({ tryOnModel: e.target.value })}
              placeholder="换任何中转站时，直接在此手填或上方点选模型名即可"
              className="w-full px-3.5 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'auto', label: '自动协议' },
                { id: 'chat_completions', label: 'Chat 多图' },
                { id: 'images_edits', label: 'Images 编辑' },
              ] as Array<{ id: TryOnProtocol; label: string }>
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onUpdateSettings({ tryOnProtocol: p.id })}
                className={`py-1.5 rounded-xl text-[11px] font-semibold border ${
                  settings.tryOnProtocol === p.id
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-[#faf9f6] text-[#5e5c56] border-[#e7e4dc]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. DeepSeek API */}
      <section className="atelier-card rounded-[24px] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#141413] inline-flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-4 h-4 shrink-0 text-[#b45309]" />
            <span className="truncate">DeepSeek API（灵感搭 & 识图）</span>
          </h2>
          <button
            type="button"
            disabled={testingDeepSeek}
            onClick={handleTestDeepSeek}
            className="px-3 py-1 rounded-full bg-[#f0eee8] text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {testingDeepSeek ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <KeyRound className="w-3 h-3" />
            )}
            测连通
          </button>
        </div>

        <input
          type="url"
          value={settings.deepseekApiBase}
          onChange={(e) => onUpdateSettings({ deepseekApiBase: e.target.value })}
          placeholder="https://api.deepseek.com"
          className="w-full px-3.5 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc] focus:outline-none focus:border-[#141413]"
        />
        <input
          type="password"
          value={settings.deepseekApiKey}
          onChange={(e) => onUpdateSettings({ deepseekApiKey: e.target.value })}
          placeholder="DeepSeek API Key (sk-...)"
          className="w-full px-3.5 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc] focus:outline-none focus:border-[#141413]"
        />
        <input
          type="text"
          value={settings.deepseekModel}
          onChange={(e) => onUpdateSettings({ deepseekModel: e.target.value })}
          placeholder="模型名（如 deepseek-chat / deepseek-flash）"
          className="w-full px-3.5 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc] focus:outline-none focus:border-[#141413]"
        />
      </section>

      {/* 4. Collapsible Cloud Sync (Collapsed by default until user wants cloud deploy) */}
      <section className="atelier-card rounded-[24px] p-4">
        <button
          type="button"
          onClick={() => setCloudOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Cloud className="w-4 h-4 text-[#5e5c56] shrink-0" />
            <div className="text-left min-w-0">
              <div className="text-sm font-bold text-[#141413] truncate">
                云端同步与跨域代理（上云时再展开）
              </div>
              <div className="text-[11px] text-[#8c8980]">
                {cloudUser ? `已登录：${cloudUser.email}` : '可复用 Ocean Todo 现有 Supabase 项目'}
              </div>
            </div>
          </div>
          {cloudOpen ? (
            <ChevronUp className="w-4 h-4 text-[#8c8980] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#8c8980] shrink-0" />
          )}
        </button>

        {cloudOpen && (
          <div className="pt-3 mt-3 border-t border-[#eae7df] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#5e5c56]">Supabase 项目配置</span>
              <button
                type="button"
                onClick={() => setShowSql((v) => !v)}
                className="text-[11px] font-semibold text-[#141413] underline whitespace-nowrap"
              >
                {showSql ? '收起 SQL' : '查看建表 SQL'}
              </button>
            </div>

            {showSql && (
              <div className="p-3 rounded-2xl bg-[#141413] text-[#f7f6f2] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">复制到 Supabase SQL Editor 运行</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(WARDROBE_SCHEMA_SQL);
                      onToast('已复制建表 SQL');
                    }}
                    className="px-2 py-0.5 rounded bg-white/15 inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    复制
                  </button>
                </div>
                <pre className="text-[10px] overflow-x-auto max-h-36 text-zinc-300">
                  {WARDROBE_SCHEMA_SQL}
                </pre>
              </div>
            )}

            <input
              type="url"
              value={settings.supabaseUrl}
              onChange={(e) => onUpdateSettings({ supabaseUrl: e.target.value })}
              placeholder="Supabase Project URL"
              className="w-full px-3.5 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc]"
            />
            <input
              type="password"
              value={settings.supabaseAnonKey}
              onChange={(e) => onUpdateSettings({ supabaseAnonKey: e.target.value })}
              placeholder="Supabase Anon Public Key"
              className="w-full px-3.5 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc]"
            />
            <input
              type="url"
              value={settings.corsProxyUrl}
              onChange={(e) => onUpdateSettings({ corsProxyUrl: e.target.value })}
              placeholder="云端 CORS 转发代理地址（本地运行留空即可）"
              className="w-full px-3.5 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc]"
            />

            {isSupabaseConfigured(settings) && (
              <div className="pt-1 space-y-2">
                {cloudUser ? (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-emerald-700 font-semibold">{cloudUser.email}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await signOutSupabase(settings);
                          setCloudUser(null);
                          onToast('已退出登录');
                        }}
                        className="text-[#8c8980] inline-flex items-center gap-1"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        退出
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={Boolean(cloudBusy)}
                        onClick={handlePushCloud}
                        className="py-2.5 rounded-xl bg-[#141413] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        推送至云端
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(cloudBusy)}
                        onClick={handlePullCloud}
                        className="py-2.5 rounded-xl bg-[#f0eee8] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <CloudDownload className="w-3.5 h-3.5" />
                        从云端拉取
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="邮箱"
                        className="px-3 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc]"
                      />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="密码"
                        className="px-3 py-2 text-xs bg-[#faf9f6] rounded-xl border border-[#e7e4dc]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleSignIn(false)}
                        className="py-2 rounded-xl bg-[#141413] text-white text-xs font-semibold"
                      >
                        登录账号
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSignIn(true)}
                        className="py-2 rounded-xl bg-[#f0eee8] text-[#141413] text-xs font-semibold"
                      >
                        注册账号
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. Local Backup */}
      <section className="atelier-card rounded-[24px] p-4 space-y-2.5">
        <h2 className="text-sm font-bold text-[#141413] inline-flex items-center gap-1.5">
          <Database className="w-4 h-4 text-[#5e5c56]" />
          本地数据管理
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="py-2.5 rounded-xl bg-[#f0eee8] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            导出备份
          </button>
          <label className="py-2.5 rounded-xl bg-[#f0eee8] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            导入恢复
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportJson(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onResetDemo}
            className="py-2 rounded-xl border border-[#e5e2d9] text-[#5e5c56] text-xs font-medium inline-flex items-center justify-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复示例
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('确定清空本地全部衣物和穿搭记录吗？')) {
                onClearAllData();
              }
            }}
            className="py-2 rounded-xl border border-red-200 text-red-600 text-xs font-medium inline-flex items-center justify-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空数据
          </button>
        </div>
      </section>
    </div>
  );
};
