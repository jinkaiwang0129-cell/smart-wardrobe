import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  Loader2,
  Maximize2,
  PackagePlus,
  RotateCcw,
  Ruler,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  SCENE_TAGS,
  TRYON_BACKGROUNDS,
  TRYON_POSES,
  type AppSettings,
  type GarmentCategory,
  type GarmentItem,
  type LayerAdjustment,
  type MannequinProfile,
  type OutfitRecord,
  type OutfitSceneTag,
  type TempTryOnItem,
  type TryOnBackgroundId,
  type TryOnPoseId,
} from '../types';
import {
  describeMannequinProportions,
  getActiveCustomPhoto,
  getActiveMannequinImageUrl,
  getMannequinGeometry,
  getNormalizedBodyParams,
} from '../services/mannequinSvg';
import { MannequinControlPanel } from './MannequinControlPanel';
import {
  compressImageFile,
  quickWhiteBgCutout,
  renderStudioSnapshot,
  triggerDownload,
  type StudioGarmentSlot,
} from '../services/imageTools';
import {
  generateAiTryOn,
  generateInspirationOutfits,
  type OutfitSuggestion,
} from '../services/aiService';

interface StudioViewProps {
  garments: GarmentItem[];
  mannequin: MannequinProfile;
  settings: AppSettings;
  tryOnCache: Record<string, string>;
  pendingGarment?: GarmentItem | null;
  onConsumePendingGarment: () => void;
  onUpdateMannequin: (patch: Partial<MannequinProfile>) => void;
  onCacheTryOn: (comboKey: string, imageUrl: string) => void;
  onSaveOutfit: (outfit: OutfitRecord) => void;
  onPromoteTempToWardrobe: (temp: TempTryOnItem) => void;
  onToast: (msg: string) => void;
}

const DEFAULT_ADJUSTMENT: LayerAdjustment = { scale: 1, offsetX: 0, offsetY: 0 };

export const StudioView: React.FC<StudioViewProps> = ({
  garments,
  mannequin,
  settings,
  tryOnCache,
  pendingGarment,
  onConsumePendingGarment,
  onUpdateMannequin,
  onCacheTryOn,
  onSaveOutfit,
  onPromoteTempToWardrobe,
  onToast,
}) => {
  const tempBuyRef = useRef<HTMLInputElement>(null);

  const [displayMode, setDisplayMode] = useState<'mannequin' | 'flatlay'>('mannequin');
  // Start with a clean empty mannequin on first open (no pre-dressed outfit)
  const [selectedBySlot, setSelectedBySlot] = useState<Partial<Record<GarmentCategory, string>>>(
    {}
  );
  const [tempItems, setTempItems] = useState<TempTryOnItem[]>([]);
  const [selectedTempCategory, setSelectedTempCategory] = useState<GarmentCategory>('outer');

  const [poseId, setPoseId] = useState<TryOnPoseId>('standing');
  const [bgId, setBgId] = useState<TryOnBackgroundId>('studio');
  const [pickerCategory, setPickerCategory] = useState<'all' | GarmentCategory>('all');

  const [aiResultUrl, setAiResultUrl] = useState<string>('');
  const [aiStatus, setAiStatus] = useState<string>('');

  // Clean modal/drawer states (keeps main stage completely uncluttered!)
  const [modelSheetOpen, setModelSheetOpen] = useState(false);
  const [sceneSheetOpen, setSceneSheetOpen] = useState(false);
  const [tempModalOpen, setTempModalOpen] = useState(false);
  const [saveSheetOpen, setSaveSheetOpen] = useState(false);
  const [inspireOpen, setInspireOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState('');

  const [outfitName, setOutfitName] = useState('');
  const [sceneTag, setSceneTag] = useState<OutfitSceneTag>('日常通勤');
  const [inspireLoading, setInspireLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<OutfitSuggestion[]>([]);

  useEffect(() => {
    if (!pendingGarment) return;
    setSelectedBySlot((prev) => ({
      ...prev,
      [pendingGarment.category]: pendingGarment.id,
    }));
    setAiResultUrl('');
    onConsumePendingGarment();
    onToast(`已将「${pendingGarment.name}」穿进试衣间`);
  }, [pendingGarment, onConsumePendingGarment, onToast]);

  const activeSlots: StudioGarmentSlot[] = useMemo(() => {
    const list: StudioGarmentSlot[] = [];
    for (const cat of CATEGORY_ORDER) {
      const chosenId = selectedBySlot[cat];
      if (!chosenId) continue;
      if (chosenId.startsWith('temp_')) {
        const t = tempItems.find((x) => x.id === chosenId);
        if (t) {
          list.push({
            id: t.id,
            name: t.name,
            category: t.category,
            imageUrl: t.imageUrl,
            isTemp: true,
          });
        }
      } else {
        const g = garments.find((x) => x.id === chosenId);
        if (g) {
          list.push({
            id: g.id,
            name: g.name,
            category: g.category,
            imageUrl: g.imageUrl,
            isTemp: false,
          });
        }
      }
    }
    return list;
  }, [selectedBySlot, garments, tempItems]);

  const pickerGarments = useMemo(() => {
    if (pickerCategory === 'all') return garments;
    return garments.filter((g) => g.category === pickerCategory);
  }, [garments, pickerCategory]);

  const currentPose = useMemo(
    () => TRYON_POSES.find((p) => p.id === poseId) ?? TRYON_POSES[0],
    [poseId]
  );
  const currentBg = useMemo(
    () => TRYON_BACKGROUNDS.find((b) => b.id === bgId) ?? TRYON_BACKGROUNDS[0],
    [bgId]
  );

  const mannequinSrc = useMemo(() => getActiveMannequinImageUrl(mannequin), [mannequin]);
  const activePhoto = useMemo(() => getActiveCustomPhoto(mannequin), [mannequin]);
  const propSummary = useMemo(() => describeMannequinProportions(mannequin), [mannequin]);
  const bodyParams = useMemo(() => getNormalizedBodyParams(mannequin), [mannequin]);
  const geom = useMemo(() => getMannequinGeometry(mannequin), [mannequin]);

  // Unique cache fingerprint for the current outfit + mannequin + pose + background
  const comboKey = useMemo(() => {
    if (activeSlots.length === 0) return '';
    const itemSig = activeSlots
      .map((s) => `${s.category}:${s.id}`)
      .sort()
      .join('|');
    const modelSig =
      mannequin.useCustomPhoto && activePhoto
        ? `photo:${activePhoto.id}`
        : `${mannequin.gender}:${bodyParams.heightCm}:${bodyParams.weightRatio}:${bodyParams.legRatio}:${bodyParams.shoulderRatio}`;
    return `${modelSig}::${poseId}::${bgId}::${itemSig}`;
  }, [activeSlots, mannequin.useCustomPhoto, mannequin.gender, activePhoto, bodyParams, poseId, bgId]);

  const cachedAiUrl = comboKey ? tryOnCache[comboKey] || '' : '';

  const toggleWearGarment = (item: GarmentItem) => {
    setAiResultUrl('');
    setSelectedBySlot((prev) => {
      if (prev[item.category] === item.id) {
        const next = { ...prev };
        delete next[item.category];
        return next;
      }
      return { ...prev, [item.category]: item.id };
    });
  };

  const removeSlot = (cat: GarmentCategory) => {
    setAiResultUrl('');
    setSelectedBySlot((prev) => {
      const next = { ...prev };
      delete next[cat];
      return next;
    });
  };

  const handleImportPreBuyItem = async (file: File) => {
    try {
      setAiStatus('正在导入并自动去背景...');
      const compressed = await compressImageFile(file, 900, true);
      const cutout = await quickWhiteBgCutout(compressed, 32).catch(() => compressed);
      const temp: TempTryOnItem = {
        id: `temp_${Date.now()}`,
        name: `想买${CATEGORY_META[selectedTempCategory].label}`,
        category: selectedTempCategory,
        imageUrl: cutout,
      };
      setTempItems((prev) => [temp, ...prev]);
      setSelectedBySlot((prev) => ({ ...prev, [temp.category]: temp.id }));
      setAiResultUrl('');
      setTempModalOpen(false);
      onToast('买前单品已上身，点「AI 上身试穿」看真实效果');
    } catch {
      onToast('导入失败，请重试');
    } finally {
      setAiStatus('');
    }
  };

  const handleRunAiTryOn = async (forceRegenerate = false) => {
    if (activeSlots.length === 0) {
      onToast('请先选择至少一件单品');
      return;
    }

    // Smart cache: if this exact combo was already generated and user isn't explicitly regenerating,
    // display the cached render instantly with 0 API calls!
    if (!forceRegenerate && !aiResultUrl && cachedAiUrl) {
      setAiResultUrl(cachedAiUrl);
      onToast('已秒出这套衣服的已生成图（未消耗生图额度，不满意可再点「重新生成」）');
      return;
    }

    try {
      setAiStatus(forceRegenerate ? '正在重新生成新的试穿效果...' : '正在渲染高清试穿大片...');
      const generated = await generateAiTryOn({
        settings,
        mannequin,
        items: activeSlots,
        poseId,
        bgId,
        onStatus: (msg) => setAiStatus(msg),
      });
      setAiResultUrl(generated);
      if (comboKey) {
        onCacheTryOn(comboKey, generated);
      }
      onToast(forceRegenerate ? '已重新生成试穿图并更新缓存' : 'AI 试穿已完成并自动缓存');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'AI 试穿失败');
    } finally {
      setAiStatus('');
    }
  };

  const handleSaveToAlbum = async () => {
    try {
      const url =
        aiResultUrl ||
        (await renderStudioSnapshot({
          mode: displayMode,
          mannequin,
          items: activeSlots,
          adjustments: {},
          bgGradient: ['#eae8e2', '#dcd9d0'],
        }));
      triggerDownload(url, `${outfitName.trim() || '试穿记录'}_${Date.now()}.png`);
      onToast('已保存到本地');
    } catch {
      onToast('保存图片失败');
    }
  };

  const handleConfirmSaveOutfit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeSlots.length === 0) return;
    try {
      const previewImageUrl =
        aiResultUrl ||
        (await renderStudioSnapshot({
          mode: displayMode,
          mannequin,
          items: activeSlots,
          adjustments: {},
          bgGradient: ['#eae8e2', '#dcd9d0'],
        }));

      const realIds = activeSlots.filter((s) => !s.isTemp).map((s) => s.id);
      const usedTemps = activeSlots
        .filter((s) => s.isTemp)
        .map((s) => tempItems.find((t) => t.id === s.id))
        .filter((x): x is TempTryOnItem => Boolean(x));

      const record: OutfitRecord = {
        id: `outfit_${Date.now()}`,
        name:
          outfitName.trim() ||
          `${sceneTag} · ${activeSlots.map((s) => s.name.slice(0, 4)).slice(0, 2).join('+')}`,
        sceneTag,
        itemIds: realIds,
        tempItems: usedTemps.length > 0 ? usedTemps : undefined,
        previewImageUrl,
        renderMode: aiResultUrl ? 'ai' : displayMode,
        modelHeightCm: mannequin.heightCm,
        modelGender: mannequin.gender,
        pose: poseId,
        background: bgId,
        wearDates: [],
        createdAt: new Date().toISOString(),
      };
      onSaveOutfit(record);
      setOutfitName('');
      setSaveSheetOpen(false);
    } catch {
      onToast('保存穿搭失败');
    }
  };

  const handleOpenInspire = async () => {
    setInspireOpen(true);
    setInspireLoading(true);
    try {
      const list = await generateInspirationOutfits(settings, garments, sceneTag, mannequin);
      setSuggestions(list);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '灵感搭失败');
    } finally {
      setInspireLoading(false);
    }
  };

  const applySuggestion = (s: OutfitSuggestion) => {
    const next: Partial<Record<GarmentCategory, string>> = {};
    for (const id of s.itemIds) {
      const g = garments.find((x) => x.id === id);
      if (g) next[g.category] = g.id;
    }
    setSelectedBySlot(next);
    setAiResultUrl('');
    setOutfitName(s.title);
    setInspireOpen(false);
    onToast(`已换上「${s.title}」`);
  };

  return (
    <div className="h-full overflow-y-auto pb-32">
      {/* Hidden File Inputs */}
      <input
        ref={tempBuyRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportPreBuyItem(f);
          e.target.value = '';
        }}
      />

      {/* Minimal Editorial Header */}
      <header className="px-5 pt-5 pb-3 flex items-end justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.22em] text-[#939087] uppercase">
            FITTING STUDIO
          </p>
          <h1 className="text-[24px] font-bold tracking-tight text-[#141413] leading-tight mt-0.5">
            虚拟试衣间
          </h1>
        </div>

        <div className="flex items-center gap-1.5 pb-0.5">
          <button
            type="button"
            onClick={() => setModelSheetOpen(true)}
            className="px-3 py-1.5 rounded-full bg-white border border-[#e7e4dc] text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1 shadow-2xs active:scale-95 transition whitespace-nowrap"
          >
            <Ruler className="w-3 h-3 text-[#b45309]" />
            {mannequin.useCustomPhoto && activePhoto
              ? activePhoto.label
              : `${mannequin.gender === 'male' ? '男模' : '女模'} · ${propSummary.zhWeightLabel}`}{' '}
            · {mannequin.heightCm}cm
          </button>
          <button
            type="button"
            onClick={handleOpenInspire}
            title="AI 灵感搭"
            className="w-8 h-8 rounded-full bg-white border border-[#e7e4dc] text-[#141413] flex items-center justify-center shadow-2xs active:scale-95 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedBySlot({});
              setAiResultUrl('');
            }}
            title="清空搭配"
            className="w-8 h-8 rounded-full bg-white border border-[#e7e4dc] text-[#5e5c56] flex items-center justify-center shadow-2xs active:scale-95 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ===================== FULL-BLEED EDITORIAL STAGE ===================== */}
      <div className="px-4">
        <div
          className="relative rounded-[28px] overflow-hidden studio-stage-shadow border border-[#e3dfd6] h-[352px] sm:h-[396px]"
          style={{
            background: currentBg.cssBg,
          }}
        >
          {/* Top Overlay Actions (Ultra-minimal!) */}
          <div className="absolute top-3.5 left-3.5 right-3.5 z-30 flex items-center justify-between pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-1.5">
              {aiResultUrl ? (
                <button
                  type="button"
                  onClick={() => setAiResultUrl('')}
                  className="px-3 py-1.5 rounded-full bg-[#141413]/75 text-white text-[11px] font-semibold backdrop-blur-md"
                >
                  返回换装
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-white/75 backdrop-blur text-[10px] font-semibold tracking-wider text-[#5e5c56]">
                  {displayMode === 'mannequin' ? '人台预览' : '平铺预览'}
                </span>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              {aiResultUrl && (
                <button
                  type="button"
                  onClick={() => setLightboxUrl(aiResultUrl)}
                  title="全屏看大图"
                  className="w-8 h-8 rounded-full bg-[#141413]/70 text-white backdrop-blur-md flex items-center justify-center"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveToAlbum}
                title="保存图片到相册"
                className="w-8 h-8 rounded-full bg-white/85 text-[#141413] backdrop-blur-md flex items-center justify-center shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeSlots.length === 0) {
                    onToast('先挑几件单品再保存吧');
                    return;
                  }
                  setSaveSheetOpen(true);
                }}
                className="px-3 py-1.5 rounded-full bg-white/92 text-[#141413] backdrop-blur-md text-[11px] font-bold inline-flex items-center gap-1 shadow-xs"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                存穿搭
              </button>
            </div>
          </div>

          {/* Center Visual: AI Render OR Live 175cm Mannequin OR Flatlay */}
          {aiResultUrl ? (
            <div className="w-full h-full flex items-center justify-center bg-[#141413]/5">
              <img
                src={aiResultUrl}
                alt="AI 试穿大片"
                onClick={() => setLightboxUrl(aiResultUrl)}
                className="w-full h-full object-contain cursor-zoom-in"
              />
            </div>
          ) : displayMode === 'mannequin' ? (
            <div className="relative w-full h-full flex items-center justify-center select-none overflow-hidden pb-8">
              <img
                src={mannequinSrc}
                alt="虚拟假人"
                className="h-[88%] object-contain pointer-events-none transition-all duration-200 mt-2"
              />
              {[...activeSlots]
                .sort((a, b) => CATEGORY_META[a.category].zIndex - CATEGORY_META[b.category].zIndex)
                .map((slot) => (
                  <img
                    key={slot.id}
                    src={slot.imageUrl}
                    alt={slot.name}
                    style={getHtmlSlotStyle(slot.category, geom, DEFAULT_ADJUSTMENT)}
                    className="absolute object-contain garment-shadow pointer-events-none transition-all duration-150"
                  />
                ))}
            </div>
          ) : (
            <div className="w-full h-full p-6 pt-14 pb-16 grid grid-cols-2 gap-3 place-items-center">
              {activeSlots.length === 0 ? (
                <div className="col-span-2 text-xs text-[#8c8980]">
                  在下方点击单品，即刻平铺预览
                </div>
              ) : (
                activeSlots.map((slot) => (
                  <div key={slot.id} className="flex flex-col items-center justify-center max-h-36">
                    <img
                      src={slot.imageUrl}
                      alt={slot.name}
                      className="max-h-28 max-w-full object-contain garment-shadow"
                    />
                  </div>
                ))
              )}
            </div>
          )}

          {/* Bottom Floating Studio Control Capsule */}
          <div className="absolute bottom-3.5 left-3.5 right-3.5 z-30 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSceneSheetOpen(true)}
              className="px-3.5 py-2.5 rounded-full bg-white/88 backdrop-blur-md text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm border border-white/70 active:scale-95 transition min-w-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#5e5c56] shrink-0" />
              <span className="truncate">
                {currentPose.label} · {currentBg.label}
              </span>
            </button>

            <button
              type="button"
              disabled={Boolean(aiStatus) || activeSlots.length === 0}
              onClick={() => void handleRunAiTryOn(Boolean(aiResultUrl))}
              className="px-4 py-2.5 rounded-full bg-[#141413] text-[#f7f6f2] text-xs font-bold inline-flex items-center gap-1.5 shadow-lg disabled:opacity-45 active:scale-95 transition whitespace-nowrap shrink-0"
            >
              {aiStatus ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : aiResultUrl ? (
                <RotateCcw className="w-3.5 h-3.5" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              {aiResultUrl
                ? '重新生成'
                : cachedAiUrl
                  ? '查看已生成'
                  : 'AI 上身试穿'}
            </button>
          </div>

          {/* Generating Overlay */}
          {aiStatus && (
            <div className="absolute inset-0 z-40 bg-[#141413]/58 backdrop-blur-xs flex flex-col items-center justify-center text-white p-6 text-center">
              <Loader2 className="w-8 h-8 animate-spin mb-3" />
              <div className="text-sm font-semibold">{aiStatus}</div>
              <div className="text-[11px] text-white/70 mt-1">
                {settings.tryOnModel || 'nano-banana-3'} · {mannequin.heightCm}cm · {currentPose.label}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===================== WORN STRIP + PRE-BUY BUTTON ===================== */}
      <div className="px-4 pt-3.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setTempModalOpen(true)}
          className="shrink-0 h-10 px-3.5 rounded-full bg-[#fef3c7] border border-[#f59e0b]/40 text-[#92400e] text-xs font-bold inline-flex items-center gap-1.5 active:scale-95 transition"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          买前导图
        </button>

        {activeSlots.length === 0 ? (
          <span className="text-xs text-[#939087] pl-1">点下方单品即可穿到假人身上</span>
        ) : (
          activeSlots.map((slot) => (
            <div
              key={slot.id}
              className={`shrink-0 h-10 pl-1.5 pr-2.5 rounded-full inline-flex items-center gap-1.5 border text-xs ${
                slot.isTemp
                  ? 'bg-[#fffbeb] border-[#f59e0b]/50 text-[#92400e]'
                  : 'bg-white border-[#e7e4dc] text-[#141413]'
              }`}
            >
              <img
                src={slot.imageUrl}
                alt={slot.name}
                className="w-7 h-7 object-contain rounded-full bg-[#f4f3ef] p-0.5"
              />
              <span className="font-semibold max-w-[72px] truncate">{slot.name}</span>
              {slot.isTemp && (
                <button
                  type="button"
                  onClick={() => {
                    const t = tempItems.find((x) => x.id === slot.id);
                    if (t) onPromoteTempToWardrobe(t);
                  }}
                  className="text-[10px] font-bold underline text-[#b45309]"
                >
                  入库
                </button>
              )}
              <button
                type="button"
                onClick={() => removeSlot(slot.category)}
                className="text-[#939087] hover:text-[#141413]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      {/* ===================== CLEAN GARMENT PICKER TRAY ===================== */}
      <div className="px-4 pt-3.5">
        <div className="flex items-center justify-between gap-2 mb-2.5 border-b border-[#eae7df]">
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setPickerCategory('all')}
              className={`shrink-0 pb-2 text-xs relative ${
                pickerCategory === 'all'
                  ? 'font-bold text-[#141413]'
                  : 'font-medium text-[#8c8980]'
              }`}
            >
              全部
              {pickerCategory === 'all' && (
                <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#141413] rounded-full" />
              )}
            </button>
            {CATEGORY_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPickerCategory(cat)}
                className={`shrink-0 pb-2 text-xs relative ${
                  pickerCategory === cat
                    ? 'font-bold text-[#141413]'
                    : 'font-medium text-[#8c8980]'
                }`}
              >
                {CATEGORY_META[cat].label}
                {pickerCategory === cat && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#141413] rounded-full" />
                )}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#939087] pb-2 shrink-0">{pickerGarments.length}</span>
        </div>

        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-2">
          {/* Temp Pre-Buy Items */}
          {tempItems.map((t) => {
            const isWorn = selectedBySlot[t.category] === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setAiResultUrl('');
                  setSelectedBySlot((prev) =>
                    isWorn
                      ? (() => {
                          const n = { ...prev };
                          delete n[t.category];
                          return n;
                        })()
                      : { ...prev, [t.category]: t.id }
                  );
                }}
                className={`shrink-0 w-[86px] rounded-2xl p-2 bg-[#fffbeb] border transition relative flex flex-col items-center ${
                  isWorn ? 'border-[#b45309] ring-1 ring-[#b45309]' : 'border-[#f59e0b]/40'
                }`}
              >
                {isWorn && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#b45309] text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
                <div className="h-16 w-full flex items-center justify-center">
                  <img src={t.imageUrl} alt={t.name} className="max-h-full max-w-full object-contain" />
                </div>
                <span className="mt-1.5 text-[11px] font-semibold text-[#92400e] truncate w-full text-center">
                  {t.name}
                </span>
              </button>
            );
          })}

          {/* Wardrobe Garment Cards */}
          {pickerGarments.map((item) => {
            const isWorn = selectedBySlot[item.category] === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleWearGarment(item)}
                className={`shrink-0 w-[86px] rounded-2xl p-2 bg-white border transition relative flex flex-col items-center ${
                  isWorn
                    ? 'border-[#141413] ring-1 ring-[#141413] shadow-xs'
                    : 'border-[#eae7df]'
                }`}
              >
                {isWorn && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#141413] text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
                <div className="h-16 w-full flex items-center justify-center">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <span className="mt-1.5 text-[11px] font-medium text-[#141413] truncate w-full text-center">
                  {item.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================== SHEET 1: LIVE MODEL & PROPORTIONS + PHOTO GALLERY ===================== */}
      {modelSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/18 flex items-end sm:items-center justify-center"
          onClick={() => setModelSheetOpen(false)}
        >
          <div
            className="w-full max-w-[448px] bg-[#faf9f6]/96 backdrop-blur-md rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[62vh] sm:max-h-[82vh] overflow-y-auto shadow-[0_-16px_48px_rgba(20,20,19,0.2)] border-t border-[#e5e2d9] space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#141413]">身材比例 & 自传照库</h3>
                <p className="text-[11px] text-[#8c8980]">
                  向上看舞台：拖动滑块时假人会实时变化
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModelSheetOpen(false)}
                className="px-3 py-1.5 rounded-full bg-[#141413] text-white text-xs font-semibold"
              >
                完成
              </button>
            </div>

            <MannequinControlPanel
              mannequin={mannequin}
              onUpdateMannequin={onUpdateMannequin}
              onChangedVisual={() => setAiResultUrl('')}
              onToast={onToast}
            />
          </div>
        </div>
      )}

      {/* ===================== SHEET 2: POSE, SCENE & VIEW MODE ===================== */}
      {sceneSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/45 backdrop-blur-[3px] flex items-end sm:items-center justify-center"
          onClick={() => setSceneSheetOpen(false)}
        >
          <div
            className="w-full max-w-[448px] bg-[#faf9f6] rounded-t-[30px] sm:rounded-[30px] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#141413]">试穿姿势与拍摄背景</h3>
              <button
                type="button"
                onClick={() => setSceneSheetOpen(false)}
                className="w-8 h-8 rounded-full bg-[#efede7] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5e5c56] block mb-2">姿势</label>
              <div className="flex flex-wrap gap-2">
                {TRYON_POSES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPoseId(p.id)}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold border ${
                      poseId === p.id
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5e5c56] block mb-2">场景背景</label>
              <div className="flex flex-wrap gap-2">
                {TRYON_BACKGROUNDS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBgId(b.id)}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold border ${
                      bgId === b.id
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[#eae7df] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#5e5c56]">未生图时的预览方式</span>
              <div className="inline-flex p-1 rounded-full bg-[#efede7]">
                <button
                  type="button"
                  onClick={() => setDisplayMode('mannequin')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    displayMode === 'mannequin' ? 'bg-white text-[#141413] shadow-2xs' : 'text-[#5e5c56]'
                  }`}
                >
                  假人叠穿
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDisplayMode('flatlay');
                    setAiResultUrl('');
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    displayMode === 'flatlay' ? 'bg-white text-[#141413] shadow-2xs' : 'text-[#5e5c56]'
                  }`}
                >
                  平铺搭配
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSceneSheetOpen(false);
                void handleRunAiTryOn(false);
              }}
              disabled={activeSlots.length === 0}
              className="w-full py-3.5 rounded-2xl bg-[#141413] text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <Wand2 className="w-4 h-4" />
              {cachedAiUrl ? '查看此场景已生成图' : '立刻按此场景 AI 试穿'}
            </button>
          </div>
        </div>
      )}

      {/* ===================== SHEET 3: SAVE OUTFIT ===================== */}
      {saveSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/45 backdrop-blur-[3px] flex items-end sm:items-center justify-center"
          onClick={() => setSaveSheetOpen(false)}
        >
          <form
            onSubmit={handleConfirmSaveOutfit}
            className="w-full max-w-[448px] bg-[#faf9f6] rounded-t-[30px] sm:rounded-[30px] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#141413]">保存到穿搭集</h3>
              <button
                type="button"
                onClick={() => setSaveSheetOpen(false)}
                className="w-8 h-8 rounded-full bg-[#efede7] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={outfitName}
              onChange={(e) => setOutfitName(e.target.value)}
              placeholder="给这套穿搭起个名字（留空将自动命名）"
              autoFocus
              className="w-full px-4 py-3 text-sm bg-white rounded-2xl border border-[#e5e2d9] focus:outline-none focus:border-[#141413]"
            />

            <div className="flex flex-wrap gap-2">
              {SCENE_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSceneTag(tag)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                    sceneTag === tag
                      ? 'bg-[#141413] text-white border-[#141413]'
                      : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-[#141413] text-white text-sm font-bold"
            >
              确认收入穿搭集
            </button>
          </form>
        </div>
      )}

      {/* ===================== SHEET 4: PRE-BUY IMPORT ===================== */}
      {tempModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/45 backdrop-blur-[3px] flex items-end sm:items-center justify-center"
          onClick={() => setTempModalOpen(false)}
        >
          <div
            className="w-full max-w-[448px] bg-[#faf9f6] rounded-t-[30px] sm:rounded-[30px] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#141413] inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-[#b45309]" />
                  买前先试穿
                </h3>
                <p className="text-xs text-[#5e5c56] mt-0.5">
                  导入网购商品截图，和你现有的裤子鞋子一起 AI 试穿
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTempModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#efede7] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {CATEGORY_ORDER.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedTempCategory(cat)}
                  className={`py-2.5 rounded-xl text-xs font-semibold border ${
                    selectedTempCategory === cat
                      ? 'bg-[#141413] text-white border-[#141413]'
                      : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
                  }`}
                >
                  {CATEGORY_META[cat].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => tempBuyRef.current?.click()}
              className="w-full py-3.5 rounded-2xl bg-[#141413] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <PackagePlus className="w-4 h-4" />
              选择网购图片并穿上试看
            </button>

            {tempItems.length > 0 && (
              <div className="pt-2 border-t border-[#eae7df] flex items-center justify-between text-xs">
                <span className="text-[#8c8980]">已暂存 {tempItems.length} 件想买单品</span>
                <button
                  type="button"
                  onClick={() => {
                    setTempItems([]);
                    setSelectedBySlot((prev) => {
                      const next = { ...prev };
                      for (const k of CATEGORY_ORDER) {
                        if (next[k]?.startsWith('temp_')) delete next[k];
                      }
                      return next;
                    });
                    setTempModalOpen(false);
                  }}
                  className="text-red-600 inline-flex items-center gap-1 font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  清空暂存
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== SHEET 5: INSPIRATION ===================== */}
      {inspireOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/45 backdrop-blur-[3px] flex items-end sm:items-center justify-center"
          onClick={() => setInspireOpen(false)}
        >
          <div
            className="w-full max-w-[448px] bg-[#faf9f6] rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[80vh] overflow-y-auto shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#141413] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#b45309]" />
                灵感搭 · {sceneTag}
              </h3>
              <button
                type="button"
                onClick={() => setInspireOpen(false)}
                className="w-8 h-8 rounded-full bg-[#efede7] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspireLoading ? (
              <div className="py-12 flex flex-col items-center gap-2 text-[#5e5c56] text-xs">
                <Loader2 className="w-6 h-6 animate-spin text-[#141413]" />
                <span>正在结合 {mannequin.heightCm}cm 身高为你挑选组合...</span>
              </div>
            ) : suggestions.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#8c8980]">
                先多收录几件衣橱单品就能推荐整套穿搭啦
              </div>
            ) : (
              suggestions.map((s, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-white border border-[#e7e4dc] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#141413]">{s.title}</span>
                    <button
                      type="button"
                      onClick={() => applySuggestion(s)}
                      className="px-3 py-1 rounded-full bg-[#141413] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <Check className="w-3 h-3" />
                      换上这套
                    </button>
                  </div>
                  <p className="text-xs text-[#5e5c56]">{s.reason}</p>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar">
                    {s.itemIds.map((id) => {
                      const g = garments.find((x) => x.id === id);
                      if (!g) return null;
                      return (
                        <div
                          key={id}
                          className="w-14 h-14 rounded-xl bg-[#f4f3ef] p-1.5 flex items-center justify-center shrink-0"
                        >
                          <img
                            src={g.imageUrl}
                            alt={g.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/92 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl('')}
        >
          <img
            src={lightboxUrl}
            alt="试穿大图"
            className="max-h-[90vh] max-w-full object-contain rounded-2xl"
          />
          <button
            type="button"
            onClick={() => setLightboxUrl('')}
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
};

function getHtmlSlotStyle(
  category: GarmentCategory,
  geom: ReturnType<typeof getMannequinGeometry>,
  adj: LayerAdjustment
): React.CSSProperties {
  const baseMap: Record<
    GarmentCategory,
    { top: number; left: number; width: number; height: number }
  > = {
    outer: {
      top: geom.shoulderY - 3,
      left: 50,
      width: 44 * geom.shoulderScale * (0.65 + geom.widthScale * 0.35),
      height: 31 * geom.torsoScale,
    },
    top: {
      top: geom.shoulderY - 2,
      left: 50,
      width: 39 * geom.shoulderScale * (0.65 + geom.widthScale * 0.35),
      height: 27 * geom.torsoScale,
    },
    bottom: {
      top: geom.waistY - 3,
      left: 50,
      width: 34 * geom.widthScale,
      height: 40 * geom.legScale,
    },
    shoes: {
      top: 78.5,
      left: 50,
      width: 22,
      height: 11,
    },
    bag: {
      top: geom.waistY - 1,
      left: 72,
      width: 19,
      height: 19,
    },
    accessory: {
      top: 5,
      left: 50,
      width: 17,
      height: 10,
    },
  };

  const b = baseMap[category];
  return {
    top: `calc(${b.top}% + ${adj.offsetY}px)`,
    left: `calc(${b.left}% + ${adj.offsetX}px)`,
    width: `${b.width}%`,
    height: `${b.height}%`,
    transform: `translateX(-50%) scale(${adj.scale})`,
    zIndex: CATEGORY_META[category].zIndex,
  };
}
