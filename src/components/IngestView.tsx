import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Eraser,
  ImagePlus,
  Loader2,
  MapPin,
  RotateCcw,
  Scissors,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  SEASON_META,
  type AppSettings,
  type GarmentCategory,
  type GarmentItem,
  type SeasonTag,
} from '../types';
import {
  aiLocalCutout,
  compressImageFile,
  extractDominantColor,
  quickWhiteBgCutout,
} from '../services/imageTools';
import {
  analyzeGarmentWithDeepSeek,
  normalizeGarmentPhotoWithAI,
} from '../services/aiService';

interface IngestViewProps {
  initialCategory?: GarmentCategory;
  rooms: string[];
  settings: AppSettings;
  onAddGarment: (item: GarmentItem) => void;
  onAddCustomRoom: (room: string) => void;
  onToast: (msg: string) => void;
}

export const IngestView: React.FC<IngestViewProps> = ({
  initialCategory,
  rooms,
  settings,
  onAddGarment,
  onAddCustomRoom,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [originalUrl, setOriginalUrl] = useState<string>('');
  const [processedUrl, setProcessedUrl] = useState<string>('');
  const [busyLabel, setBusyLabel] = useState<string>('');

  const [name, setName] = useState('');
  const [category, setCategory] = useState<GarmentCategory>(initialCategory ?? 'outer');
  const [color, setColor] = useState('经典色');
  const [colorHex, setColorHex] = useState('#71717a');
  const [seasons, setSeasons] = useState<SeasonTag[]>(['spring', 'autumn']);
  const [roomLocation, setRoomLocation] = useState(rooms[0] ?? '主卧衣柜');
  const [locationNote, setLocationNote] = useState('');

  useEffect(() => {
    if (initialCategory) {
      setCategory(initialCategory);
      if (initialCategory === 'shoes') {
        setRoomLocation(rooms.find((r) => r.includes('鞋')) ?? rooms[0] ?? '玄关鞋柜');
      }
    }
  }, [initialCategory, rooms]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            void handleFileSelected(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const handleFileSelected = async (file: File) => {
    try {
      setBusyLabel('正在导入单品图片...');
      const compressed = await compressImageFile(file, 960, true);
      setOriginalUrl(compressed);
      setProcessedUrl(compressed);
      const dom = await extractDominantColor(compressed);
      setColor(dom.color);
      setColorHex(dom.colorHex);
      if (!name) {
        setName(`${dom.color}${CATEGORY_META[category].label}`);
      }
    } catch {
      onToast('图片读取失败，请换一张重试');
    } finally {
      setBusyLabel('');
    }
  };

  const handleLocalCutout = async () => {
    if (!originalUrl) return;
    try {
      setBusyLabel('准备免费浏览器 AI 抠图...');
      const result = await aiLocalCutout(processedUrl || originalUrl, (label) =>
        setBusyLabel(label)
      );
      setProcessedUrl(result);
      const dom = await extractDominantColor(result);
      setColor(dom.color);
      setColorHex(dom.colorHex);
      onToast('智能抠图完成');
    } catch (err) {
      onToast(
        `AI 抠图未就绪（可先用「白底秒抠」）：${err instanceof Error ? err.message.slice(0, 60) : ''}`
      );
    } finally {
      setBusyLabel('');
    }
  };

  const handleQuickWhiteCutout = async () => {
    if (!originalUrl) return;
    try {
      setBusyLabel('正在去除浅色背景...');
      const result = await quickWhiteBgCutout(processedUrl || originalUrl, 34);
      setProcessedUrl(result);
      const dom = await extractDominantColor(result);
      setColor(dom.color);
      setColorHex(dom.colorHex);
      onToast('浅色背景已去除');
    } catch {
      onToast('去背失败');
    } finally {
      setBusyLabel('');
    }
  };

  const handleAiStudioNormalize = async () => {
    if (!originalUrl) return;
    try {
      setBusyLabel(`正在调用 ${settings.tryOnModel || '中转站'} 生成官网白底图...`);
      const normalized = await normalizeGarmentPhotoWithAI(settings, originalUrl);
      setBusyLabel('正在自动裁切透明边缘...');
      const cutout = await quickWhiteBgCutout(normalized, 28).catch(() => normalized);
      setProcessedUrl(cutout);
      const dom = await extractDominantColor(cutout);
      setColor(dom.color);
      setColorHex(dom.colorHex);
      onToast('已转为干净白底标准商品图');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'AI 白底标准化失败');
    } finally {
      setBusyLabel('');
    }
  };

  const handleDeepSeekAutoTag = async () => {
    const target = processedUrl || originalUrl;
    if (!target) {
      onToast('请先上传衣物图片');
      return;
    }
    try {
      setBusyLabel('DeepSeek 正在识别衣物标签...');
      const result = await analyzeGarmentWithDeepSeek(settings, target);
      setName(result.name);
      setCategory(result.category);
      setColor(result.color);
      setSeasons(result.seasons);
      onToast('已自动填好单品信息');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'DeepSeek 识别失败');
    } finally {
      setBusyLabel('');
    }
  };

  const toggleSeason = (s: SeasonTag) => {
    setSeasons((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!processedUrl) {
      onToast('请先拍照或导入一张单品图');
      return;
    }
    const cleanRoom = roomLocation.trim() || '主卧衣柜';
    if (!rooms.includes(cleanRoom)) {
      onAddCustomRoom(cleanRoom);
    }
    const now = new Date().toISOString();
    const item: GarmentItem = {
      id: `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || `${color}${CATEGORY_META[category].label}`,
      category,
      imageUrl: processedUrl,
      originalImageUrl: originalUrl !== processedUrl ? originalUrl : undefined,
      color: color.trim() || '经典色',
      colorHex,
      seasons: seasons.length > 0 ? seasons : ['spring', 'autumn'],
      roomLocation: cleanRoom,
      locationNote: locationNote.trim(),
      status: 'in_closet',
      wearCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    onAddGarment(item);
    setOriginalUrl('');
    setProcessedUrl('');
    setName('');
    setLocationNote('');
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto px-5 pt-5 pb-32">
      <header className="mb-4">
        <p className="text-[10px] font-semibold tracking-[0.22em] text-[#939087] uppercase">
          NEW ARCHIVE
        </p>
        <h1 className="text-[24px] font-bold tracking-tight text-[#141413] leading-tight mt-0.5">
          收录单品
        </h1>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFileSelected(f);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFileSelected(f);
          e.target.value = '';
        }}
      />

      {/* Image Studio Card */}
      <div className="atelier-card rounded-[26px] p-4 mb-4">
        {!processedUrl ? (
          <div className="rounded-2xl border border-dashed border-[#d7d3c8] bg-[#f7f6f2] py-10 px-4 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-full bg-[#141413] text-[#f7f6f2] flex items-center justify-center mb-3 shadow-sm">
              <ImagePlus className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-[#141413]">拍衣服或导入网购图</p>
            <p className="text-xs text-[#8c8980] mt-1">
              电脑可直接 Ctrl+V 粘贴淘宝/得物商品截图
            </p>
            <div className="flex items-center gap-2.5 mt-4">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="px-4 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5" />
                手机拍照
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-full bg-white text-[#141413] border border-[#dfdcd3] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                相册选图
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div
              className="relative h-60 rounded-2xl flex items-center justify-center p-4 overflow-hidden border border-[#eae7df]"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #eeece6 25%, transparent 25%), linear-gradient(-45deg, #eeece6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #eeece6 75%), linear-gradient(-45deg, transparent 75%, #eeece6 75%)',
                backgroundSize: '18px 18px',
                backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
                backgroundColor: '#f8f7f3',
              }}
            >
              <img
                src={processedUrl}
                alt="预览"
                className="max-h-full max-w-full object-contain garment-shadow"
              />
              {busyLabel && (
                <div className="absolute inset-0 bg-[#faf9f6]/88 backdrop-blur-xs flex flex-col items-center justify-center gap-2 p-4 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#141413]" />
                  <span className="text-xs font-semibold text-[#141413]">{busyLabel}</span>
                </div>
              )}
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                {processedUrl !== originalUrl && (
                  <button
                    type="button"
                    onClick={() => setProcessedUrl(originalUrl)}
                    className="w-8 h-8 rounded-full bg-white/90 text-[#5e5c56] border border-[#e5e2d9] flex items-center justify-center shadow-2xs"
                    title="恢复原图"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-full bg-white/92 text-[11px] font-semibold text-[#141413] border border-[#e5e2d9] shadow-2xs"
                >
                  换图
                </button>
              </div>
            </div>

            {/* 3 Clean Image Actions */}
            <div className="grid grid-cols-3 gap-2 mt-3">
              <button
                type="button"
                disabled={Boolean(busyLabel)}
                onClick={handleAiStudioNormalize}
                className="py-2.5 px-2 rounded-2xl bg-[#141413] text-[#f7f6f2] text-[11px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-45"
              >
                <Wand2 className="w-3.5 h-3.5 text-amber-300" />
                AI白底图
              </button>
              <button
                type="button"
                disabled={Boolean(busyLabel)}
                onClick={handleLocalCutout}
                className="py-2.5 px-2 rounded-2xl bg-[#f0eee8] text-[#141413] text-[11px] font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-45"
              >
                <Scissors className="w-3.5 h-3.5" />
                免费抠图
              </button>
              <button
                type="button"
                disabled={Boolean(busyLabel)}
                onClick={handleQuickWhiteCutout}
                className="py-2.5 px-2 rounded-2xl bg-white text-[#5e5c56] border border-[#e5e2d9] text-[11px] font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-45"
              >
                <Eraser className="w-3.5 h-3.5" />
                白底秒抠
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Clean Info & Location Form */}
      <form onSubmit={handleSubmit} className="atelier-card rounded-[26px] p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#141413]">单品档案与位置</span>
          <button
            type="button"
            disabled={!processedUrl || Boolean(busyLabel)}
            onClick={handleDeepSeekAutoTag}
            className="px-3 py-1.5 rounded-full bg-[#f0eee8] text-[#141413] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3 text-[#b45309]" />
            DeepSeek 填表
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="col-span-2">
            <label className="text-[11px] font-semibold text-[#8c8980] block mb-1">名称</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：黑色重磅卫衣"
              className="w-full px-3.5 py-2.5 text-sm bg-[#faf9f6] rounded-xl border border-[#e7e4dc] focus:outline-none focus:border-[#141413]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#8c8980] block mb-1">主色</label>
            <div className="flex items-center gap-1.5 px-2.5 py-2.5 bg-[#faf9f6] rounded-xl border border-[#e7e4dc]">
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                style={{ backgroundColor: colorHex }}
              />
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full text-sm focus:outline-none bg-transparent"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#8c8980] block mb-1.5">分类</label>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORY_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`py-2 rounded-xl text-xs font-semibold border transition ${
                  category === cat
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-[#faf9f6] text-[#5e5c56] border-[#e7e4dc]'
                }`}
              >
                {CATEGORY_META[cat].label}
              </button>
            ))}
          </div>
        </div>

        {/* Prominent Room Location Block */}
        <div className="p-3.5 rounded-2xl bg-[#f7f6f2] border border-[#e7e4dc] space-y-2.5">
          <label className="text-xs font-bold text-[#141413] flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#b45309]" />
            放在哪个房间 / 柜子？
          </label>
          <div className="flex flex-wrap gap-1.5">
            {rooms.map((room) => (
              <button
                key={room}
                type="button"
                onClick={() => setRoomLocation(room)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                  roomLocation === room
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
                }`}
              >
                {room}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={roomLocation}
            onChange={(e) => setRoomLocation(e.target.value)}
            placeholder="输入房间/柜子名（自动记住）"
            className="w-full px-3.5 py-2 text-sm bg-white rounded-xl border border-[#e5e2d9] focus:outline-none focus:border-[#141413]"
          />
          <input
            type="text"
            value={locationNote}
            onChange={(e) => setLocationNote(e.target.value)}
            placeholder="位置备注（选填，如：主卧右二格/床底箱）"
            className="w-full px-3.5 py-2 text-sm bg-white rounded-xl border border-[#e5e2d9] focus:outline-none focus:border-[#141413]"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-[#8c8980] block mb-1.5">季节</label>
          <div className="grid grid-cols-4 gap-2">
            {(['spring', 'summer', 'autumn', 'winter'] as SeasonTag[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggleSeason(s)}
                className={`py-2 rounded-xl text-xs font-semibold border transition ${
                  seasons.includes(s)
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-[#faf9f6] text-[#5e5c56] border-[#e7e4dc]'
                }`}
              >
                {SEASON_META[s]}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={!processedUrl || Boolean(busyLabel)}
          className="w-full py-3.5 rounded-2xl bg-[#141413] text-[#f7f6f2] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-40 active:scale-[0.99]"
        >
          <Check className="w-4 h-4" />
          收入我的衣橱
        </button>
      </form>
    </div>
  );
};
