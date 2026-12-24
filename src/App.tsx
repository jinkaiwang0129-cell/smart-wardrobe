import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  Plus,
  Shirt,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  type AppSettings,
  type GarmentCategory,
  type GarmentItem,
  type MannequinProfile,
  type NavTab,
  type OutfitRecord,
  type TempTryOnItem,
  type WardrobeWorkspaceData,
} from './types';
import {
  createInitialWorkspace,
  loadSettings,
  loadWorkspace,
  saveSettings,
  saveWorkspace,
} from './services/storage';
import { WardrobeView } from './components/WardrobeView';
import { IngestView } from './components/IngestView';
import { StudioView } from './components/StudioView';
import { OutfitsView } from './components/OutfitsView';
import { SettingsView } from './components/SettingsView';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('wardrobe');
  const [workspace, setWorkspace] = useState<WardrobeWorkspaceData>(() =>
    createInitialWorkspace(true)
  );
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const [quickAddCategory, setQuickAddCategory] = useState<GarmentCategory | undefined>();
  const [pendingStudioGarment, setPendingStudioGarment] = useState<GarmentItem | null>(null);
  const [toast, setToast] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    let alive = true;
    void loadWorkspace().then((data) => {
      if (!alive) return;
      setWorkspace(data);
      setHydrated(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void saveWorkspace(workspace);
  }, [workspace, hydrated]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleAddCustomRoom = useCallback((room: string) => {
    setSettings((prev) => {
      if (prev.customRooms.includes(room)) return prev;
      const next = { ...prev, customRooms: [...prev.customRooms, room] };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleAddGarment = useCallback(
    (item: GarmentItem) => {
      setWorkspace((prev) => ({
        ...prev,
        garments: [item, ...prev.garments],
        updatedAt: new Date().toISOString(),
      }));
      showToast(`已收录「${item.name}」至 ${item.roomLocation}`);
      setActiveTab('wardrobe');
    },
    [showToast]
  );

  const handleUpdateGarment = useCallback(
    (id: string, patch: Partial<GarmentItem>) => {
      setWorkspace((prev) => ({
        ...prev,
        garments: prev.garments.map((g) => (g.id === id ? { ...g, ...patch } : g)),
        updatedAt: new Date().toISOString(),
      }));
      showToast('已保存单品更新');
    },
    [showToast]
  );

  const handleDeleteGarment = useCallback(
    (id: string) => {
      setWorkspace((prev) => ({
        ...prev,
        garments: prev.garments.filter((g) => g.id !== id),
        updatedAt: new Date().toISOString(),
      }));
      showToast('已移出衣橱');
    },
    [showToast]
  );

  const handleClearDemos = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      garments: prev.garments.filter((g) => !g.isDemo),
      updatedAt: new Date().toISOString(),
    }));
    showToast('已清空示例单品，现在全是你的专属衣橱');
  }, [showToast]);

  const handleUpdateMannequin = useCallback((patch: Partial<MannequinProfile>) => {
    setWorkspace((prev) => ({
      ...prev,
      mannequin: { ...prev.mannequin, ...patch },
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const handleSaveOutfit = useCallback(
    (outfit: OutfitRecord) => {
      setWorkspace((prev) => ({
        ...prev,
        outfits: [outfit, ...prev.outfits],
        updatedAt: new Date().toISOString(),
      }));
      showToast(`已收入穿搭集「${outfit.name}」`);
    },
    [showToast]
  );

  const handleCacheTryOn = useCallback((comboKey: string, imageUrl: string) => {
    setWorkspace((prev) => {
      const existing = { ...(prev.tryOnCache ?? {}) };
      delete existing[comboKey];
      const entries = Object.entries(existing);
      // Keep the most recent 40 cached combinations so local storage stays light
      const trimmed = entries.slice(Math.max(0, entries.length - 39));
      const nextCache: Record<string, string> = {};
      for (const [k, v] of trimmed) nextCache[k] = v;
      nextCache[comboKey] = imageUrl;
      return {
        ...prev,
        tryOnCache: nextCache,
      };
    });
  }, []);

  const handleWearToday = useCallback(
    (outfitId: string) => {
      const today = new Date().toISOString().slice(0, 10);
      setWorkspace((prev) => {
        const target = prev.outfits.find((o) => o.id === outfitId);
        if (!target || target.wearDates.includes(today)) return prev;
        const itemIdSet = new Set(target.itemIds);
        return {
          ...prev,
          outfits: prev.outfits.map((o) =>
            o.id === outfitId ? { ...o, wearDates: [...o.wearDates, today] } : o
          ),
          garments: prev.garments.map((g) =>
            itemIdSet.has(g.id) ? { ...g, wearCount: g.wearCount + 1 } : g
          ),
          updatedAt: new Date().toISOString(),
        };
      });
      showToast('已记录今日穿着');
    },
    [showToast]
  );

  const handleDeleteOutfit = useCallback(
    (outfitId: string) => {
      setWorkspace((prev) => ({
        ...prev,
        outfits: prev.outfits.filter((o) => o.id !== outfitId),
        updatedAt: new Date().toISOString(),
      }));
      showToast('已删除穿搭');
    },
    [showToast]
  );

  const handlePromoteTempToWardrobe = useCallback(
    (temp: TempTryOnItem) => {
      const now = new Date().toISOString();
      const newItem: GarmentItem = {
        id: `g_${Date.now()}`,
        name: temp.name.replace(/^想买/, ''),
        category: temp.category,
        imageUrl: temp.imageUrl,
        color: temp.color || '经典色',
        colorHex: '#71717a',
        seasons: ['spring', 'autumn'],
        roomLocation: settings.customRooms[0] || '主卧衣柜',
        locationNote: '买前试穿转入（点开可补充具体位置）',
        status: 'in_closet',
        wearCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      setWorkspace((prev) => ({
        ...prev,
        garments: [newItem, ...prev.garments],
        updatedAt: now,
      }));
      showToast(`已将「${newItem.name}」正式收入衣橱`);
    },
    [settings.customRooms, showToast]
  );

  return (
    <div className="min-h-full w-full flex justify-center bg-[#eae8e1]">
      {/* Mobile Editorial App Shell */}
      <div className="w-full max-w-[448px] h-[100dvh] bg-[#f7f6f2] flex flex-col relative shadow-[0_24px_80px_-24px_rgba(20,20,19,0.22)] sm:border-x sm:border-[#e5e2d9] overflow-hidden">
        {/* Global Floating Toast */}
        {toast && (
          <div className="fixed sm:absolute top-4 left-1/2 -translate-x-1/2 z-[100] max-w-[88%] px-4 py-2.5 rounded-full bg-[#141413]/94 text-[#f7f6f2] text-xs font-medium shadow-xl backdrop-blur text-center pointer-events-none">
            {toast}
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeTab === 'wardrobe' && (
            <WardrobeView
              garments={workspace.garments}
              rooms={settings.customRooms}
              onQuickAdd={(cat) => {
                setQuickAddCategory(cat);
                setActiveTab('ingest');
              }}
              onUpdateGarment={handleUpdateGarment}
              onDeleteGarment={handleDeleteGarment}
              onSendToStudio={(g) => {
                setPendingStudioGarment(g);
                setActiveTab('studio');
              }}
              onClearDemos={handleClearDemos}
            />
          )}

          {activeTab === 'ingest' && (
            <IngestView
              initialCategory={quickAddCategory}
              rooms={settings.customRooms}
              settings={settings}
              onAddGarment={handleAddGarment}
              onAddCustomRoom={handleAddCustomRoom}
              onToast={showToast}
            />
          )}

          {/* Keep StudioView mounted across tab switches so generated try-on images and selections persist! */}
          <div className={activeTab === 'studio' ? 'h-full' : 'hidden'}>
            <StudioView
              garments={workspace.garments}
              mannequin={workspace.mannequin}
              settings={settings}
              tryOnCache={workspace.tryOnCache ?? {}}
              pendingGarment={pendingStudioGarment}
              onConsumePendingGarment={() => setPendingStudioGarment(null)}
              onUpdateMannequin={handleUpdateMannequin}
              onCacheTryOn={handleCacheTryOn}
              onSaveOutfit={handleSaveOutfit}
              onPromoteTempToWardrobe={handlePromoteTempToWardrobe}
              onToast={showToast}
            />
          </div>

          {activeTab === 'outfits' && (
            <OutfitsView
              outfits={workspace.outfits}
              garments={workspace.garments}
              onWearToday={handleWearToday}
              onDeleteOutfit={handleDeleteOutfit}
              onGoStudio={() => setActiveTab('studio')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              mannequin={workspace.mannequin}
              workspace={workspace}
              onUpdateSettings={handleUpdateSettings}
              onUpdateMannequin={handleUpdateMannequin}
              onReplaceWorkspace={(next) => setWorkspace(next)}
              onResetDemo={() => {
                setWorkspace(createInitialWorkspace(true));
                showToast('已恢复示例衣橱');
              }}
              onClearAllData={() => {
                setWorkspace(createInitialWorkspace(false));
                showToast('已清空全部本地数据');
              }}
              onToast={showToast}
            />
          )}
        </main>

        {/* Floating Glass Pill Dock with Center Quick-Add FAB */}
        <div className="pointer-events-none absolute left-0 right-0 z-40 px-4 safe-bottom-dock flex justify-center">
          <nav className="pointer-events-auto atelier-glass rounded-full px-2.5 py-1.5 flex items-center justify-between w-full max-w-[356px]">
            <DockButton
              active={activeTab === 'wardrobe'}
              label="衣橱"
              icon={<Shirt className="w-[18px] h-[18px]" />}
              onClick={() => setActiveTab('wardrobe')}
            />
            <DockButton
              active={activeTab === 'studio'}
              label="试衣间"
              icon={<Sparkles className="w-[18px] h-[18px]" />}
              onClick={() => setActiveTab('studio')}
            />

            {/* Elevated Center Add Button */}
            <button
              type="button"
              onClick={() => {
                setQuickAddCategory(undefined);
                setActiveTab('ingest');
              }}
              aria-label="收录新衣服"
              className={`mx-1 w-11 h-11 rounded-full flex items-center justify-center transition-all shadow-md active:scale-95 ${
                activeTab === 'ingest'
                  ? 'bg-[#b45309] text-white rotate-45'
                  : 'bg-[#141413] text-[#f7f6f2] hover:bg-zinc-800'
              }`}
            >
              <Plus className="w-5 h-5 stroke-[2.4]" />
            </button>

            <DockButton
              active={activeTab === 'outfits'}
              label="穿搭集"
              icon={<Bookmark className="w-[18px] h-[18px]" />}
              onClick={() => setActiveTab('outfits')}
            />
            <DockButton
              active={activeTab === 'settings'}
              label="设置"
              icon={<SlidersHorizontal className="w-[18px] h-[18px]" />}
              onClick={() => setActiveTab('settings')}
            />
          </nav>
        </div>
      </div>
    </div>
  );
}

interface DockButtonProps {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}

const DockButton: React.FC<DockButtonProps> = ({ active, label, icon, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex flex-col items-center justify-center w-14 py-1 rounded-full transition-all ${
      active
        ? 'text-[#141413]'
        : 'text-[#8c8980] hover:text-[#141413]'
    }`}
  >
    <span className={`transition-transform ${active ? 'scale-105' : ''}`}>{icon}</span>
    <span className={`text-[10px] mt-0.5 leading-none ${active ? 'font-bold' : 'font-medium'}`}>
      {label}
    </span>
    <span
      className={`w-1 h-1 rounded-full mt-1 transition-opacity ${
        active ? 'bg-[#141413] opacity-100' : 'opacity-0'
      }`}
    />
  </button>
);

export default App;
