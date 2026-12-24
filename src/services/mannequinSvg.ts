import type { CustomModelPhoto, MannequinGender, MannequinProfile } from '../types';

export interface MannequinGeometry {
  heightScale: number;
  shoulderScale: number;
  widthScale: number;
  torsoScale: number;
  legScale: number;
  headY: number;
  shoulderY: number;
  waistY: number;
  hipY: number;
  ankleY: number;
}

export function getSavedCustomPhotos(profile: MannequinProfile): CustomModelPhoto[] {
  if (Array.isArray(profile.customPhotos) && profile.customPhotos.length > 0) {
    return profile.customPhotos;
  }
  if (profile.customPhotoUrl) {
    return [
      {
        id: 'legacy_photo_1',
        label: '自传照 1',
        imageUrl: profile.customPhotoUrl,
        createdAt: new Date().toISOString(),
      },
    ];
  }
  return [];
}

export function getActiveCustomPhoto(profile: MannequinProfile): CustomModelPhoto | null {
  const photos = getSavedCustomPhotos(profile);
  if (photos.length === 0) return null;
  if (profile.activeCustomPhotoId) {
    const found = photos.find((p) => p.id === profile.activeCustomPhotoId);
    if (found) return found;
  }
  return photos[0];
}

export function getActiveMannequinImageUrl(profile: MannequinProfile): string {
  if (profile.useCustomPhoto) {
    const photo = getActiveCustomPhoto(profile);
    if (photo?.imageUrl) return photo.imageUrl;
  }
  return getMannequinDataUrl(profile);
}

/**
 * Returns normalized sliders with safe fallbacks for older saved profiles.
 */
export function getNormalizedBodyParams(profile: MannequinProfile) {
  const heightCm = Math.max(155, Math.min(200, profile.heightCm || 175));
  const fallbackWeight =
    profile.build === 'slim' ? -15 : profile.build === 'athletic' ? 12 : 0;
  const weightRatio = Math.max(
    -30,
    Math.min(35, typeof profile.weightRatio === 'number' ? profile.weightRatio : fallbackWeight)
  );
  const legRatio = Math.max(
    44,
    Math.min(56, typeof profile.legRatio === 'number' ? profile.legRatio : 50)
  );
  const shoulderRatio = Math.max(
    -20,
    Math.min(25, typeof profile.shoulderRatio === 'number' ? profile.shoulderRatio : 0)
  );
  return { heightCm, weightRatio, legRatio, shoulderRatio };
}

/**
 * Computes human-proportion anchor coordinates (in percentage of stage height)
 * reacting in real time to height, weight/fullness, upper/lower body split, and shoulder width.
 */
export function getMannequinGeometry(profile: MannequinProfile): MannequinGeometry {
  const { heightCm, weightRatio, legRatio, shoulderRatio } = getNormalizedBodyParams(profile);

  const heightDelta = (heightCm - 175) / 100; // -0.20 to +0.25
  const heightScale = 1 + heightDelta * 0.35;

  // Weight affects torso/limb width smoothly
  const widthScale = 1 + weightRatio * 0.0085;
  const genderShoulder = profile.gender === 'male' ? 1.04 : 0.91;
  const shoulderScale = genderShoulder * (1 + shoulderRatio * 0.0075 + weightRatio * 0.004);

  // Leg ratio shifts waist vertically: higher legRatio => shorter torso, longer legs
  const legDelta = (legRatio - 50) / 50; // -0.12 to +0.12
  const torsoScale = 1 - legDelta * 0.65;
  const legScale = 1 + legDelta * 0.72 + heightDelta * 0.25;

  const shoulderY = 22;
  const waistY = 46 - (legRatio - 50) * 1.15; // moves up when legs are longer, down when torso is longer
  const hipY = waistY + 7;
  const ankleY = 90;

  return {
    heightScale,
    shoulderScale,
    widthScale,
    torsoScale,
    legScale,
    headY: 10.5,
    shoulderY,
    waistY,
    hipY,
    ankleY,
  };
}

/**
 * Renders a sculptural pure-white faceless boutique mannequin SVG whose
 * height, upper/lower body length ratio, body fullness (weight), and shoulder width
 * deform smoothly in real time.
 */
export function buildMannequinSvg(profile: MannequinProfile): string {
  const isMale = profile.gender === 'male';
  const { heightCm, weightRatio, legRatio, shoulderRatio } = getNormalizedBodyParams(profile);

  const heightFactor = (heightCm - 175) / 25; // -0.8 to +1.0
  const fatFactor = 1 + weightRatio * 0.011; // 0.67 (very slim) to 1.385 (heavier)
  const limbFat = 1 + weightRatio * 0.0095;
  const shoulderWidthFactor = 1 + shoulderRatio * 0.009 + weightRatio * 0.0055;

  // Horizontal dimensions
  const shoulderHalf = (isMale ? 58 : 47) * shoulderWidthFactor;
  const chestHalf = (isMale ? 50 : 44) * fatFactor;
  const waistHalf = (isMale ? 41 : 33) * (1 + weightRatio * 0.0145); // waist reacts most naturally to weight
  const hipHalf = (isMale ? 45 : 48) * (1 + weightRatio * 0.0115);
  const armThick = (isMale ? 15 : 12.5) * limbFat;
  const thighHalf = (isMale ? 22 : 21.5) * limbFat;
  const calfHalf = (isMale ? 13.5 : 12) * (1 + weightRatio * 0.0075);

  // Vertical dimensions: total body span scales slightly with height,
  // while waist/crotch shifts clearly with `legRatio` (44%..56%)
  const headTop = Math.max(18, 36 - heightFactor * 12);
  const headRx = (isMale ? 23.5 : 21.5) * (1 + weightRatio * 0.0025);
  const headRy = 31.5;
  const neckY = headTop + headRy * 2 + 5;
  const shoulderY = neckY + 23;
  const footY = Math.min(594, 578 + heightFactor * 10);

  const bodySpan = footY - shoulderY; // distance from shoulder to soles
  // Higher legRatio => larger lower body fraction => higher waist & crotch
  const lowerFraction = 0.56 + (legRatio - 50) * 0.013; // ~0.482 to ~0.638 of shoulder-to-foot span
  const crotchY = footY - bodySpan * lowerFraction;
  const waistY = crotchY - Math.max(44, bodySpan * 0.125);
  const kneeY = crotchY + (footY - crotchY) * 0.48;
  const ankleY = footY - 24;

  const armEndY = crotchY + 14;
  const cx = 200;

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 620">
  <defs>
    <linearGradient id="mBody" x1="0.15" y1="0" x2="0.88" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="48%" stop-color="#f3f2ee"/>
      <stop offset="100%" stop-color="#d7d5ce"/>
    </linearGradient>
    <linearGradient id="mShade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#e3e1da"/>
      <stop offset="45%" stop-color="#fbfaf7"/>
      <stop offset="100%" stop-color="#ceccc4"/>
    </linearGradient>
    <radialGradient id="floorShadow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#141413" stop-opacity="0.22"/>
      <stop offset="70%" stop-color="#141413" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="#141413" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Soft floor shadow -->
  <ellipse cx="${cx}" cy="${footY + 8}" rx="${Math.round(74 + hipHalf * 0.35)}" ry="14" fill="url(#floorShadow)" />

  <!-- Neck -->
  <path d="M${cx - 13 * limbFat} ${neckY - 6} L${cx + 13 * limbFat} ${neckY - 6} L${cx + 18 * limbFat} ${shoulderY + 5} L${cx - 18 * limbFat} ${shoulderY + 5} Z" fill="url(#mShade)" />

  <!-- Sculptural faceless head -->
  <ellipse cx="${cx}" cy="${headTop + headRy}" rx="${headRx.toFixed(1)}" ry="${headRy}" fill="url(#mBody)" stroke="#d2d0c8" stroke-width="1.5" />

  <!-- Left Arm -->
  <path d="
    M ${(cx - shoulderHalf + 5).toFixed(1)} ${(shoulderY + 6).toFixed(1)}
    C ${(cx - shoulderHalf - armThick * 1.15).toFixed(1)} ${(shoulderY + 24).toFixed(1)},
      ${(cx - shoulderHalf - armThick * 1.35).toFixed(1)} ${(waistY - 8).toFixed(1)},
      ${(cx - shoulderHalf - armThick * 0.95).toFixed(1)} ${(armEndY - 22).toFixed(1)}
    C ${(cx - shoulderHalf - armThick * 0.7).toFixed(1)} ${(armEndY + 4).toFixed(1)},
      ${(cx - shoulderHalf - 2).toFixed(1)} ${(armEndY + 12).toFixed(1)},
      ${(cx - shoulderHalf + 6).toFixed(1)} ${(armEndY + 6).toFixed(1)}
    C ${(cx - shoulderHalf + 11).toFixed(1)} ${(armEndY - 4).toFixed(1)},
      ${(cx - shoulderHalf + 7).toFixed(1)} ${(waistY + 12).toFixed(1)},
      ${(cx - chestHalf + 2).toFixed(1)} ${(shoulderY + 48).toFixed(1)}
    Z
  " fill="url(#mBody)" stroke="#d2d0c8" stroke-width="1.3" />

  <!-- Right Arm -->
  <path d="
    M ${(cx + shoulderHalf - 5).toFixed(1)} ${(shoulderY + 6).toFixed(1)}
    C ${(cx + shoulderHalf + armThick * 1.15).toFixed(1)} ${(shoulderY + 24).toFixed(1)},
      ${(cx + shoulderHalf + armThick * 1.35).toFixed(1)} ${(waistY - 8).toFixed(1)},
      ${(cx + shoulderHalf + armThick * 0.95).toFixed(1)} ${(armEndY - 22).toFixed(1)}
    C ${(cx + shoulderHalf + armThick * 0.7).toFixed(1)} ${(armEndY + 4).toFixed(1)},
      ${(cx + shoulderHalf + 2).toFixed(1)} ${(armEndY + 12).toFixed(1)},
      ${(cx + shoulderHalf - 6).toFixed(1)} ${(armEndY + 6).toFixed(1)}
    C ${(cx + shoulderHalf - 11).toFixed(1)} ${(armEndY - 4).toFixed(1)},
      ${(cx + shoulderHalf - 7).toFixed(1)} ${(waistY + 12).toFixed(1)},
      ${(cx + chestHalf - 2).toFixed(1)} ${(shoulderY + 48).toFixed(1)}
    Z
  " fill="url(#mBody)" stroke="#d2d0c8" stroke-width="1.3" />

  <!-- Torso -->
  <path d="
    M ${(cx - 18 * limbFat).toFixed(1)} ${(shoulderY - 1).toFixed(1)}
    Q ${(cx - shoulderHalf * 0.65).toFixed(1)} ${shoulderY.toFixed(1)}, ${(cx - shoulderHalf).toFixed(1)} ${(shoulderY + 14).toFixed(1)}
    C ${(cx - chestHalf - 4).toFixed(1)} ${(shoulderY + (waistY - shoulderY) * 0.45).toFixed(1)},
      ${(cx - waistHalf - 3).toFixed(1)} ${(waistY - 18).toFixed(1)},
      ${(cx - waistHalf).toFixed(1)} ${waistY.toFixed(1)}
    C ${(cx - hipHalf - 2).toFixed(1)} ${(waistY + (crotchY - waistY) * 0.5).toFixed(1)},
      ${(cx - hipHalf).toFixed(1)} ${(crotchY - 6).toFixed(1)},
      ${(cx - hipHalf + 4).toFixed(1)} ${(crotchY + 8).toFixed(1)}
    L ${(cx + hipHalf - 4).toFixed(1)} ${(crotchY + 8).toFixed(1)}
    C ${(cx + hipHalf).toFixed(1)} ${(crotchY - 6).toFixed(1)},
      ${(cx + hipHalf + 2).toFixed(1)} ${(waistY + (crotchY - waistY) * 0.5).toFixed(1)},
      ${(cx + waistHalf).toFixed(1)} ${waistY.toFixed(1)}
    C ${(cx + waistHalf + 3).toFixed(1)} ${(waistY - 18).toFixed(1)},
      ${(cx + chestHalf + 4).toFixed(1)} ${(shoulderY + (waistY - shoulderY) * 0.45).toFixed(1)},
      ${(cx + shoulderHalf).toFixed(1)} ${(shoulderY + 14).toFixed(1)}
    Q ${(cx + shoulderHalf * 0.65).toFixed(1)} ${shoulderY.toFixed(1)}, ${(cx + 18 * limbFat).toFixed(1)} ${(shoulderY - 1).toFixed(1)}
    Z
  " fill="url(#mBody)" stroke="#d2d0c8" stroke-width="1.4" />

  <!-- Subtle waist guideline mark so users clearly feel torso/leg ratio changes -->
  <path d="M ${(cx - waistHalf + 4).toFixed(1)} ${waistY.toFixed(1)} Q ${cx} ${(waistY + 5).toFixed(1)} ${(cx + waistHalf - 4).toFixed(1)} ${waistY.toFixed(1)}" fill="none" stroke="#d4d1c7" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.75"/>

  <!-- Left Leg -->
  <path d="
    M ${(cx - hipHalf + 4).toFixed(1)} ${(crotchY - 3).toFixed(1)}
    C ${(cx - hipHalf - thighHalf * 0.12).toFixed(1)} ${(kneeY - 22).toFixed(1)},
      ${(cx - 24 - calfHalf * 1.1).toFixed(1)} ${(kneeY + 14).toFixed(1)},
      ${(cx - 24 - calfHalf * 0.85).toFixed(1)} ${ankleY.toFixed(1)}
    L ${(cx - 28 - calfHalf * 0.95).toFixed(1)} ${footY.toFixed(1)}
    C ${(cx - 22).toFixed(1)} ${(footY + 7).toFixed(1)}, ${(cx - 11).toFixed(1)} ${(footY + 6).toFixed(1)}, ${(cx - 9).toFixed(1)} ${(footY - 2).toFixed(1)}
    L ${(cx - 13).toFixed(1)} ${ankleY.toFixed(1)}
    C ${(cx - 11).toFixed(1)} ${(kneeY + 12).toFixed(1)}, ${(cx - 6).toFixed(1)} ${(kneeY - 26).toFixed(1)}, ${(cx - 3).toFixed(1)} ${(crotchY + 5).toFixed(1)}
    Z
  " fill="url(#mBody)" stroke="#d2d0c8" stroke-width="1.3" />

  <!-- Right Leg -->
  <path d="
    M ${(cx + hipHalf - 4).toFixed(1)} ${(crotchY - 3).toFixed(1)}
    C ${(cx + hipHalf + thighHalf * 0.12).toFixed(1)} ${(kneeY - 22).toFixed(1)},
      ${(cx + 24 + calfHalf * 1.1).toFixed(1)} ${(kneeY + 14).toFixed(1)},
      ${(cx + 24 + calfHalf * 0.85).toFixed(1)} ${ankleY.toFixed(1)}
    L ${(cx + 28 + calfHalf * 0.95).toFixed(1)} ${footY.toFixed(1)}
    C ${(cx + 22).toFixed(1)} ${(footY + 7).toFixed(1)}, ${(cx + 11).toFixed(1)} ${(footY + 6).toFixed(1)}, ${(cx + 9).toFixed(1)} ${(footY - 2).toFixed(1)}
    L ${(cx + 13).toFixed(1)} ${ankleY.toFixed(1)}
    C ${(cx + 11).toFixed(1)} ${(kneeY + 12).toFixed(1)}, ${(cx + 6).toFixed(1)} ${(kneeY - 26).toFixed(1)}, ${(cx + 3).toFixed(1)} ${(crotchY + 5).toFixed(1)}
    Z
  " fill="url(#mBody)" stroke="#d2d0c8" stroke-width="1.3" />

  <!-- Clean boutique mannequin pelvic block -->
  <path d="
    M ${(cx - waistHalf + 2).toFixed(1)} ${(waistY + 14).toFixed(1)}
    L ${(cx + waistHalf - 2).toFixed(1)} ${(waistY + 14).toFixed(1)}
    L ${(cx + hipHalf - 3).toFixed(1)} ${(crotchY - 10).toFixed(1)}
    L ${(cx + 8).toFixed(1)} ${(crotchY + 10).toFixed(1)}
    L ${(cx - 8).toFixed(1)} ${(crotchY + 10).toFixed(1)}
    L ${(cx - hipHalf + 3).toFixed(1)} ${(crotchY - 10).toFixed(1)}
    Z
  " fill="#e5e3dc" opacity="0.72" />
</svg>
  `.trim();
}

export function getMannequinDataUrl(profile: MannequinProfile): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildMannequinSvg(profile))}`;
}

export function describeMannequinProportions(profile: MannequinProfile): {
  zhSummary: string;
  zhWeightLabel: string;
  zhLegLabel: string;
  zhShoulderLabel: string;
  enPromptDesc: string;
} {
  const { heightCm, weightRatio, legRatio, shoulderRatio } = getNormalizedBodyParams(profile);

  const zhWeightLabel =
    weightRatio <= -18
      ? '清瘦'
      : weightRatio <= -6
        ? '偏瘦'
        : weightRatio <= 7
          ? '匀称'
          : weightRatio <= 20
            ? '偏壮/微肉'
            : '微胖/丰满';

  const enWeight =
    weightRatio <= -18
      ? 'very lean and slender build'
      : weightRatio <= -6
        ? 'slim lean build'
        : weightRatio <= 7
          ? 'balanced average build'
          : weightRatio <= 20
            ? 'slightly husky / fuller solid build'
            : 'heavier stocky / chubby build with fuller waist and thighs';

  const zhLegLabel =
    legRatio <= 47
      ? '上身偏长'
      : legRatio >= 53
        ? '下身修长'
        : '上下身均衡';

  const enLeg =
    legRatio <= 47
      ? `longer torso and slightly shorter legs (${100 - legRatio}% upper / ${legRatio}% lower proportion)`
      : legRatio >= 53
        ? `shorter torso and long legs (${100 - legRatio}% upper / ${legRatio}% lower proportion)`
        : 'balanced 50/50 upper-to-lower body proportion';

  const zhShoulderLabel =
    shoulderRatio <= -8 ? '窄肩' : shoulderRatio >= 10 ? '宽肩' : '标准肩宽';

  const enShoulder =
    shoulderRatio <= -8
      ? 'narrower shoulders'
      : shoulderRatio >= 10
        ? 'broad shoulders'
        : 'standard shoulder width';

  return {
    zhSummary: `${heightCm}cm · ${zhWeightLabel} · ${zhLegLabel}`,
    zhWeightLabel,
    zhLegLabel,
    zhShoulderLabel,
    enPromptDesc: `${heightCm}cm tall, ${enWeight}, ${enLeg}, ${enShoulder}`,
  };
}

export function getGenderLabel(gender: MannequinGender): string {
  return gender === 'male' ? '男模' : '女模';
}
