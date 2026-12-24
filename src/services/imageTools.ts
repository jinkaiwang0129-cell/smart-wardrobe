import {
  CATEGORY_META,
  type GarmentCategory,
  type GarmentItem,
  type LayerAdjustment,
  type MannequinProfile,
  type TempTryOnItem,
} from '../types';
import { getActiveMannequinImageUrl, getMannequinGeometry } from './mannequinSvg';

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

export function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * Resizes and compresses an uploaded image while preserving alpha transparency (PNG)
 * or using JPEG when opaque to keep storage lightweight.
 */
export async function compressImageFile(
  file: File | Blob,
  maxSide = 1024,
  preserveAlpha = true
): Promise<string> {
  const src = await fileToDataUrl(file);
  return compressDataUrl(src, maxSide, preserveAlpha);
}

export async function compressDataUrl(
  src: string,
  maxSide = 1024,
  preserveAlpha = true
): Promise<string> {
  const img = await loadImageElement(src);
  const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * ratio));
  const height = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;

  if (!preserveAlpha) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);

  if (preserveAlpha) {
    return canvas.toDataURL('image/png');
  }
  return canvas.toDataURL('image/jpeg', 0.88);
}

/**
 * Fast zero-dependency light-background removal (great for e-commerce white/studio shots).
 */
export async function quickWhiteBgCutout(src: string, tolerance = 32): Promise<string> {
  const img = await loadImageElement(src);
  const maxSide = 900;
  const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * ratio));
  const h = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;

  // Sample average corner background color
  const samples = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const [x, y] of samples) {
    const idx = (y * w + x) * 4;
    bgR += d[idx];
    bgG += d[idx + 1];
    bgB += d[idx + 2];
  }
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  // Flood-fill from borders so white prints inside garments are preserved!
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBg = (idx4: number) => {
    const dr = d[idx4] - bgR;
    const dg = d[idx4 + 1] - bgG;
    const db = d[idx4 + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db) <= tolerance;
  };

  const pushIfBg = (x: number, y: number) => {
    const pos = y * w + x;
    if (visited[pos]) return;
    if (isBg(pos * 4)) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const x = pos % w;
    const y = (pos - x) / w;
    d[pos * 4 + 3] = 0;
    if (x > 0) pushIfBg(x - 1, y);
    if (x < w - 1) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y < h - 1) pushIfBg(x, y + 1);
  }

  ctx.putImageData(imageData, 0, 0);
  return trimTransparentCanvas(canvas);
}

/**
 * Browser-side AI background removal powered by @imgly/background-removal (WASM/ONNX).
 * Lazy-loaded so initial page bundle stays super fast.
 */
export async function aiLocalCutout(
  src: string,
  onProgress?: (label: string) => void
): Promise<string> {
  onProgress?.('正在加载浏览器端免费 AI 抠图引擎...');
  const { removeBackground } = await import('@imgly/background-removal');
  const blob = await dataUrlToBlob(src);
  onProgress?.('正在智能识别衣物边缘并去背景...');
  const resultBlob = await removeBackground(blob, {
    output: { format: 'image/png', quality: 0.9 },
    progress: (key: string, current: number, total: number) => {
      if (total > 0) {
        const pct = Math.min(99, Math.round((current / total) * 100));
        onProgress?.(
          key.includes('fetch')
            ? `首次加载抠图模型 (${pct}%)...`
            : `智能去背景处理中 (${pct}%)...`
        );
      }
    },
  });
  const dataUrl = await fileToDataUrl(resultBlob);
  const img = await loadImageElement(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0);
  return trimTransparentCanvas(canvas);
}

/**
 * Crops excess transparent padding around a cutout garment so closet & mannequin sizing stay crisp.
 */
function trimTransparentCanvas(canvas: HTMLCanvasElement): string {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas.toDataURL('image/png');
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 20) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) return canvas.toDataURL('image/png');
  const pad = 12;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + pad * 2);

  const out = document.createElement('canvas');
  out.width = Math.max(1, sw);
  out.height = Math.max(1, sh);
  const outCtx = out.getContext('2d');
  if (!outCtx) return canvas.toDataURL('image/png');
  outCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return out.toDataURL('image/png');
}

/**
 * Extracts dominant color name & hex from the central opaque region of a garment image.
 */
export async function extractDominantColor(
  src: string
): Promise<{ color: string; colorHex: string }> {
  try {
    const img = await loadImageElement(src);
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { color: '经典灰', colorHex: '#71717a' };
    ctx.drawImage(img, 0, 0, 48, 48);
    const d = ctx.getImageData(0, 0, 48, 48).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let y = 10; y < 38; y++) {
      for (let x = 10; x < 38; x++) {
        const i = (y * 48 + x) * 4;
        if (d[i + 3] > 180) {
          r += d[i];
          g += d[i + 1];
          b += d[i + 2];
          count++;
        }
      }
    }
    if (count === 0) return { color: '经典灰', colorHex: '#71717a' };
    r = Math.round(r / count);
    g = Math.round(g / count);
    b = Math.round(b / count);
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    return { color: nearestChineseColorName(r, g, b), colorHex: hex };
  } catch {
    return { color: '经典灰', colorHex: '#71717a' };
  }
}

function nearestChineseColorName(r: number, g: number, b: number): string {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs((2 * l) / 255 - 1) || 1);

  if (l > 230 && sat < 35) return '纯白色';
  if (l < 42) return '炭黑色';
  if (sat < 26) {
    if (l > 175) return '浅灰色';
    if (l > 105) return '中灰色';
    return '深灰色';
  }
  if (r > 195 && g > 175 && b > 140) return '米白色';
  if (r > g && r > b) {
    if (g > 130 && b < 110) return '卡其棕';
    if (l < 115) return '酒红/深咖';
    return '红色系';
  }
  if (g >= r && g >= b) return l < 115 ? '森林绿' : '浅绿色';
  if (b >= r && b >= g) return l < 115 ? '藏青蓝' : '复古蓝';
  return '拼色';
}

export interface StudioGarmentSlot {
  id: string;
  name: string;
  category: GarmentCategory;
  imageUrl: string;
  isTemp?: boolean;
}

/**
 * Generates a PNG snapshot of the 2D Mannequin + layered garments OR Flatlay collage
 * so users can save to album/outfits even without calling paid AI APIs.
 */
export async function renderStudioSnapshot(params: {
  mode: 'mannequin' | 'flatlay';
  mannequin: MannequinProfile;
  items: StudioGarmentSlot[];
  adjustments: Record<string, LayerAdjustment>;
  bgGradient: [string, string];
}): Promise<string> {
  const w = 720;
  const h = 960;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, params.bgGradient[0]);
  grad.addColorStop(1, params.bgGradient[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (params.mode === 'mannequin') {
    const mannequinSrc = getActiveMannequinImageUrl(params.mannequin);
    try {
      const mImg = await loadImageElement(mannequinSrc);
      const scale = Math.min((w * 0.72) / mImg.width, (h * 0.88) / mImg.height);
      const dw = mImg.width * scale;
      const dh = mImg.height * scale;
      ctx.drawImage(mImg, (w - dw) / 2, (h - dh) / 2 + 12, dw, dh);
    } catch {
      // ignore mannequin load issue
    }

    const geom = getMannequinGeometry(params.mannequin);
    const ordered = [...params.items].sort(
      (a, b) => CATEGORY_META[a.category].zIndex - CATEGORY_META[b.category].zIndex
    );

    for (const item of ordered) {
      try {
        const img = await loadImageElement(item.imageUrl);
        const adj = params.adjustments[item.category] ?? { scale: 1, offsetX: 0, offsetY: 0 };
        const box = getSlotCanvasRect(item.category, w, h, geom);
        const fit = Math.min(box.w / img.width, box.h / img.height) * adj.scale;
        const dw = img.width * fit;
        const dh = img.height * fit;
        const dx = box.cx - dw / 2 + adj.offsetX * 2.2;
        const dy = box.cy - dh / 2 + adj.offsetY * 2.2;
        ctx.save();
        ctx.shadowColor = 'rgba(24,24,27,0.18)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 8;
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
      } catch {
        // skip broken image
      }
    }
  } else {
    // Clean editorial flatlay grid
    const positions: Record<GarmentCategory, { x: number; y: number; maxW: number; maxH: number }> = {
      outer: { x: 240, y: 260, maxW: 320, maxH: 340 },
      top: { x: 470, y: 250, maxW: 270, maxH: 300 },
      bottom: { x: 250, y: 640, maxW: 310, maxH: 400 },
      shoes: { x: 510, y: 740, maxW: 240, maxH: 190 },
      bag: { x: 520, y: 495, maxW: 210, maxH: 220 },
      accessory: { x: 520, y: 120, maxW: 160, maxH: 130 },
    };
    for (const item of params.items) {
      try {
        const img = await loadImageElement(item.imageUrl);
        const p = positions[item.category];
        const fit = Math.min(p.maxW / img.width, p.maxH / img.height);
        const dw = img.width * fit;
        const dh = img.height * fit;
        ctx.save();
        ctx.shadowColor = 'rgba(24,24,27,0.16)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 10;
        ctx.drawImage(img, p.x - dw / 2, p.y - dh / 2, dw, dh);
        ctx.restore();
      } catch {
        // skip
      }
    }
  }

  // Watermark height note in subtle bottom corner
  ctx.fillStyle = 'rgba(24,24,27,0.45)';
  ctx.font = '600 20px sans-serif';
  ctx.fillText(
    `${params.mannequin.gender === 'male' ? '男模' : '女模'} · ${params.mannequin.heightCm}cm`,
    28,
    h - 28
  );

  return canvas.toDataURL('image/png');
}

function getSlotCanvasRect(
  category: GarmentCategory,
  w: number,
  h: number,
  geom: ReturnType<typeof getMannequinGeometry>
): { cx: number; cy: number; w: number; h: number } {
  switch (category) {
    case 'outer':
      return {
        cx: w * 0.5,
        cy: h * ((geom.shoulderY + geom.waistY) / 200 + 0.045),
        w: w * 0.44 * geom.shoulderScale,
        h: h * 0.34,
      };
    case 'top':
      return {
        cx: w * 0.5,
        cy: h * ((geom.shoulderY + geom.waistY) / 200 + 0.035),
        w: w * 0.38 * geom.shoulderScale,
        h: h * 0.3,
      };
    case 'bottom':
      return {
        cx: w * 0.5,
        cy: h * ((geom.waistY + geom.ankleY) / 200 - 0.015),
        w: w * 0.34 * geom.shoulderScale,
        h: h * 0.43 * geom.legScale,
      };
    case 'shoes':
      return {
        cx: w * 0.5,
        cy: h * 0.89,
        w: w * 0.28,
        h: h * 0.13,
      };
    case 'bag':
      return {
        cx: w * 0.72,
        cy: h * 0.58,
        w: w * 0.22,
        h: h * 0.22,
      };
    case 'accessory':
      return {
        cx: w * 0.5,
        cy: h * 0.14,
        w: w * 0.2,
        h: h * 0.12,
      };
  }
}

/**
 * Creates a clean side-by-side reference sheet (Mannequin + all selected garments)
 * that can be saved to phone album for 0-cost try-on in Doubao/Gemini/Jimeng OR sent to APIs.
 */
export async function renderTryOnReferenceBoard(
  mannequin: MannequinProfile,
  items: Array<GarmentItem | TempTryOnItem | StudioGarmentSlot>
): Promise<string> {
  const w = 1080;
  const h = 760;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#f4f4f2';
  ctx.fillRect(0, 0, w, h);

  // Left card: Mannequin
  ctx.fillStyle = '#e7e7e4';
  ctx.fillRect(28, 28, 420, h - 56);
  const mSrc = getActiveMannequinImageUrl(mannequin);
  try {
    const mImg = await loadImageElement(mSrc);
    const scale = Math.min(380 / mImg.width, 650 / mImg.height);
    const dw = mImg.width * scale;
    const dh = mImg.height * scale;
    ctx.drawImage(mImg, 28 + (420 - dw) / 2, 28 + (h - 56 - dh) / 2, dw, dh);
  } catch {
    // ignore
  }
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(
    `目标模特: ${mannequin.gender === 'male' ? '男模' : '女模'} ${mannequin.heightCm}cm`,
    46,
    h - 46
  );

  // Right grid: selected garments
  const cols = 2;
  const cellW = 278;
  const cellH = 220;
  const startX = 476;
  const startY = 28;

  for (let i = 0; i < Math.min(items.length, 6); i++) {
    const item = items[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cellW + 20);
    const y = startY + row * (cellH + 20);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, cellW, cellH);

    try {
      const img = await loadImageElement(item.imageUrl);
      const scale = Math.min((cellW - 36) / img.width, (cellH - 58) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, x + (cellW - dw) / 2, y + 12 + (cellH - 58 - dh) / 2, dw, dh);
    } catch {
      // skip
    }

    ctx.fillStyle = '#27272a';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(
      `[${CATEGORY_META[item.category].label}] ${item.name.slice(0, 10)}`,
      x + 14,
      y + cellH - 16
    );
  }

  return canvas.toDataURL('image/png');
}

export function triggerDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
