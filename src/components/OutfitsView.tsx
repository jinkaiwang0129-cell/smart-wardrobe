import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Download,
  MapPin,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  SCENE_TAGS,
  type GarmentItem,
  type OutfitRecord,
  type OutfitSceneTag,
} from '../types';
import { triggerDownload } from '../services/imageTools';

interface OutfitsViewProps {
  outfits: OutfitRecord[];
  garments: GarmentItem[];
  onWearToday: (outfitId: string) => void;
  onDeleteOutfit: (outfitId: string) => void;
  onGoStudio: () => void;
}

export const OutfitsView: React.FC<OutfitsViewProps> = ({
  outfits,
  garments,
  onWearToday,
  onDeleteOutfit,
  onGoStudio,
}) => {
  const [sceneFilter, setSceneFilter] = useState<'全部' | OutfitSceneTag>('全部');
  const [activeOutfit, setActiveOutfit] = useState<OutfitRecord | null>(null);

  const filtered = useMemo(() => {
    if (sceneFilter === '全部') return outfits;
    return outfits.filter((o) => o.sceneTag === sceneFilter);
  }, [outfits, sceneFilter]);

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex flex-col h-full">
      <header className="px-5 pt-5 pb-3 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.22em] text-[#939087] uppercase">
            LOOKBOOK · {outfits.length} LOOKS
          </p>
          <h1 className="text-[24px] font-bold tracking-tight text-[#141413] leading-tight mt-0.5">
            穿搭集
          </h1>
        </div>
      </header>

      {/* Scene Filter */}
      <div className="px-5 pb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {(['全部', ...SCENE_TAGS] as const).map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setSceneFilter(tag)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
              sceneFilter === tag
                ? 'bg-[#141413] text-[#f7f6f2]'
                : 'bg-white text-[#5e5c56] border border-[#e7e4dc]'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Lookbook Grid */}
      <div className="flex-1 overflow-y-auto px-5 pb-32">
        {filtered.length === 0 ? (
          <div className="mt-6 py-16 px-6 text-center atelier-card rounded-3xl">
            <div className="w-12 h-12 rounded-full bg-[#f0eee8] flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-5 h-5 text-[#8c8980]" />
            </div>
            <p className="text-sm font-bold text-[#141413]">还没有收藏的穿搭</p>
            <p className="text-xs text-[#8c8980] mt-1">
              去「试衣间」让 175cm 假人试穿保存后，早上照着取衣清单直接拿衣服
            </p>
            <button
              type="button"
              onClick={onGoStudio}
              className="mt-4 px-5 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold"
            >
              去试衣间搭配
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5">
            {filtered.map((o) => {
              const wornToday = o.wearDates.includes(todayStr);
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setActiveOutfit(o)}
                  className="atelier-card rounded-[22px] overflow-hidden text-left flex flex-col active:scale-[0.985] transition"
                >
                  <div className="relative aspect-[3/4] bg-[#eeece6] overflow-hidden">
                    <img
                      src={o.previewImageUrl}
                      alt={o.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#141413]/72 text-white text-[10px] font-medium backdrop-blur">
                      {o.sceneTag}
                    </span>
                    {o.renderMode === 'ai' && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/92 text-[#141413] text-[9px] font-bold">
                        AI
                      </span>
                    )}
                    {wornToday && (
                      <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-semibold">
                        今日已穿
                      </span>
                    )}
                  </div>
                  <div className="p-3">
                    <div className="text-[13px] font-bold text-[#141413] truncate">{o.name}</div>
                    <div className="text-[11px] text-[#8c8980] mt-1 flex items-center justify-between">
                      <span>{o.itemIds.length + (o.tempItems?.length ?? 0)} 件单品</span>
                      <span>{o.wearDates.length} 次</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Lookbook Detail Drawer with Pickup Guide */}
      {activeOutfit && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/50 backdrop-blur-[3px] flex items-end sm:items-center justify-center"
          onClick={() => setActiveOutfit(null)}
        >
          <div
            className="w-full max-w-[448px] bg-[#faf9f6] rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#141413]">{activeOutfit.name}</h3>
                <p className="text-xs text-[#8c8980]">
                  {activeOutfit.sceneTag} · {activeOutfit.modelGender === 'male' ? '男模' : '女模'}{' '}
                  {activeOutfit.modelHeightCm}cm
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveOutfit(null)}
                className="w-8 h-8 rounded-full bg-[#efede7] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-[#eeece6] max-h-80 flex items-center justify-center">
              <img
                src={activeOutfit.previewImageUrl}
                alt={activeOutfit.name}
                className="max-h-80 w-full object-contain"
              />
            </div>

            {/* Pickup Checklist */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#141413]">单品取衣清单</div>
              <div className="space-y-2">
                {activeOutfit.itemIds.map((id) => {
                  const g = garments.find((x) => x.id === id);
                  if (!g) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-[#e7e4dc]"
                    >
                      <img
                        src={g.imageUrl}
                        alt={g.name}
                        className="w-11 h-11 object-contain rounded-xl bg-[#f4f3ef] p-1 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#141413] truncate">
                          [{CATEGORY_META[g.category].label}] {g.name}
                        </div>
                        <div className="text-[11px] text-[#5e5c56] flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0 text-[#b45309]" />
                          <span className="truncate font-medium">
                            {g.roomLocation}
                            {g.locationNote ? ` · ${g.locationNote}` : ''}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {activeOutfit.tempItems?.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#fffbeb] border border-[#f59e0b]/40"
                  >
                    <img
                      src={t.imageUrl}
                      alt={t.name}
                      className="w-11 h-11 object-contain rounded-xl bg-white p-1 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#92400e] truncate">
                        [买前试穿] {t.name}
                      </div>
                      <div className="text-[11px] text-[#b45309] mt-0.5">尚未正式入库</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="sticky bottom-0 bg-[#faf9f6]/95 backdrop-blur pt-2.5 pb-1 -mx-5 px-5 border-t border-[#eae7df] flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onDeleteOutfit(activeOutfit.id);
                  setActiveOutfit(null);
                }}
                className="w-11 h-11 rounded-2xl border border-red-200 bg-white text-red-600 flex items-center justify-center shrink-0"
                title="删除穿搭"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(activeOutfit.previewImageUrl, `${activeOutfit.name}.png`)
                }
                className="w-11 h-11 rounded-2xl border border-[#e5e2d9] bg-white text-[#141413] flex items-center justify-center shrink-0"
                title="存相册"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onWearToday(activeOutfit.id);
                  setActiveOutfit((prev) =>
                    prev && !prev.wearDates.includes(todayStr)
                      ? { ...prev, wearDates: [...prev.wearDates, todayStr] }
                      : prev
                  );
                }}
                className="flex-1 h-11 rounded-2xl bg-[#141413] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"
              >
                <CalendarCheck2 className="w-4 h-4" />
                {activeOutfit.wearDates.includes(todayStr) ? '今日已打卡' : '今日穿这套'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
