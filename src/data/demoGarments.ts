import type { GarmentItem, OutfitRecord } from '../types';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

const SVG_DENIM_JACKET = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
  <defs>
    <linearGradient id="denim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#879db0"/>
      <stop offset="50%" stop-color="#6b8296"/>
      <stop offset="100%" stop-color="#53687c"/>
    </linearGradient>
    <linearGradient id="denimSleeve" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#7c92a6"/>
      <stop offset="100%" stop-color="#4e6174"/>
    </linearGradient>
  </defs>
  <path d="M84 44 L120 56 L156 44 L178 58 L212 138 L186 150 L166 104 L164 196 L76 196 L74 104 L54 150 L28 138 L62 58 Z" fill="url(#denim)" stroke="#445668" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M62 58 L28 138 L54 150 L74 104 Z" fill="url(#denimSleeve)" opacity="0.65"/>
  <path d="M178 58 L212 138 L186 150 L166 104 Z" fill="url(#denimSleeve)" opacity="0.65"/>
  <path d="M84 44 L104 68 L120 56 L136 68 L156 44 L142 36 L120 44 L98 36 Z" fill="#90a6b9" stroke="#445668" stroke-width="2"/>
  <line x1="120" y1="56" x2="120" y2="196" stroke="#405162" stroke-width="2.2"/>
  <rect x="85" y="88" width="24" height="24" rx="2" fill="#637a8e" stroke="#46586a" stroke-width="1.6"/>
  <path d="M85 88 L97 97 L109 88" fill="#778fa4" stroke="#46586a" stroke-width="1.5"/>
  <rect x="131" y="88" width="24" height="24" rx="2" fill="#637a8e" stroke="#46586a" stroke-width="1.6"/>
  <path d="M131 88 L143 97 L155 88" fill="#778fa4" stroke="#46586a" stroke-width="1.5"/>
  <circle cx="120" cy="78" r="2.6" fill="#d8cfc0"/>
  <circle cx="120" cy="108" r="2.6" fill="#d8cfc0"/>
  <circle cx="120" cy="138" r="2.6" fill="#d8cfc0"/>
  <circle cx="120" cy="168" r="2.6" fill="#d8cfc0"/>
  <rect x="76" y="182" width="88" height="14" fill="#526679" opacity="0.7"/>
</svg>`);

const SVG_PUFFER_JACKET = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
  <defs>
    <linearGradient id="cream" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f6f1e6"/>
      <stop offset="55%" stop-color="#ebe2cf"/>
      <stop offset="100%" stop-color="#dcd0b8"/>
    </linearGradient>
  </defs>
  <path d="M90 24 C90 12 150 12 150 24 C156 44 152 60 120 64 C88 60 84 44 90 24 Z" fill="#dcd0b8" stroke="#bfb29a" stroke-width="2"/>
  <ellipse cx="120" cy="40" rx="18" ry="18" fill="#7c7365" opacity="0.65"/>
  <path d="M84 54 L156 54 L182 68 L210 156 L184 166 L166 112 L166 196 C140 202 100 202 74 196 L74 112 L56 166 L30 156 L58 68 Z" fill="url(#cream)" stroke="#c5b89f" stroke-width="2.4" stroke-linejoin="round"/>
  <line x1="75" y1="90" x2="165" y2="90" stroke="#cbbda4" stroke-width="2"/>
  <line x1="74" y1="122" x2="166" y2="122" stroke="#cbbda4" stroke-width="2"/>
  <line x1="74" y1="154" x2="166" y2="154" stroke="#cbbda4" stroke-width="2"/>
  <line x1="74" y1="182" x2="166" y2="182" stroke="#cbbda4" stroke-width="2"/>
  <line x1="120" y1="60" x2="120" y2="199" stroke="#b9ab90" stroke-width="2.2"/>
</svg>`);

const SVG_BLACK_JACKET = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
  <defs>
    <linearGradient id="charcoal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#35383f"/>
      <stop offset="55%" stop-color="#22252b"/>
      <stop offset="100%" stop-color="#15171b"/>
    </linearGradient>
  </defs>
  <rect x="96" y="34" width="48" height="22" rx="6" fill="#1e2026" stroke="#111317" stroke-width="2"/>
  <path d="M84 48 L156 48 L184 64 L212 156 L186 164 L166 106 L164 196 L76 196 L74 106 L54 164 L28 156 L56 64 Z" fill="url(#charcoal)" stroke="#111317" stroke-width="2.5" stroke-linejoin="round"/>
  <line x1="120" y1="48" x2="120" y2="196" stroke="#525660" stroke-width="2.2" stroke-dasharray="3 2"/>
  <path d="M86 146 L102 164" stroke="#3c404a" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M154 146 L138 164" stroke="#3c404a" stroke-width="2.4" stroke-linecap="round"/>
</svg>`);

const SVG_WHITE_TEE = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
  <defs>
    <linearGradient id="tee" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="65%" stop-color="#f3f4f6"/>
      <stop offset="100%" stop-color="#e4e4e7"/>
    </linearGradient>
  </defs>
  <path d="M88 46 Q120 68 152 46 L184 62 L206 108 L178 122 L164 96 L164 198 L76 198 L76 96 L62 122 L34 108 L56 62 Z" fill="url(#tee)" stroke="#d4d4d8" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M90 48 Q120 74 150 48" fill="none" stroke="#d4d4d8" stroke-width="4" stroke-linecap="round"/>
</svg>`);

const SVG_GREY_HOODIE = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
  <defs>
    <linearGradient id="hood" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#9ca3af"/>
      <stop offset="55%" stop-color="#7c8490"/>
      <stop offset="100%" stop-color="#616975"/>
    </linearGradient>
  </defs>
  <path d="M88 26 C92 14 148 14 152 26 C158 46 150 62 120 66 C90 62 82 46 88 26 Z" fill="#6b7280" stroke="#525864" stroke-width="2"/>
  <path d="M84 52 L156 52 L182 68 L210 158 L184 166 L164 108 L164 196 L76 196 L76 108 L56 166 L30 158 L58 68 Z" fill="url(#hood)" stroke="#525864" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M90 144 L150 144 L156 178 L84 178 Z" fill="#68707c" stroke="#525864" stroke-width="1.6"/>
  <line x1="112" y1="62" x2="110" y2="96" stroke="#e5e7eb" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="128" y1="62" x2="130" y2="96" stroke="#e5e7eb" stroke-width="2.5" stroke-linecap="round"/>
</svg>`);

const SVG_BLUE_JEANS = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280">
  <defs>
    <linearGradient id="jeans" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#93adc2"/>
      <stop offset="50%" stop-color="#7693aa"/>
      <stop offset="100%" stop-color="#5d778d"/>
    </linearGradient>
  </defs>
  <path d="M74 20 L166 20 L176 258 L134 258 L120 104 L106 258 L64 258 Z" fill="url(#jeans)" stroke="#4c6478" stroke-width="2.5" stroke-linejoin="round"/>
  <rect x="74" y="20" width="92" height="14" fill="#69849b" stroke="#4c6478" stroke-width="1.6"/>
  <line x1="120" y1="34" x2="120" y2="86" stroke="#4c6478" stroke-width="2"/>
  <path d="M75 56 Q92 58 96 36" fill="none" stroke="#4c6478" stroke-width="1.8"/>
  <path d="M165 56 Q148 58 144 36" fill="none" stroke="#4c6478" stroke-width="1.8"/>
  <circle cx="120" cy="27" r="3" fill="#d8cfc0"/>
</svg>`);

const SVG_GREY_TROUSERS = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280">
  <defs>
    <linearGradient id="slack" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#4b5059"/>
      <stop offset="50%" stop-color="#373b43"/>
      <stop offset="100%" stop-color="#272a30"/>
    </linearGradient>
  </defs>
  <path d="M76 20 L164 20 L174 258 L132 258 L120 100 L108 258 L66 258 Z" fill="url(#slack)" stroke="#1d2025" stroke-width="2.5" stroke-linejoin="round"/>
  <line x1="94" y1="40" x2="88" y2="250" stroke="#5b616c" stroke-width="1.5" opacity="0.6"/>
  <line x1="146" y1="40" x2="152" y2="250" stroke="#5b616c" stroke-width="1.5" opacity="0.6"/>
  <line x1="120" y1="20" x2="120" y2="84" stroke="#1d2025" stroke-width="1.8"/>
</svg>`);

const SVG_GREEN_SNEAKER = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
  <defs>
    <linearGradient id="shoe" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2f664b"/>
      <stop offset="100%" stop-color="#1e4432"/>
    </linearGradient>
  </defs>
  <path d="M36 96 L52 54 C60 44 74 44 82 54 L106 72 C136 74 176 80 202 96 C210 102 212 114 204 120 L34 120 C28 114 28 104 36 96 Z" fill="url(#shoe)" stroke="#173426" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M32 114 L206 114 L202 128 L36 128 Z" fill="#c79e6b" stroke="#99764a" stroke-width="2"/>
  <path d="M84 68 L112 108" stroke="#f5f5f4" stroke-width="6" stroke-linecap="round"/>
  <path d="M100 72 L128 108" stroke="#f5f5f4" stroke-width="6" stroke-linecap="round"/>
  <path d="M116 76 L144 108" stroke="#f5f5f4" stroke-width="6" stroke-linecap="round"/>
  <path d="M166 94 C182 94 196 100 204 108 L172 112 Z" fill="#d9d5cc" opacity="0.85"/>
</svg>`);

const SVG_WHITE_SNEAKER = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">
  <path d="M36 96 L52 54 C60 44 76 46 84 56 L108 74 C138 76 178 82 204 98 C212 104 212 116 204 122 L34 122 C28 116 28 104 36 96 Z" fill="#fafafa" stroke="#d4d4d8" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M32 114 L206 114 L202 129 L36 129 Z" fill="#ececea" stroke="#d4d4d8" stroke-width="2"/>
  <path d="M46 58 L66 64 L58 84 L40 82 Z" fill="#27272a"/>
  <line x1="92" y1="68" x2="112" y2="74" stroke="#a1a1aa" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="100" y1="76" x2="122" y2="82" stroke="#a1a1aa" stroke-width="2.5" stroke-linecap="round"/>
</svg>`);

const SVG_BROWN_BAG = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220">
  <defs>
    <linearGradient id="leather" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#6d4c3d"/>
      <stop offset="100%" stop-color="#473025"/>
    </linearGradient>
  </defs>
  <path d="M72 82 C72 34 128 34 128 82" fill="none" stroke="#4d3428" stroke-width="8" stroke-linecap="round"/>
  <rect x="46" y="76" width="108" height="114" rx="14" fill="url(#leather)" stroke="#38241b" stroke-width="2.5"/>
  <path d="M46 112 Q100 124 154 112" fill="none" stroke="#38241b" stroke-width="2" opacity="0.6"/>
  <rect x="92" y="106" width="16" height="12" rx="3" fill="#d4b483"/>
</svg>`);

const NOW = new Date().toISOString();

export const DEMO_GARMENTS: GarmentItem[] = [
  {
    id: 'demo-denim-jacket',
    name: '复古水洗牛仔夹克',
    category: 'outer',
    imageUrl: SVG_DENIM_JACKET,
    color: '灰蓝色',
    colorHex: '#6b8296',
    seasons: ['spring', 'autumn'],
    roomLocation: '主卧衣柜',
    locationNote: '左侧挂衣杆靠前',
    status: 'in_closet',
    wearCount: 8,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'demo-puffer-jacket',
    name: '米白立领连帽羽绒服',
    category: 'outer',
    imageUrl: SVG_PUFFER_JACKET,
    color: '米白色',
    colorHex: '#ebe2cf',
    seasons: ['winter'],
    roomLocation: '主卧衣柜',
    locationNote: '冬季厚衣挂区',
    status: 'in_closet',
    wearCount: 5,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'demo-black-jacket',
    name: '炭黑极简拉链夹克',
    category: 'outer',
    imageUrl: SVG_BLACK_JACKET,
    color: '炭黑色',
    colorHex: '#22252b',
    seasons: ['spring', 'autumn'],
    roomLocation: '衣帽架',
    locationNote: '进门常穿挂钩',
    status: 'in_closet',
    wearCount: 14,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'demo-white-tee',
    name: '重磅纯白圆领短袖',
    category: 'top',
    imageUrl: SVG_WHITE_TEE,
    color: '纯白色',
    colorHex: '#f4f4f5',
    seasons: ['spring', 'summer', 'autumn'],
    roomLocation: '主卧衣柜',
    locationNote: '中层叠放第二格',
    status: 'in_closet',
    wearCount: 19,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'demo-grey-hoodie',
    name: '落肩雾霾灰连帽卫衣',
    category: 'top',
    imageUrl: SVG_GREY_HOODIE,
    color: '雾霾灰',
    colorHex: '#7c8490',
    seasons: ['spring', 'autumn', 'winter'],
    roomLocation: '次卧衣柜',
    locationNote: '上层叠放区',
    status: 'in_closet',
    wearCount: 11,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'demo-blue-jeans',
    name: '水洗直筒阔腿牛仔裤',
    category: 'bottom',
    imageUrl: SVG_BLUE_JEANS,
    color: '复古蓝',
    colorHex: '#7693aa',
    seasons: ['spring', 'autumn', 'winter'],
    roomLocation: '主卧衣柜',
    locationNote: '下层裤架第1条',
    status: 'in_closet',
    wearCount: 16,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'demo-grey-trousers',
    name: '深灰垂感宽松西裤',
    category: 'bottom',
    imageUrl: SVG_GREY_TROUSERS,
    color: '深灰色',
    colorHex: '#373b43',
    seasons: ['spring', 'autumn'],
    roomLocation: '主卧衣柜',
    locationNote: '下层裤架第2条',
    status: 'in_closet',
    wearCount: 7,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'demo-green-sneaker',
    name: '复古森林绿德训鞋',
    category: 'shoes',
    imageUrl: SVG_GREEN_SNEAKER,
    color: '森林绿',
    colorHex: '#2f664b',
    seasons: ['spring', 'summer', 'autumn'],
    roomLocation: '玄关鞋柜',
    locationNote: '第三层左侧',
    status: 'in_closet',
    wearCount: 12,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'demo-white-sneaker',
    name: '极简小白板鞋',
    category: 'shoes',
    imageUrl: SVG_WHITE_SNEAKER,
    color: '米白色',
    colorHex: '#f4f4f5',
    seasons: ['spring', 'summer', 'autumn'],
    roomLocation: '玄关鞋柜',
    locationNote: '第二层常穿位',
    status: 'in_closet',
    wearCount: 22,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'demo-brown-bag',
    name: '深咖极简通勤单肩包',
    category: 'bag',
    imageUrl: SVG_BROWN_BAG,
    color: '深咖色',
    colorHex: '#5c3e30',
    seasons: ['spring', 'summer', 'autumn', 'winter'],
    roomLocation: '主卧衣柜',
    locationNote: '顶层展格左侧',
    status: 'in_closet',
    wearCount: 9,
    brand: '演示单品',
    isDemo: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const DEMO_OUTFITS: OutfitRecord[] = [];
