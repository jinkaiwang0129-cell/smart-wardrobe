import React, { useRef, useState } from 'react';
import { Camera, Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DEFAULT_MANNEQUIN,
  type CustomModelPhoto,
  type MannequinProfile,
} from '../types';
import {
  describeMannequinProportions,
  getActiveCustomPhoto,
  getNormalizedBodyParams,
  getSavedCustomPhotos,
} from '../services/mannequinSvg';
import { compressImageFile } from '../services/imageTools';

interface MannequinControlPanelProps {
  mannequin: MannequinProfile;
  onUpdateMannequin: (patch: Partial<MannequinProfile>) => void;
  onChangedVisual?: () => void;
  onToast: (msg: string) => void;
}

export const MannequinControlPanel: React.FC<MannequinControlPanelProps> = ({
  mannequin,
  onUpdateMannequin,
  onChangedVisual,
  onToast,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const photos = getSavedCustomPhotos(mannequin);
  const activePhoto = getActiveCustomPhoto(mannequin);
  const params = getNormalizedBodyParams(mannequin);
  const desc = describeMannequinProportions(mannequin);

  const handleUploadNewPhoto = async (file: File) => {
    try {
      setUploading(true);
      const compressed = await compressImageFile(file, 960, false);
      const newPhoto: CustomModelPhoto = {
        id: `mp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        label: `自传照 ${photos.length + 1}`,
        imageUrl: compressed,
        createdAt: new Date().toISOString(),
      };
      const nextPhotos = [newPhoto, ...photos].slice(0, 12);
      onUpdateMannequin({
        customPhotos: nextPhotos,
        activeCustomPhotoId: newPhoto.id,
        customPhotoUrl: newPhoto.imageUrl,
        useCustomPhoto: true,
      });
      onChangedVisual?.();
      onToast(`已保存「${newPhoto.label}」（共 ${nextPhotos.length} 张）`);
    } catch {
      onToast('照片读取失败，请重试');
    } finally {
      setUploading(false);
    }
  };

  const handleSelectPhoto = (photo: CustomModelPhoto) => {
    onUpdateMannequin({
      activeCustomPhotoId: photo.id,
      customPhotoUrl: photo.imageUrl,
      useCustomPhoto: true,
    });
    onChangedVisual?.();
  };

  const handleDeletePhoto = (photoId: string) => {
    const nextPhotos = photos.filter((p) => p.id !== photoId);
    const nextActive = nextPhotos[0];
    onUpdateMannequin({
      customPhotos: nextPhotos,
      activeCustomPhotoId: nextActive?.id,
      customPhotoUrl: nextActive?.imageUrl,
      useCustomPhoto: nextPhotos.length > 0 ? mannequin.useCustomPhoto : false,
    });
    onChangedVisual?.();
    onToast('已删除该自传照');
  };

  const handleResetProportions = () => {
    onUpdateMannequin({
      heightCm: DEFAULT_MANNEQUIN.heightCm,
      weightRatio: DEFAULT_MANNEQUIN.weightRatio,
      legRatio: DEFAULT_MANNEQUIN.legRatio,
      shoulderRatio: DEFAULT_MANNEQUIN.shoulderRatio,
      build: DEFAULT_MANNEQUIN.build,
    });
    onChangedVisual?.();
    onToast('已恢复 175cm 标准匀称比例');
  };

  return (
    <div className="space-y-3.5">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadNewPhoto(f);
          e.target.value = '';
        }}
      />

      {/* Mode Switch: 男模 | 女模 | 自传照 */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            onUpdateMannequin({ gender: 'male', useCustomPhoto: false });
            onChangedVisual?.();
          }}
          className={`py-2 rounded-2xl text-xs font-bold border transition ${
            mannequin.gender === 'male' && !mannequin.useCustomPhoto
              ? 'bg-[#141413] text-white border-[#141413]'
              : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
          }`}
        >
          男模假人
        </button>
        <button
          type="button"
          onClick={() => {
            onUpdateMannequin({ gender: 'female', useCustomPhoto: false });
            onChangedVisual?.();
          }}
          className={`py-2 rounded-2xl text-xs font-bold border transition ${
            mannequin.gender === 'female' && !mannequin.useCustomPhoto
              ? 'bg-[#141413] text-white border-[#141413]'
              : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
          }`}
        >
          女模假人
        </button>
        <button
          type="button"
          onClick={() => {
            if (photos.length === 0) {
              fileRef.current?.click();
            } else {
              onUpdateMannequin({ useCustomPhoto: true });
              onChangedVisual?.();
            }
          }}
          className={`py-2 rounded-2xl text-xs font-bold border inline-flex items-center justify-center gap-1 transition ${
            mannequin.useCustomPhoto
              ? 'bg-[#141413] text-white border-[#141413]'
              : 'bg-white text-[#5e5c56] border-[#e5e2d9]'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          自传照{photos.length > 0 ? `(${photos.length})` : ''}
        </button>
      </div>

      {/* Saved Custom Photos Gallery (Always easy to access when in custom photo mode OR has photos) */}
      {mannequin.useCustomPhoto && (
        <div className="p-3 rounded-2xl bg-white border border-[#e7e4dc] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#141413]">
              已保存的自传照（{photos.length}/12）
            </span>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-1 rounded-full bg-[#141413] text-white text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              {uploading ? '上传中...' : '新增一张'}
            </button>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
            {photos.map((photo) => {
              const isSelected = activePhoto?.id === photo.id;
              return (
                <div
                  key={photo.id}
                  onClick={() => handleSelectPhoto(photo)}
                  className={`relative shrink-0 w-[76px] rounded-xl overflow-hidden border-2 cursor-pointer transition ${
                    isSelected ? 'border-[#141413] shadow-xs' : 'border-[#eae7df]'
                  }`}
                >
                  <div className="aspect-[3/4] bg-[#f2f0ea]">
                    <img
                      src={photo.imageUrl}
                      alt={photo.label}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {isSelected && (
                    <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-[#141413] text-white flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeletePhoto(photo.id);
                    }}
                    title="删除这张照片"
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-red-600"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                  <div className="px-1.5 py-1 bg-white text-[10px] font-medium text-[#141413] truncate text-center">
                    {photo.label}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="shrink-0 w-[76px] aspect-[3/4] rounded-xl border border-dashed border-[#c9c5b9] bg-[#f7f6f2] flex flex-col items-center justify-center gap-1 text-[#5e5c56] text-[10px] font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>上传照片</span>
            </button>
          </div>
          <p className="text-[11px] text-[#8c8980]">
            建议上传几张不同角度的清晰全身照，会自动保存在本地，随时点选切换试穿。
          </p>
        </div>
      )}

      {/* Body Proportion Sliders (Real-time mannequin deformation + AI prompt calibration!) */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#e7e4dc] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#141413]">
            {mannequin.useCustomPhoto ? '参考身材参数（辅助 AI 把握衣长）' : '假人身材精调（拖动实时变形）'}
          </span>
          <button
            type="button"
            onClick={handleResetProportions}
            className="text-[11px] font-semibold text-[#8c8980] hover:text-[#141413] inline-flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            恢复标准
          </button>
        </div>

        {/* 1. Height */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-[#5e5c56] font-medium">身高</span>
            <span className="font-bold text-[#141413]">{params.heightCm} cm</span>
          </div>
          <input
            type="range"
            min={155}
            max={200}
            step={1}
            value={params.heightCm}
            onChange={(e) => {
              onUpdateMannequin({ heightCm: Number(e.target.value) });
              onChangedVisual?.();
            }}
            className="w-full accent-[#141413]"
          />
        </div>

        {/* 2. Weight / Fullness */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-[#5e5c56] font-medium">胖瘦 / 围度</span>
            <span className="font-bold text-[#141413]">
              {desc.zhWeightLabel} ({params.weightRatio > 0 ? `+${params.weightRatio}` : params.weightRatio})
            </span>
          </div>
          <input
            type="range"
            min={-30}
            max={35}
            step={1}
            value={params.weightRatio}
            onChange={(e) => {
              const val = Number(e.target.value);
              const build = val <= -10 ? 'slim' : val >= 12 ? 'athletic' : 'standard';
              onUpdateMannequin({ weightRatio: val, build });
              onChangedVisual?.();
            }}
            className="w-full accent-[#141413]"
          />
          <div className="flex justify-between text-[10px] text-[#939087]">
            <span>清瘦</span>
            <span>匀称</span>
            <span>微胖/壮实</span>
          </div>
        </div>

        {/* 3. Upper / Lower Body Split */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-[#5e5c56] font-medium">上下半身比例</span>
            <span className="font-bold text-[#141413]">
              上 {100 - params.legRatio}% · 下 {params.legRatio}% ({desc.zhLegLabel})
            </span>
          </div>
          <input
            type="range"
            min={44}
            max={56}
            step={1}
            value={params.legRatio}
            onChange={(e) => {
              onUpdateMannequin({ legRatio: Number(e.target.value) });
              onChangedVisual?.();
            }}
            className="w-full accent-[#141413]"
          />
          <div className="flex justify-between text-[10px] text-[#939087]">
            <span>上身偏长</span>
            <span>五五均衡</span>
            <span>下身修长</span>
          </div>
        </div>

        {/* 4. Shoulder Width */}
        {!mannequin.useCustomPhoto && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-[#5e5c56] font-medium">肩宽</span>
              <span className="font-bold text-[#141413]">{desc.zhShoulderLabel}</span>
            </div>
            <input
              type="range"
              min={-20}
              max={25}
              step={1}
              value={params.shoulderRatio}
              onChange={(e) => {
                onUpdateMannequin({ shoulderRatio: Number(e.target.value) });
                onChangedVisual?.();
              }}
              className="w-full accent-[#141413]"
            />
            <div className="flex justify-between text-[10px] text-[#939087]">
              <span>窄肩</span>
              <span>标准</span>
              <span>宽肩</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
