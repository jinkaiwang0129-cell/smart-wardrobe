import {
  CATEGORY_META,
  TRYON_BACKGROUNDS,
  TRYON_POSES,
  type AppSettings,
  type GarmentCategory,
  type GarmentItem,
  type MannequinProfile,
  type SeasonTag,
  type TryOnBackgroundId,
  type TryOnPoseId,
} from '../types';
import {
  compressDataUrl,
  dataUrlToBlob,
  renderTryOnReferenceBoard,
  type StudioGarmentSlot,
} from './imageTools';
import {
  describeMannequinProportions,
  getActiveCustomPhoto,
  getActiveMannequinImageUrl,
} from './mannequinSvg';

function normalizeBaseUrl(base: string): string {
  const trimmed = base.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.endsWith('/v1') ? trimmed : `${trimmed}/v1`;
}

function isLocalRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return (
    host === '127.0.0.1' ||
    host === 'localhost' ||
    host === '0.0.0.0' ||
    /^192\.168\./.test(host) ||
    /^10\./.test(host)
  );
}

/**
 * Transparently routes API requests through:
 * 1) User's configured cloud CORS proxy (`corsProxyUrl`), OR
 * 2) Built-in local server `/__proxy` when running locally (zero CORS issues!), OR
 * 3) Direct browser fetch as fallback.
 */
async function relayFetch(
  targetUrl: string,
  init: RequestInit,
  corsProxyUrl?: string
): Promise<Response> {
  const customProxy = corsProxyUrl?.trim();
  const isLocal = isLocalRuntime();
  // When running locally, prefer built-in zero-latency local proxy first;
  // when hosted online (GitHub Pages), use configured cloud CORS proxy (Supabase Edge Function).
  const proxyEndpoint = isLocal ? '/__proxy' : customProxy || '';

  if (proxyEndpoint) {
    const headers = new Headers(init.headers);
    headers.set('X-Proxy-Target', targetUrl);
    try {
      const res = await fetch(proxyEndpoint, {
        ...init,
        headers,
      });
      if (isLocal && res.status === 404) {
        if (customProxy) {
          return fetch(customProxy, { ...init, headers });
        }
        return fetch(targetUrl, init);
      }
      return res;
    } catch {
      if (!isLocal && customProxy) {
        throw new Error(`云端跨域代理不可达 (${customProxy})`);
      }
      return fetch(targetUrl, init);
    }
  }

  return fetch(targetUrl, init);
}

export interface AutoTagResult {
  name: string;
  category: GarmentCategory;
  color: string;
  seasons: SeasonTag[];
  styleNote?: string;
}

/**
 * Calls DeepSeek API (supports vision models like deepseek-flash or text fallback)
 * to auto-identify garment name, category, color, and suitable seasons.
 */
export async function analyzeGarmentWithDeepSeek(
  settings: AppSettings,
  imageDataUrl: string
): Promise<AutoTagResult> {
  if (!settings.deepseekApiKey.trim()) {
    throw new Error('请先在「我的 → DeepSeek API」填入 API Key');
  }
  const base = normalizeBaseUrl(settings.deepseekApiBase || 'https://api.deepseek.com');
  const compressed = await compressDataUrl(imageDataUrl, 512, false);

  const systemPrompt =
    '你是专业服装整理师。请识别图片中的单品，严格返回纯 JSON（不要 markdown 代码块），字段：' +
    '{"name":"简洁中文名称(8字内)","category":"top|outer|bottom|shoes|bag|accessory","color":"颜色中文名","seasons":["spring","summer","autumn","winter"],"styleNote":"一句话材质或版型特点"}';

  const body = {
    model: settings.deepseekModel || 'deepseek-chat',
    temperature: 0.2,
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          { type: 'text', text: '请识别这件单品并返回 JSON。' },
          { type: 'image_url', image_url: { url: compressed } },
        ],
      },
    ],
  };

  const res = await relayFetch(
    `${base}/chat/completions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.deepseekApiKey.trim()}`,
      },
      body: JSON.stringify(body),
    },
    settings.corsProxyUrl
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 400 && /image|vision|multimodal/i.test(errText)) {
      throw new Error(
        `当前模型 (${settings.deepseekModel}) 不支持看图，请在「我的」里切换为支持视觉的模型（如 deepseek-flash）或手动填写信息。`
      );
    }
    throw new Error(`DeepSeek 接口返回 ${res.status}: ${errText.slice(0, 140)}`);
  }

  const json = await res.json();
  const content: string = json?.choices?.[0]?.message?.content ?? '';
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('AI 未返回有效 JSON 格式');
  }
  const parsed = JSON.parse(match[0]) as Partial<AutoTagResult>;
  const validCategories: GarmentCategory[] = [
    'top',
    'outer',
    'bottom',
    'shoes',
    'bag',
    'accessory',
  ];
  const validSeasons: SeasonTag[] = ['spring', 'summer', 'autumn', 'winter'];
  const seasons = Array.isArray(parsed.seasons)
    ? parsed.seasons.filter((s): s is SeasonTag => validSeasons.includes(s as SeasonTag))
    : (['spring', 'autumn'] as SeasonTag[]);

  return {
    name: parsed.name?.trim() || '新单品',
    category: validCategories.includes(parsed.category as GarmentCategory)
      ? (parsed.category as GarmentCategory)
      : 'top',
    color: parsed.color?.trim() || '经典色',
    seasons: seasons.length > 0 ? seasons : ['spring', 'autumn'],
    styleNote: parsed.styleNote,
  };
}

export interface OutfitSuggestion {
  title: string;
  reason: string;
  itemIds: string[];
}

/**
 * DeepSeek "灵感搭": picks cohesive outfits from user's real wardrobe items.
 */
export async function generateInspirationOutfits(
  settings: AppSettings,
  garments: GarmentItem[],
  scenePrompt: string,
  mannequin: MannequinProfile
): Promise<OutfitSuggestion[]> {
  if (garments.length < 2) {
    throw new Error('衣柜里至少需要 2 件单品才能推荐搭配');
  }

  // Fallback smart local pairing when DeepSeek Key is not configured yet
  if (!settings.deepseekApiKey.trim()) {
    return buildLocalFallbackSuggestions(garments);
  }

  const base = normalizeBaseUrl(settings.deepseekApiBase || 'https://api.deepseek.com');
  const catalog = garments.map((g) => ({
    id: g.id,
    name: g.name,
    category: CATEGORY_META[g.category].label,
    color: g.color,
    seasons: g.seasons,
    room: g.roomLocation,
  }));

  const res = await relayFetch(
    `${base}/chat/completions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.deepseekApiKey.trim()}`,
      },
      body: JSON.stringify({
        model: settings.deepseekModel || 'deepseek-chat',
        temperature: 0.7,
        messages: [
          {
            role: 'system',
            content:
              '你是个人男装/日常穿搭造型师。严格根据用户提供的衣柜清单 ID 推荐 2~3 套真实可穿的搭配（不要编造不存在的 ID）。' +
              '返回纯 JSON 数组：[{"title":"搭配名","reason":"一句话配色与比例建议","itemIds":["id1","id2"]}]',
          },
          {
            role: 'user',
            content: `模特身高 ${mannequin.heightCm}cm (${mannequin.gender === 'male' ? '男' : '女'})，目标场景：${scenePrompt}。\n现有衣柜：${JSON.stringify(catalog)}`,
          },
        ],
      }),
    },
    settings.corsProxyUrl
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`灵感搭请求失败 (${res.status}): ${errText.slice(0, 120)}`);
  }

  const json = await res.json();
  const content: string = json?.choices?.[0]?.message?.content ?? '';
  const match = content.match(/\[[\s\S]*\]/);
  if (!match) return buildLocalFallbackSuggestions(garments);

  const raw = JSON.parse(match[0]) as OutfitSuggestion[];
  const validSet = new Set(garments.map((g) => g.id));
  return raw
    .map((s) => ({
      title: s.title || '推荐穿搭',
      reason: s.reason || '配色协调，比例利落',
      itemIds: (s.itemIds || []).filter((id) => validSet.has(id)),
    }))
    .filter((s) => s.itemIds.length > 0);
}

function buildLocalFallbackSuggestions(garments: GarmentItem[]): OutfitSuggestion[] {
  const byCat = (c: GarmentCategory) => garments.filter((g) => g.category === c);
  const tops = byCat('top');
  const outers = byCat('outer');
  const bottoms = byCat('bottom');
  const shoes = byCat('shoes');
  const bags = byCat('bag');

  const pick = <T,>(arr: T[], idx: number): T | undefined =>
    arr.length ? arr[idx % arr.length] : undefined;

  const sets: OutfitSuggestion[] = [];
  for (let i = 0; i < 3; i++) {
    const ids = [
      pick(outers, i)?.id,
      pick(tops, i)?.id,
      pick(bottoms, i)?.id,
      pick(shoes, i)?.id,
      i === 0 ? pick(bags, 0)?.id : undefined,
    ].filter((x): x is string => Boolean(x));

    if (ids.length >= 2) {
      sets.push({
        title: ['松弛通勤组合', '街头层次叠穿', '极简干净日常'][i],
        reason: '基于衣柜单品智能拼组（配置 DeepSeek API 后可按季节/身材给出专业点评）',
        itemIds: ids,
      });
    }
  }
  return sets;
}

/**
 * Builds the detailed virtual try-on prompt used for both API calls and 0-cost export bundles.
 */
export function buildTryOnPrompt(params: {
  mannequin: MannequinProfile;
  items: StudioGarmentSlot[];
  poseId: TryOnPoseId;
  bgId: TryOnBackgroundId;
}): string {
  const pose = TRYON_POSES.find((p) => p.id === params.poseId) ?? TRYON_POSES[0];
  const bg = TRYON_BACKGROUNDS.find((b) => b.id === params.bgId) ?? TRYON_BACKGROUNDS[0];
  const genderEn = params.mannequin.gender === 'male' ? 'male' : 'female';
  const prop = describeMannequinProportions(params.mannequin);
  const activePhoto = params.mannequin.useCustomPhoto ? getActiveCustomPhoto(params.mannequin) : null;

  const garmentLines = params.items
    .map((item, idx) => `${idx + 1}. [${CATEGORY_META[item.category].label}] ${item.name}`)
    .join('\n');

  const subjectDesc = activePhoto
    ? `the exact person shown in the first reference image (${prop.enPromptDesc}), preserving their real face, hairstyle, skin tone, and body build faithfully`
    : `a clean, minimalist pure-white sculptural faceless boutique ${genderEn} mannequin (smooth white matte egg-shaped head with no facial features, articulated mannequin hands, strictly matching these body proportions: ${prop.enPromptDesc})`;

  return [
    `Create a photorealistic full-body fashion lookbook photograph of ${subjectDesc}.`,
    `Dress the model accurately in ALL of the following provided garment reference images:`,
    garmentLines,
    `Pose: ${pose.promptEn}.`,
    `Scene & lighting: ${bg.promptEn}, crisp commercial fashion photography lighting, full body from head to shoes clearly visible in frame.`,
    `Strict fidelity rules: faithfully preserve the exact color, fabric texture, silhouette, garment drape and fit for a ${prop.enPromptDesc} body shape (accurately showing how jacket/shirt hem and pants length sit on this exact torso-to-leg ratio and build). Natural cloth folds and layering. No extra text, no watermarks, no split collage.`,
  ].join('\n');
}

/**
 * Calls user's OpenAI-compatible relay/provider (e.g. nano-banana-3, gpt-image-2.6-sunburst,
 * gpt-image-2, gpt-image-1.5) with multi-image try-on support.
 * Automatically handles both `/v1/images/edits` and `/v1/chat/completions` relay styles!
 */
export async function generateAiTryOn(params: {
  settings: AppSettings;
  mannequin: MannequinProfile;
  items: StudioGarmentSlot[];
  poseId: TryOnPoseId;
  bgId: TryOnBackgroundId;
  onStatus?: (msg: string) => void;
}): Promise<string> {
  const { settings, mannequin, items, poseId, bgId, onStatus } = params;
  if (!settings.tryOnApiBase.trim() || !settings.tryOnApiKey.trim()) {
    throw new Error('请先在「我的 → 中转站生图配置」填入 API Base 和 API Key');
  }
  if (items.length === 0) {
    throw new Error('请先至少选择一件单品再试穿');
  }

  const base = normalizeBaseUrl(settings.tryOnApiBase);
  const model = settings.tryOnModel.trim() || 'nano-banana-3';
  const prompt = buildTryOnPrompt({ mannequin, items, poseId, bgId });

  onStatus?.(`正在准备 ${mannequin.heightCm}cm 模特与单品参考图...`);
  const mannequinRaw = getActiveMannequinImageUrl(mannequin);
  const mannequinPng = await compressDataUrl(mannequinRaw, 896, false);
  const garmentPngs = await Promise.all(
    items.map((item) => compressDataUrl(item.imageUrl, 896, true))
  );
  const allImages = [mannequinPng, ...garmentPngs];

  const isNanoBanana = /nano|banana|gemini/i.test(model);
  const tryOrder: Array<'chat_completions' | 'images_edits'> =
    settings.tryOnProtocol === 'chat_completions'
      ? ['chat_completions']
      : settings.tryOnProtocol === 'images_edits'
        ? ['images_edits']
        : isNanoBanana
          ? ['chat_completions', 'images_edits']
          : ['images_edits', 'chat_completions'];

  let lastError: Error | null = null;

  for (const protocol of tryOrder) {
    try {
      if (protocol === 'images_edits') {
        onStatus?.(`正在调用 ${model}（/images/edits 协议）生成试穿效果...`);
        return await callImagesEditsEndpoint(
          base,
          settings.tryOnApiKey.trim(),
          model,
          prompt,
          allImages,
          settings.corsProxyUrl
        );
      } else {
        onStatus?.(`正在调用 ${model}（/chat/completions 多图协议）生成试穿效果...`);
        return await callChatImageEndpoint(
          base,
          settings.tryOnApiKey.trim(),
          model,
          prompt,
          allImages,
          settings.corsProxyUrl
        );
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      // If auto mode has a second protocol, silently fall back
      if (tryOrder.length > 1) {
        onStatus?.(`切换兼容协议重试 ${model}...`);
      }
    }
  }

  throw lastError ?? new Error('AI 试穿生图失败，请检查中转站地址、Key 与模型名');
}

/**
 * Optional ¥0.03 AI Garment Studio Normalization:
 * Turns a wrinkled casual bedroom photo into a clean flat-lay / hanger e-commerce studio photo!
 */
export async function normalizeGarmentPhotoWithAI(
  settings: AppSettings,
  imageDataUrl: string
): Promise<string> {
  if (!settings.tryOnApiBase.trim() || !settings.tryOnApiKey.trim()) {
    throw new Error('请先在「我的 → 中转站生图配置」填入 API Base 和 API Key');
  }
  const base = normalizeBaseUrl(settings.tryOnApiBase);
  const model = settings.tryOnModel.trim() || 'nano-banana-3';
  const compressed = await compressDataUrl(imageDataUrl, 896, false);

  const prompt =
    'Transform this clothing/shoe/bag photo into a clean, front-facing, evenly lit, freshly steamed e-commerce studio product photo centered on a pure solid white background (#FFFFFF). ' +
    'Preserve the exact original design, fabric color, pattern, buttons, zippers, and details with 100% accuracy. Remove all clutter, hands, shadows, and messy background.';

  const isNanoBanana = /nano|banana|gemini/i.test(model);
  const order: Array<'chat_completions' | 'images_edits'> =
    settings.tryOnProtocol === 'chat_completions'
      ? ['chat_completions']
      : settings.tryOnProtocol === 'images_edits'
        ? ['images_edits']
        : isNanoBanana
          ? ['chat_completions', 'images_edits']
          : ['images_edits', 'chat_completions'];

  let lastErr: Error | null = null;
  for (const proto of order) {
    try {
      if (proto === 'images_edits') {
        return await callImagesEditsEndpoint(
          base,
          settings.tryOnApiKey.trim(),
          model,
          prompt,
          [compressed],
          settings.corsProxyUrl
        );
      }
      return await callChatImageEndpoint(
        base,
        settings.tryOnApiKey.trim(),
        model,
        prompt,
        [compressed],
        settings.corsProxyUrl
      );
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
    }
  }
  throw lastErr ?? new Error('AI 商品图标准化失败');
}

async function callImagesEditsEndpoint(
  base: string,
  apiKey: string,
  model: string,
  prompt: string,
  imageDataUrls: string[],
  corsProxyUrl?: string
): Promise<string> {
  const form = new FormData();
  form.append('model', model);
  form.append('prompt', prompt);
  form.append('size', '1024x1536');

  for (let i = 0; i < imageDataUrls.length; i++) {
    const blob = await dataUrlToBlob(imageDataUrls[i]);
    // OpenAI multi-image edits uses `image[]` (single uses `image`)
    form.append(imageDataUrls.length > 1 ? 'image[]' : 'image', blob, `ref_${i}.png`);
  }

  const res = await relayFetch(
    `${base}/images/edits`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
    },
    corsProxyUrl
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`/images/edits ${res.status}: ${errText.slice(0, 160)}`);
  }

  const json = await res.json();
  const extracted = extractImageFromApiResponse(json);
  if (!extracted) {
    throw new Error('/images/edits 返回成功但未解析到图片地址');
  }
  return extracted;
}

async function callChatImageEndpoint(
  base: string,
  apiKey: string,
  model: string,
  prompt: string,
  imageDataUrls: string[],
  corsProxyUrl?: string
): Promise<string> {
  const contentParts: Array<Record<string, unknown>> = [
    { type: 'text', text: prompt },
    ...imageDataUrls.map((url) => ({
      type: 'image_url',
      image_url: { url },
    })),
  ];

  const res = await relayFetch(
    `${base}/chat/completions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: contentParts }],
        modalities: ['image', 'text'],
      }),
    },
    corsProxyUrl
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`/chat/completions ${res.status}: ${errText.slice(0, 160)}`);
  }

  const json = await res.json();
  const extracted = extractImageFromApiResponse(json);
  if (!extracted) {
    throw new Error('模型已返回回复但未包含生成的图片，请尝试切换接口协议');
  }
  return extracted;
}

/**
 * Extracts generated image (base64 data URL or HTTP URL) from all common relay response shapes:
 * - OpenAI images API: data[0].b64_json / data[0].url
 * - OpenRouter / Gemini relay chat: choices[0].message.images[0].image_url.url
 * - Markdown image in chat content: ![img](https://...) or ![img](data:image/...)
 * - Raw data URL or direct image URL in content
 */
function extractImageFromApiResponse(json: Record<string, unknown>): string | null {
  // 1. Standard /images/edits or /images/generations response
  const dataArr = json.data as Array<{ b64_json?: string; url?: string }> | undefined;
  if (Array.isArray(dataArr) && dataArr.length > 0) {
    if (dataArr[0].b64_json) {
      return dataArr[0].b64_json.startsWith('data:')
        ? dataArr[0].b64_json
        : `data:image/png;base64,${dataArr[0].b64_json}`;
    }
    if (dataArr[0].url) return dataArr[0].url;
  }

  // 2. Chat completions message
  const choices = json.choices as
    | Array<{
        message?: {
          content?: string | Array<Record<string, unknown>>;
          images?: Array<{ image_url?: { url?: string }; url?: string; b64_json?: string }>;
        };
      }>
    | undefined;
  const msg = choices?.[0]?.message;
  if (!msg) return null;

  if (Array.isArray(msg.images) && msg.images.length > 0) {
    const first = msg.images[0];
    if (first.image_url?.url) return first.image_url.url;
    if (first.url) return first.url;
    if (first.b64_json) return `data:image/png;base64,${first.b64_json}`;
  }

  if (Array.isArray(msg.content)) {
    for (const part of msg.content) {
      const imgObj = part.image_url as { url?: string } | undefined;
      if (imgObj?.url) return imgObj.url;
      if (typeof part.b64_json === 'string') return `data:image/png;base64,${part.b64_json}`;
      if (typeof part.text === 'string') {
        const found = extractImageFromText(part.text);
        if (found) return found;
      }
    }
  }

  if (typeof msg.content === 'string') {
    return extractImageFromText(msg.content);
  }

  return null;
}

function extractImageFromText(text: string): string | null {
  const mdMatch = text.match(/!\[[^\]]*\]\((data:image\/[^)\s]+|https?:\/\/[^)\s]+)\)/i);
  if (mdMatch?.[1]) return mdMatch[1];

  const dataUriMatch = text.match(/(data:image\/[a-zA-Z+]+;base64,[A-Za-z0-9+/=]+)/);
  if (dataUriMatch?.[1]) return dataUriMatch[1];

  const urlMatch = text.match(/(https?:\/\/[^\s"'<>)]+\.(?:png|jpg|jpeg|webp)(?:\?[^\s"'<>)]*)?)/i);
  if (urlMatch?.[1]) return urlMatch[1];

  const anyHttps = text.match(/(https?:\/\/[^\s"'<>)]+)/i);
  if (anyHttps?.[1] && /image|img|file|oss|cdn|blob|storage/i.test(anyHttps[1])) {
    return anyHttps[1];
  }
  return null;
}

export async function fetchRelayModels(
  apiBase: string,
  apiKey: string,
  corsProxyUrl?: string
): Promise<string[]> {
  const base = normalizeBaseUrl(apiBase);
  if (!base || !apiKey.trim()) {
    throw new Error('请先填写 API Base 和 API Key');
  }
  const res = await relayFetch(
    `${base}/models`,
    {
      headers: { Authorization: `Bearer ${apiKey.trim()}` },
    },
    corsProxyUrl
  );
  if (!res.ok) {
    throw new Error(`拉取模型列表失败 (${res.status})`);
  }
  const json = (await res.json()) as { data?: Array<{ id?: string }> };
  const ids = (json.data ?? [])
    .map((m) => m.id?.trim() || '')
    .filter(Boolean);

  // Rank image-capable models first so user finds try-on models immediately
  const isImageLike = (id: string) =>
    /image|banana|flux|dall|ideogram|seedream|kolors|imagen|kontext|recraft|midjourney|mj|vton|wanx|qwen-image/i.test(
      id
    );

  return Array.from(new Set(ids)).sort((a, b) => {
    const ai = isImageLike(a) ? 0 : 1;
    const bi = isImageLike(b) ? 0 : 1;
    if (ai !== bi) return ai - bi;
    return a.localeCompare(b);
  });
}

export async function testRelayConnection(
  apiBase: string,
  apiKey: string,
  corsProxyUrl?: string
): Promise<{ ok: boolean; message: string }> {
  const base = normalizeBaseUrl(apiBase);
  if (!base || !apiKey.trim()) {
    return { ok: false, message: '请先填写 API Base 和 API Key' };
  }
  try {
    const res = await relayFetch(
      `${base}/models`,
      {
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
      },
      corsProxyUrl
    );
    if (res.ok) {
      return { ok: true, message: '连接成功！中转站接口已打通' };
    }
    const text = await res.text().catch(() => '');
    return {
      ok: false,
      message: `接口返回 ${res.status}：${text.slice(0, 90) || '请检查 API Key 或地址'}`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `无法连接：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export { renderTryOnReferenceBoard };
