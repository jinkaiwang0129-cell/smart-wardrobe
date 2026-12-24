import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  LayoutGrid,
  List,
  MapPin,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  SEASON_META,
  STATUS_META,
  type GarmentCategory,
  type GarmentItem,
  type GarmentStatus,
  type SeasonTag,
} from '../types';

interface WardrobeViewProps {
  garments: GarmentItem[];
  rooms: string[];
  onQuickAdd: (category: GarmentCategory) => void;
  onUpdateGarment: (id: string, patch: Partial<GarmentItem>) => void;
  onDeleteGarment: (id: string) => void;
  onSendToStudio: (garment: GarmentItem) => void;
  onClearDemos: () => void;
}

export const WardrobeView: React.FC<WardrobeViewProps> = ({
  garments,
  rooms,
  onQuickAdd,
  onUpdateGarment,
  onDeleteGarment,
  onSendToStudio,
  onClearDemos,
}) => {
  const [layoutMode, setLayoutMode] = useState<'gallery' | 'list'>('gallery');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoom, setSelectedRoom] = useState<string>('全部');
  const [selectedCategory, setSelectedCategory] = useState<'all' | GarmentCategory>('all');
  const [activeItem, setActiveItem] = useState<GarmentItem | null>(null);

  const hasDemoItems = useMemo(() => garments.some((g) => g.isDemo), [garments]);

  const roomStats = useMemo(() => {
    const counts = new Map<string, number>();
    garments.forEach((g) => {
      const r = g.roomLocation || '未备注';
      counts.set(r, (counts.get(r) ?? 0) + 1);
    });
    const list = Array.from(new Set([...rooms, ...counts.keys()])).filter(
      (r) => (counts.get(r) ?? 0) > 0
    );
    return { list, counts };
  }, [garments, rooms]);

  const filteredGarments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return garments.filter((g) => {
      if (selectedRoom !== '全部' && g.roomLocation !== selectedRoom) return false;
      if (selectedCategory !== 'all' && g.category !== selectedCategory) return false;
      if (q) {
        const hay = `${g.name} ${g.color} ${g.roomLocation} ${g.locationNote} ${g.brand ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [garments, selectedRoom, selectedCategory, searchQuery]);

  return (
    <div className="flex flex-col h-full">
      {/* Editorial Header */}
      <header className="px-5 pt-5 pb-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.22em] text-[#939087] uppercase">
            ATELIER · {garments.length} PIECES
          </p>
          <h1 className="text-[24px] font-bold tracking-tight text-[#141413] leading-tight mt-0.5">
            我的衣橱
          </h1>
        </div>

        <div className="flex items-center gap-1.5 pb-0.5">
          <button
            type="button"
            onClick={() => setLayoutMode((m) => (m === 'gallery' ? 'list' : 'gallery'))}
            aria-label="切换视图"
            className="w-9 h-9 rounded-full bg-white border border-[#e7e4dc] text-[#141413] flex items-center justify-center shadow-2xs active:scale-95 transition"
          >
            {layoutMode === 'gallery' ? (
              <List className="w-4 h-4" />
            ) : (
              <LayoutGrid className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              if (searchOpen) setSearchQuery('');
            }}
            aria-label="搜索衣物"
            className={`w-9 h-9 rounded-full flex items-center justify-center border transition active:scale-95 ${
              searchOpen
                ? 'bg-[#141413] text-white border-[#141413]'
                : 'bg-white text-[#141413] border-[#e7e4dc] shadow-2xs'
            }`}
          >
            {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Expandable Search */}
      {searchOpen && (
        <div className="px-5 pb-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#939087] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜衣服名、颜色或所在房间备注..."
              autoFocus
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-white rounded-2xl border border-[#e5e2d9] focus:outline-none focus:border-[#141413] shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#939087]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Category Editorial Tabs */}
      <div className="px-5 border-b border-[#eae7df] flex items-center gap-5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`shrink-0 pb-2.5 text-[13px] relative transition-colors ${
            selectedCategory === 'all'
              ? 'font-bold text-[#141413]'
              : 'font-medium text-[#8c8980] hover:text-[#141413]'
          }`}
        >
          全部
          {selectedCategory === 'all' && (
            <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#141413]" />
          )}
        </button>
        {CATEGORY_ORDER.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`shrink-0 pb-2.5 text-[13px] relative transition-colors ${
              selectedCategory === cat
                ? 'font-bold text-[#141413]'
                : 'font-medium text-[#8c8980] hover:text-[#141413]'
            }`}
          >
            {CATEGORY_META[cat].label}
            {selectedCategory === cat && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#141413]" />
            )}
          </button>
        ))}
      </div>

      {/* Room Filter Strip */}
      <div className="px-5 py-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSelectedRoom('全部')}
          className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold transition ${
            selectedRoom === '全部'
              ? 'bg-[#141413] text-[#f7f6f2]'
              : 'bg-[#efede7] text-[#5e5c56] hover:bg-[#e7e4dc]'
          }`}
        >
          全部位置
        </button>
        {roomStats.list.map((room) => (
          <button
            key={room}
            type="button"
            onClick={() => setSelectedRoom(room)}
            className={`shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium transition ${
              selectedRoom === room
                ? 'bg-[#141413] text-[#f7f6f2]'
                : 'bg-white text-[#5e5c56] border border-[#e7e4dc]'
            }`}
          >
            <MapPin className="w-3 h-3 opacity-70" />
            <span>{room}</span>
            <span className="opacity-55 text-[10px]">{roomStats.counts.get(room)}</span>
          </button>
        ))}
      </div>

      {/* Subtle Demo Hint */}
      {hasDemoItems && (
        <div className="mx-5 mb-3 px-3.5 py-2 rounded-2xl bg-[#efede7] flex items-center justify-between text-[11px] text-[#5e5c56]">
          <span>当前含示例单品 · 点底部「+」收录自己的衣服</span>
          <button
            type="button"
            onClick={onClearDemos}
            className="text-[#141413] font-bold underline underline-offset-2 ml-2 shrink-0"
          >
            清空示例
          </button>
        </div>
      )}

      {/* Main Scrollable Gallery / List */}
      <div className="flex-1 overflow-y-auto px-5 pb-32">
        {filteredGarments.length === 0 ? (
          <div className="mt-8 py-14 px-6 text-center atelier-card rounded-3xl">
            <div className="w-12 h-12 rounded-full bg-[#f0eee8] flex items-center justify-center mx-auto mb-3">
              <Shirt className="w-5 h-5 text-[#8c8980]" />
            </div>
            <p className="text-sm font-semibold text-[#141413]">这个分类下还没有收录衣服</p>
            <p className="text-xs text-[#8c8980] mt-1">
              拍一张或导入淘宝商品图，顺手记下放在哪个房间
            </p>
            <button
              type="button"
              onClick={() => onQuickAdd(selectedCategory === 'all' ? 'outer' : selectedCategory)}
              className="mt-4 px-5 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold"
            >
              收录第一件
            </button>
          </div>
        ) : layoutMode === 'gallery' ? (
          /* ===================== GALLERY 2-COL LOOKBOOK GRID ===================== */
          <div className="grid grid-cols-2 gap-3.5">
            {filteredGarments.map((item) => (
              <div
                key={item.id}
                onClick={() => setActiveItem(item)}
                className="atelier-card rounded-[22px] overflow-hidden cursor-pointer group transition-transform active:scale-[0.985] flex flex-col"
              >
                {/* Clean Studio Frame */}
                <div className="relative aspect-[4/4.3] bg-[#f2f0ea] flex items-center justify-center p-4 overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="max-h-full max-w-full object-contain garment-shadow transition-transform duration-300 group-hover:scale-105"
                  />

                  {/* Status Pill (only show when not in closet, keeping default look ultra-clean!) */}
                  {item.status !== 'in_closet' && (
                    <span
                      className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_META[item.status].badgeClass}`}
                    >
                      {STATUS_META[item.status].label}
                    </span>
                  )}

                  {/* Quick One-Tap Send to Fitting Room */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSendToStudio(item);
                    }}
                    title="直接去试衣间试穿"
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/92 backdrop-blur text-[#141413] shadow-sm border border-black/5 flex items-center justify-center hover:bg-[#141413] hover:text-white transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Minimal Editorial Caption + Prominent Location */}
                <div className="p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <h3 className="text-[13px] font-bold text-[#141413] truncate">
                      {item.name}
                    </h3>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
                      style={{ backgroundColor: item.colorHex }}
                      title={item.color}
                    />
                  </div>

                  <div className="inline-flex items-center gap-1 text-[11px] text-[#5e5c56] bg-[#f7f6f2] px-2 py-1 rounded-lg">
                    <MapPin className="w-3 h-3 shrink-0 text-[#b45309]" />
                    <span className="truncate font-medium">
                      {item.roomLocation}
                      {item.locationNote ? ` · ${item.locationNote}` : ''}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* ===================== COMPACT LOCATION LIST VIEW ===================== */
          <div className="space-y-2.5">
            {filteredGarments.map((item) => (
              <div
                key={item.id}
                onClick={() => setActiveItem(item)}
                className="atelier-card rounded-2xl p-2.5 flex items-center gap-3 cursor-pointer active:scale-[0.99] transition"
              >
                <div className="w-16 h-16 rounded-xl bg-[#f2f0ea] flex items-center justify-center p-2 shrink-0">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="max-h-full max-w-full object-contain garment-shadow"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#f0eee8] text-[#5e5c56] shrink-0">
                      {CATEGORY_META[item.category].shortLabel}
                    </span>
                    <h3 className="text-sm font-bold text-[#141413] truncate">{item.name}</h3>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-xs text-[#5e5c56]">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#b45309]" />
                    <span className="truncate font-medium">
                      {item.roomLocation}
                      {item.locationNote ? ` · ${item.locationNote}` : ''}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSendToStudio(item);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#141413] text-white text-[11px] font-semibold shrink-0"
                >
                  试穿
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Garment Detail & Quick Location Edit Sheet */}
      {activeItem && (
        <GarmentDetailSheet
          item={activeItem}
          rooms={rooms}
          onClose={() => setActiveItem(null)}
          onSave={(patch) => {
            onUpdateGarment(activeItem.id, patch);
            setActiveItem((prev) => (prev ? { ...prev, ...patch } : null));
          }}
          onDelete={() => {
            onDeleteGarment(activeItem.id);
            setActiveItem(null);
          }}
          onTryOn={() => {
            onSendToStudio(activeItem);
            setActiveItem(null);
          }}
        />
      )}
    </div>
  );
};

interface GarmentDetailSheetProps {
  item: GarmentItem;
  rooms: string[];
  onClose: () => void;
  onSave: (patch: Partial<GarmentItem>) => void;
  onDelete: () => void;
  onTryOn: () => void;
}

const GarmentDetailSheet: React.FC<GarmentDetailSheetProps> = ({
  item,
  rooms,
  onClose,
  onSave,
  onDelete,
  onTryOn,
}) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [category, setCategory] = useState<GarmentCategory>(item.category);
  const [roomLocation, setRoomLocation] = useState(item.roomLocation);
  const [locationNote, setLocationNote] = useState(item.locationNote);
  const [status, setStatus] = useState<GarmentStatus>(item.status);
  const [seasons, setSeasons] = useState<SeasonTag[]>(item.seasons);

  const toggleSeason = (s: SeasonTag) => {
    setSeasons((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const handleSave = () => {
    onSave({
      name: name.trim() || item.name,
      category,
      roomLocation: roomLocation.trim() || '主卧衣柜',
      locationNote: locationNote.trim(),
      status,
      seasons: seasons.length > 0 ? seasons : ['spring', 'autumn'],
      updatedAt: new Date().toISOString(),
    });
    setEditing(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141413]/45 backdrop-blur-[3px] flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[448px] bg-[#faf9f6] rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[88vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#dcd9d0] mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#efede7] text-xs font-semibold text-[#5e5c56]">
              {CATEGORY_META[item.category].label}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_META[item.status].badgeClass}`}
            >
              {STATUS_META[item.status].label}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="w-8 h-8 rounded-full bg-[#efede7] text-[#141413] flex items-center justify-center"
              title="编辑信息"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#efede7] text-[#141413] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* High-craft Preview Canvas */}
        <div className="h-52 rounded-2xl bg-[#f1efe9] flex items-center justify-center p-5 mb-4">
          <img
            src={item.imageUrl}
            alt={item.name}
            className="max-h-full max-w-full object-contain garment-shadow"
          />
        </div>

        {!editing ? (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-[#141413]">{item.name}</h3>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#5e5c56] shrink-0">
                <span
                  className="w-3 h-3 rounded-full border border-black/15"
                  style={{ backgroundColor: item.colorHex }}
                />
                {item.color}
              </span>
            </div>

            {/* Highlighted Location Card */}
            <div className="p-3.5 rounded-2xl bg-white border border-[#e7e4dc] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#141413] inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#b45309]" />
                  {item.roomLocation}
                </span>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="text-[11px] font-semibold text-[#8c8980] underline"
                >
                  修改位置
                </button>
              </div>
              <p className="text-xs text-[#5e5c56] pl-5.5">
                {item.locationNote || '暂无详细备注，点右上角可随时补充具体在哪格'}
              </p>
            </div>

            {/* One-tap Status Switch */}
            <div className="grid grid-cols-3 gap-2">
              {(['in_closet', 'laundry', 'stored'] as GarmentStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onSave({ status: st, updatedAt: new Date().toISOString() })}
                  className={`py-2 rounded-xl text-xs font-semibold border transition ${
                    item.status === st
                      ? 'bg-[#141413] text-white border-[#141413]'
                      : 'bg-white text-[#5e5c56] border-[#e7e4dc]'
                  }`}
                >
                  {STATUS_META[st].label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-[#8c8980] pt-0.5">
              <span>季节：{item.seasons.map((s) => SEASON_META[s]).join(' · ')}</span>
              <span>已穿 {item.wearCount} 次</span>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={onDelete}
                className="w-12 h-12 rounded-2xl border border-red-200 bg-white text-red-600 flex items-center justify-center shrink-0"
                title="删除单品"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTryOn}
                className="flex-1 h-12 rounded-2xl bg-[#141413] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.99]"
              >
                <Sparkles className="w-4 h-4" />
                送进试衣间搭配
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-[#5e5c56] block mb-1">单品名称</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white rounded-xl border border-[#e5e2d9] focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5e5c56] block mb-1">分类</label>
              <div className="grid grid-cols-3 gap-1.5">
                {CATEGORY_ORDER.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`py-2 rounded-xl text-xs font-semibold border ${
                      category === cat
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
                    }`}
                  >
                    {CATEGORY_META[cat].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5e5c56] block mb-1">
                存放房间与位置备注
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {rooms.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoomLocation(r)}
                    className={`px-2.5 py-1 rounded-full text-xs border ${
                      roomLocation === r
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={roomLocation}
                onChange={(e) => setRoomLocation(e.target.value)}
                placeholder="输入房间/衣柜名"
                className="w-full px-3.5 py-2 text-sm bg-white rounded-xl border border-[#e5e2d9] focus:outline-none focus:border-[#141413] mb-2"
              />
              <input
                type="text"
                value={locationNote}
                onChange={(e) => setLocationNote(e.target.value)}
                placeholder="位置备注（如：右边第二格、挂杆靠墙）"
                className="w-full px-3.5 py-2 text-sm bg-white rounded-xl border border-[#e5e2d9] focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5e5c56] block mb-1">适用季节</label>
              <div className="grid grid-cols-4 gap-2">
                {(['spring', 'summer', 'autumn', 'winter'] as SeasonTag[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSeason(s)}
                    className={`py-2 rounded-xl text-xs font-semibold border ${
                      seasons.includes(s)
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
                    }`}
                  >
                    {SEASON_META[s]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="flex-1 py-3 rounded-2xl bg-[#efede7] text-[#5e5c56] text-sm font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="flex-1 py-3 rounded-2xl bg-[#141413] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                保存修改
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
