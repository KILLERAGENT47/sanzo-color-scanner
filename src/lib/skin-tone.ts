import rawMonkScale from "@/data/monk-scale.json";
import rawGuides from "@/data/skin-tone-guides.json";
import { hexToRgb, srgbToLabD65 } from "./color-space";
import { deltaE2000D65 } from "./delta-e";
import type {
  Lab,
  Palette,
  RGB,
  SkinDepthGroup,
  SkinToneProfile,
  SkinUndertone,
} from "./types";

export interface MonkSwatch {
  readonly id: number;
  readonly label: string;
  readonly hex: string;
  readonly group: SkinDepthGroup;
  readonly rgb: RGB;
  readonly labD65: Lab;
}

export interface SkinStyleGuide {
  readonly title: string;
  readonly brightenTip: string;
  readonly tops: readonly string[];
  readonly bottoms: readonly string[];
  readonly avoidNearFace: readonly string[];
}

export interface SkinEstimate {
  readonly mst: number;
  readonly swatch: MonkSwatch;
  readonly ita: number;
  readonly hueAngle: number;
  readonly labD65: Lab;
  readonly suggestedUndertone: SkinUndertone;
}

export type SkinFitLabel = "Brightens you" | "Rich contrast" | "Warm glow" | null;

export interface SkinPaletteFit {
  readonly score: number;
  readonly label: SkinFitLabel;
}

const VALID_UNDERTONES: ReadonlySet<string> = new Set([
  "warm",
  "cool",
  "neutral",
  "olive",
]);

export const UNDERTONE_OPTIONS: readonly {
  readonly id: SkinUndertone;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: "warm", label: "Warm", hint: "Gold looks best · golden / peach" },
  { id: "cool", label: "Cool", hint: "Silver looks best · pink / rosy" },
  { id: "neutral", label: "Neutral", hint: "Both gold & silver work" },
  { id: "olive", label: "Olive", hint: "Subtle green / grey tint" },
];

export const DEPTH_LABELS: Readonly<Record<SkinDepthGroup, string>> = {
  fair: "Fair",
  wheatish: "Wheatish",
  brown: "Brown",
  deep: "Deep",
};

const MONK_SWATCHES: readonly MonkSwatch[] = (
  rawMonkScale as Array<{
    id: number;
    label: string;
    hex: string;
    group: SkinDepthGroup;
  }>
).map((entry) => {
  const rgb = hexToRgb(entry.hex) ?? ([128, 100, 80] as const);
  return {
    id: entry.id,
    label: entry.label,
    hex: entry.hex.toLowerCase(),
    group: entry.group,
    rgb,
    labD65: srgbToLabD65(rgb),
  };
});

const GUIDES = rawGuides as Record<
  SkinDepthGroup,
  Record<SkinUndertone, SkinStyleGuide>
>;

// Cache D65 Lab for Sanzo colours by hex so ranking all 348 palettes stays instant on mobile.
const sanzoLabD65Cache = new Map<string, Lab>();
function getSanzoLabD65(hex: string, rgb: RGB): Lab {
  const key = hex.toLowerCase();
  const cached = sanzoLabD65Cache.get(key);
  if (cached) return cached;
  const computed = srgbToLabD65(rgb);
  sanzoLabD65Cache.set(key, computed);
  return computed;
}

export function isValidUndertone(value: unknown): value is SkinUndertone {
  return typeof value === "string" && VALID_UNDERTONES.has(value);
}

export function getAllMonkSwatches(): readonly MonkSwatch[] {
  return MONK_SWATCHES;
}

export function getMonkSwatch(mst: number): MonkSwatch {
  const clamped = Math.max(1, Math.min(10, Math.round(mst)));
  return MONK_SWATCHES[clamped - 1];
}

export function getDepthGroup(mst: number): SkinDepthGroup {
  return getMonkSwatch(mst).group;
}

export function getSkinStyleGuide(
  depth: SkinDepthGroup,
  undertone: SkinUndertone
): SkinStyleGuide {
  return GUIDES[depth][undertone];
}

export function formatSkinProfileLabel(profile: SkinToneProfile): string {
  const depth = DEPTH_LABELS[getDepthGroup(profile.mst)];
  const undertone =
    profile.undertone.charAt(0).toUpperCase() + profile.undertone.slice(1);
  return `${depth} · ${undertone}`;
}

/**
 * Individual Typology Angle (Chardon et al., 1991; Del Bino & Bernerd, 2013)
 * using CIE D65 L* and b*.
 */
export function computeItaAngle(labD65: Lab): number {
  const [L, , b] = labD65;
  if (Math.abs(b) < 0.001) {
    return L >= 50 ? 90 : -90;
  }
  return Number(((Math.atan((L - 50) / b) * 180) / Math.PI).toFixed(1));
}

/**
 * CIELAB hue angle h* in [0, 360). Per Thong et al. (ICCV 2023),
 * h* < 55° leans red/rosy and h* > 55° leans yellow/golden.
 */
export function computeSkinHueAngle(labD65: Lab): number {
  const [, a, b] = labD65;
  const deg = (Math.atan2(b, a) * 180) / Math.PI;
  const normalized = (deg + 360) % 360;
  return Number(normalized.toFixed(1));
}

/**
 * Maps a sampled skin sRGB value to the closest Monk Skin Tone shade and
 * a starting undertone guess using D65 CIELAB hue angle.
 */
export function estimateSkinProfileFromRgb(rgb: RGB): SkinEstimate {
  const labD65 = srgbToLabD65(rgb);
  const ita = computeItaAngle(labD65);
  const hueAngle = computeSkinHueAngle(labD65);

  let bestSwatch = MONK_SWATCHES[4];
  let bestDist = Infinity;
  for (const swatch of MONK_SWATCHES) {
    const dist = deltaE2000D65(labD65, swatch.labD65);
    if (dist < bestDist) {
      bestDist = dist;
      bestSwatch = swatch;
    }
  }

  // shortcut: phone RGB cannot reliably distinguish olive casts from lighting, so always prompt manual confirmation
  const [, a, b] = labD65;
  let suggestedUndertone: SkinUndertone = "neutral";
  if (b >= 10 && a <= b * 0.25) {
    suggestedUndertone = "olive";
  } else if (hueAngle >= 62) {
    suggestedUndertone = "warm";
  } else if (hueAngle <= 49) {
    suggestedUndertone = "cool";
  }

  return {
    mst: bestSwatch.id,
    swatch: bestSwatch,
    ita,
    hueAngle,
    labD65,
    suggestedUndertone,
  };
}

/**
 * Ranks an existing, unmodified Sanzo Wada palette for the wearer's skin profile
 * using simultaneous contrast (lightness separation & distance from skin tone)
 * plus undertone harmony/complement (Perrett 2021; Stephen et al. 2009).
 */
export function scorePaletteForSkin(
  palette: Palette,
  profile: SkinToneProfile
): SkinPaletteFit {
  const swatch = getMonkSwatch(profile.mst);
  const [skinL, skinA, skinB] = swatch.labD65;
  const depth = swatch.group;
  const undertone = profile.undertone;

  let maxLightGap = 0;
  let minSkinDist = Infinity;
  let bestLumaLift = 0;
  let hasWarm = false;
  let hasCool = false;
  let hasTeal = false;
  let hasLilacOrPlum = false;
  let hasBurgundy = false;
  let hasCrispLight = false;
  let hasRichDeep = false;
  let hasPreferredHue = false;
  let muddyCount = 0;
  let chromaSum = 0;

  for (const color of palette.colors) {
    const [L, a, b] = getSanzoLabD65(color.hex, color.rgb);
    const chroma = Math.hypot(a, b);
    const hue = (Math.atan2(b, a) * 180) / Math.PI;
    const normHue = (hue + 360) % 360;
    const lightGap = Math.abs(L - skinL);
    const skinDist = Math.hypot(L - skinL, a - skinA, b - skinB);

    chromaSum += chroma;
    if (lightGap > maxLightGap) maxLightGap = lightGap;
    if (skinDist < minSkinDist) minSkinDist = skinDist;
    if (L > skinL && L - skinL > bestLumaLift) bestLumaLift = L - skinL;
    if (skinDist < 17) muddyCount += 1;

    if (b >= 18 && a >= -4) hasWarm = true;
    if (b <= -14) hasCool = true;
    if (a <= -18 && b <= 6 && L >= 25 && L <= 72) hasTeal = true;
    if (a >= 10 && b <= -6 && L >= 22 && L <= 78) hasLilacOrPlum = true;
    if (a >= 24 && b >= -10 && b <= 24 && L <= 45) hasBurgundy = true;
    if (L >= 80 && chroma <= 32) hasCrispLight = true;
    if (L <= 32 && chroma >= 10) hasRichDeep = true;

    // Broadly favoured blue (220°-300° Lab) and warm red-orange (15°-75° Lab)
    if ((normHue >= 220 && normHue <= 300) || (normHue >= 15 && normHue <= 75)) {
      hasPreferredHue = true;
    }
  }

  const avgChroma = chromaSum / palette.colors.length;
  let score = 0;

  // 1. Simultaneous contrast: clear lightness separation lifts skin clarity
  if (maxLightGap >= 38) score += 28;
  else if (maxLightGap >= 26) score += 18;
  else if (maxLightGap >= 16) score += 8;
  else score -= 12;

  // 2. Avoid muddy tone-on-tone palettes that blend straight into skin
  if (minSkinDist < 12) score -= 24;
  else if (minSkinDist < 18) score -= 12;
  else if (minSkinDist >= 26) score += 10;
  score -= muddyCount * 8;

  // 3. Depth-specific brightness anchors
  if (depth === "brown" || depth === "deep") {
    if (hasCrispLight) score += 18;
    if (bestLumaLift >= 30) score += 10;
    if (avgChroma >= 28 && avgChroma <= 68) score += 10;
    else if (avgChroma < 16) score -= 10; // dusty muted palettes flatten deeper skin
  } else if (depth === "fair") {
    if (hasRichDeep) score += 16;
    if (avgChroma >= 14 && avgChroma <= 48) score += 8;
  } else {
    // wheatish
    if (hasCrispLight || hasRichDeep) score += 12;
    if (avgChroma >= 20 && avgChroma <= 62) score += 8;
  }

  // 4. Undertone harmony & complementary lift
  let undertoneHit = false;
  if (undertone === "warm") {
    if (hasWarm) {
      score += 14;
      undertoneHit = true;
    }
    if (hasTeal) {
      score += 12; // complementary blue-green lifts golden undertones
      undertoneHit = true;
    }
  } else if (undertone === "cool") {
    if (hasCool) {
      score += 15;
      undertoneHit = true;
    }
    if (hasBurgundy || hasLilacOrPlum) {
      score += 10;
      undertoneHit = true;
    }
  } else if (undertone === "olive") {
    if (hasTeal || hasLilacOrPlum || hasBurgundy) {
      score += 18;
      undertoneHit = true;
    }
    if (hasCrispLight && hasWarm) score += 4;
  } else {
    if (hasWarm && hasCool) {
      score += 14;
      undertoneHit = true;
    } else if (hasTeal || hasBurgundy) {
      score += 10;
      undertoneHit = true;
    }
  }

  if (hasPreferredHue) score += 6;

  let label: SkinFitLabel = null;
  if (score >= 54 && (hasCrispLight || bestLumaLift >= 30) && (depth === "brown" || depth === "deep")) {
    label = "Brightens you";
  } else if (score >= 52 && maxLightGap >= 34 && minSkinDist >= 22) {
    label = undertone === "warm" && hasWarm ? "Warm glow" : "Rich contrast";
  } else if (score >= 48 && undertoneHit) {
    label = undertone === "warm" && hasWarm ? "Warm glow" : "Brightens you";
  }

  return { score, label };
}

export function sortPalettesForSkin(
  palettes: readonly Palette[],
  profile: SkinToneProfile
): readonly { palette: Palette; fit: SkinPaletteFit }[] {
  return palettes
    .map((palette) => ({ palette, fit: scorePaletteForSkin(palette, profile) }))
    .sort((a, b) => b.fit.score - a.fit.score || a.palette.id - b.palette.id);
}
