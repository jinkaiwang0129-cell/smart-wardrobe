export type GarmentCategory =
  | 'top'
  | 'outer'
  | 'bottom'
  | 'shoes'
  | 'bag'
  | 'accessory';

export type SeasonTag = 'spring' | 'summer' | 'autumn' | 'winter';

export type GarmentStatus = 'in_closet' | 'laundry' | 'stored';

export type NavTab = 'wardrobe' | 'ingest' | 'studio' | 'outfits' | 'settings';

export interface GarmentItem {
  id: string;
  name: string;
  category: GarmentCategory;
  imageUrl: string;
  originalImageUrl?: string;
  color: string;
  colorHex: string;
  seasons: SeasonTag[];
  roomLocation: string;
  locationNote: string;
  status: GarmentStatus;
  wearCount: number;
  brand?: string;
  notes?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TempTryOnItem {
  id: string;
  name: string;
  category: GarmentCategory;
  imageUrl: string;
  color?: string;
  priceNote?: string;
}

export interface LayerAdjustment {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export type MannequinGender = 'male' | 'female';
export type MannequinBuild = 'slim' | 'standard' | 'athletic';

export interface CustomModelPhoto {
  id: string;
  label: string;
  imageUrl: string;
  createdAt: string;
}

export interface MannequinProfile {
  gender: MannequinGender;
  heightCm: number;
  build: MannequinBuild;
  /** Weight / fullness adjustment: -30 (very slim) to +35 (fuller/heavier), 0 = standard */
  weightRatio: number;
  /** Lower-body proportion percentage: 44 (longer torso) to 56 (longer legs), 50 = balanced */
  legRatio: number;
  /** Shoulder width adjustment: -20 (narrow) to +25 (broad), 0 = standard */
  shoulderRatio: number;
  customPhotoUrl?: string;
  customPhotos?: CustomModelPhoto[];
  activeCustomPhotoId?: string;
  useCustomPhoto?: boolean;
}

export type TryOnPoseId =
  | 'standing'
  | 'mirror_selfie'
  | 'pocket_casual'
  | 'walking'
  | 'cool_crouch';

export type TryOnBackgroundId =
  | 'studio'
  | 'cafe'
  | 'sunset_beach'
  | 'cream_room'
  | 'neon_street';

export type OutfitSceneTag =
  | '日常通勤'
  | '休闲出街'
  | '运动户外'
  | '约会聚会'
  | '居家松弛';

export interface OutfitRecord {
  id: string;
  name: string;
  sceneTag: OutfitSceneTag;
  itemIds: string[];
  tempItems?: TempTryOnItem[];
  previewImageUrl: string;
  renderMode: 'ai' | 'mannequin' | 'flatlay';
  modelHeightCm: number;
  modelGender: MannequinGender;
  pose: TryOnPoseId;
  background: TryOnBackgroundId;
  wearDates: string[];
  createdAt: string;
}

export type TryOnProtocol = 'auto' | 'chat_completions' | 'images_edits';

export interface AppSettings {
  supabaseUrl: string;
  supabaseAnonKey: string;
  deepseekApiBase: string;
  deepseekApiKey: string;
  deepseekModel: string;
  tryOnApiBase: string;
  tryOnApiKey: string;
  tryOnModel: string;
  tryOnProtocol: TryOnProtocol;
  tryOnResolution: '1K' | '2K';
  corsProxyUrl: string;
  customRooms: string[];
}

export interface WardrobeWorkspaceData {
  version: number;
  garments: GarmentItem[];
  outfits: OutfitRecord[];
  mannequin: MannequinProfile;
  /** Local cache mapping outfit+mannequin+scene signature -> generated image URL */
  tryOnCache?: Record<string, string>;
  updatedAt: string;
}

export const CATEGORY_META: Record<
  GarmentCategory,
  { label: string; shortLabel: string; zIndex: number }
> = {
  top: { label: '上衣', shortLabel: '上衣', zIndex: 20 },
  outer: { label: '外套', shortLabel: '外套', zIndex: 30 },
  bottom: { label: '下装', shortLabel: '下装', zIndex: 15 },
  shoes: { label: '鞋子', shortLabel: '鞋子', zIndex: 10 },
  bag: { label: '包包', shortLabel: '包包', zIndex: 35 },
  accessory: { label: '配饰', shortLabel: '配饰', zIndex: 40 },
};

export const CATEGORY_ORDER: GarmentCategory[] = [
  'top',
  'outer',
  'bottom',
  'shoes',
  'bag',
  'accessory',
];

export const SEASON_META: Record<SeasonTag, string> = {
  spring: '春',
  summer: '夏',
  autumn: '秋',
  winter: '冬',
};

export const STATUS_META: Record<
  GarmentStatus,
  { label: string; badgeClass: string }
> = {
  in_closet: { label: '在衣柜', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  laundry: { label: '待洗/晾晒', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  stored: { label: '换季收纳', badgeClass: 'bg-zinc-100 text-zinc-600 border-zinc-200' },
};

export const DEFAULT_ROOMS = [
  '主卧衣柜',
  '次卧衣柜',
  '玄关鞋柜',
  '衣帽架',
  '换季收纳箱',
  '阳台/客厅',
];

export const TRYON_POSES: Array<{ id: TryOnPoseId; label: string; promptEn: string }> = [
  {
    id: 'standing',
    label: 'A字站',
    promptEn: 'natural relaxed A-frame standing pose facing front, hands relaxed at sides',
  },
  {
    id: 'mirror_selfie',
    label: '对镜拍',
    promptEn: 'trendy mirror selfie pose holding a minimalist phone in one hand near upper chest',
  },
  {
    id: 'pocket_casual',
    label: '插兜立正',
    promptEn: 'effortless casual lookbook pose with one hand lightly tucked into trouser pocket',
  },
  {
    id: 'walking',
    label: '街拍步态',
    promptEn: 'natural mid-stride walking street-style pose captured front three-quarter view',
  },
  {
    id: 'cool_crouch',
    label: '酷感微蹲',
    promptEn: 'editorial fashion slight crouch pose showing full outfit silhouette and sneakers clearly',
  },
];

export const TRYON_BACKGROUNDS: Array<{
  id: TryOnBackgroundId;
  label: string;
  promptEn: string;
  cssBg: string;
}> = [
  {
    id: 'studio',
    label: '默认影棚',
    promptEn: 'minimalist warm light-grey seamless studio backdrop with soft natural floor shadow',
    cssBg: 'linear-gradient(180deg, #dcdcd9 0%, #e7e7e4 62%, #d5d5d1 100%)',
  },
  {
    id: 'cafe',
    label: '街角咖啡',
    promptEn: 'minimalist sunlit urban coffee shop exterior with concrete wall and soft afternoon light',
    cssBg: 'linear-gradient(180deg, #e7dfd5 0%, #efe9e0 62%, #cfc3b4 100%)',
  },
  {
    id: 'sunset_beach',
    label: '日落海边',
    promptEn: 'calm golden-hour coastal boardwalk with warm soft sunset glow and blurred ocean horizon',
    cssBg: 'linear-gradient(180deg, #ebd7c5 0%, #f3e4d5 58%, #d2c1b4 100%)',
  },
  {
    id: 'cream_room',
    label: '奶油客厅',
    promptEn: 'minimalist cream-toned modern apartment interior with soft daylight and wooden floor',
    cssBg: 'linear-gradient(180deg, #efeae2 0%, #f6f2eb 62%, #dfd6c8 100%)',
  },
  {
    id: 'neon_street',
    label: '霓虹夜街',
    promptEn: 'clean modern city street at dusk with subtle cool bokeh lights and clear outfit lighting',
    cssBg: 'linear-gradient(180deg, #272932 0%, #373a47 62%, #20222a 100%)',
  },
];

export const SCENE_TAGS: OutfitSceneTag[] = [
  '日常通勤',
  '休闲出街',
  '运动户外',
  '约会聚会',
  '居家松弛',
];

export const PRESET_TRYON_MODELS = [
  { id: 'nano-banana-3', label: 'nano-banana-3', hint: '约 ¥0.03/张 · 推荐' },
  { id: 'gpt-image-2.6-sunburst', label: 'gpt-image-2.6-sunburst', hint: '约 ¥0.03/张' },
  { id: 'gpt-image-2.6-flare', label: 'gpt-image-2.6-flare', hint: '约 ¥0.03/张' },
  { id: 'gpt-image-2', label: 'gpt-image-2', hint: '约 ¥0.03/张' },
  { id: 'gpt-image-1.5', label: 'gpt-image-1.5', hint: '经典多图融合' },
];

export const DEFAULT_MANNEQUIN: MannequinProfile = {
  gender: 'male',
  heightCm: 175,
  build: 'standard',
  weightRatio: 0,
  legRatio: 50,
  shoulderRatio: 0,
  customPhotos: [],
  activeCustomPhotoId: undefined,
  useCustomPhoto: false,
};

export const DEFAULT_SETTINGS: AppSettings = {
  supabaseUrl: 'https://juvjetkmetbkgvtjvnir.supabase.co',
  supabaseAnonKey: 'sb_publishable_xMij3MiQtoQUmP99CGpOnw_1woC7U_p',
  deepseekApiBase: 'https://api.deepseek.com',
  deepseekApiKey: '',
  deepseekModel: 'deepseek-chat',
  tryOnApiBase: '',
  tryOnApiKey: '',
  tryOnModel: 'nano-banana-3',
  tryOnProtocol: 'auto',
  tryOnResolution: '1K',
  corsProxyUrl: 'https://juvjetkmetbkgvtjvnir.supabase.co/functions/v1/ai-proxy',
  customRooms: DEFAULT_ROOMS,
};
