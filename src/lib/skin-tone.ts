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

export type SkinFitLabel =
  | "Brightens you"
  | "Rich contrast"
  | "Warm glow"
  | "Cool lift"
  | null;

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
  const [skinL] = swatch.labD65;
  const depth = swatch.group;
  const undertone = profile.undertone;

  let maxLightGap = 0;
  let minSkinDist = Infinity;
  let bestLumaLift = 0;
  let hasWarm = false;
  let hasStrongWarmYellow = false;
  let hasCool = false;
  let hasTeal = false;
  let hasLilacOrPlum = false;
  let hasBurgundy = false;
  let hasCoolWhite = false;
  let hasWarmIvory = false;
  let hasRichDeep = false;
  let hasPreferredHue = false;
  let hasHarshYellowGreen = false;
  let muddyCount = 0;
  let chromaSum = 0;
  let warmChroma = 0;
  let coolChroma = 0;

  for (const color of palette.colors) {
    const labD65 = getSanzoLabD65(color.hex, color.rgb);
    const [L, a, b] = labD65;
    const chroma = Math.hypot(a, b);
    const normHue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    const lightGap = Math.abs(L - skinL);
    // Use true perceptual CIEDE2000 under D65 instead of Euclidean CIE76
    const skinDist = deltaE2000D65(labD65, swatch.labD65);

    chromaSum += chroma;
    if (lightGap > maxLightGap) maxLightGap = lightGap;
    if (skinDist < minSkinDist) minSkinDist = skinDist;
    if (L > skinL && L - skinL > bestLumaLift) bestLumaLift = L - skinL;
    if (skinDist < 12) muddyCount += 1;

    if (b >= 18 && a >= -4) {
      hasWarm = true;
      warmChroma += chroma;
    }
    if (b >= 26 && a >= -4 && L >= 45 && L <= 88) {
      hasStrongWarmYellow = true;
    }
    if (b <= -12) {
      hasCool = true;
      coolChroma += chroma;
    }
    if (a <= -18 && b <= 6 && L >= 25 && L <= 72) {
      hasTeal = true;
      coolChroma += chroma * 0.5;
    }
    if (a >= 10 && b <= -6 && L >= 22 && L <= 78) hasLilacOrPlum = true;
    if (a >= 24 && b >= -10 && b <= 24 && L <= 45) hasBurgundy = true;

    // Distinguish crisp cool white from warm cream/ivory
    if (L >= 84 && chroma <= 12) hasCoolWhite = true;
    else if (L >= 78 && b >= 10 && chroma <= 34) hasWarmIvory = true;

    if (L <= 32 && chroma >= 8) hasRichDeep = true;

    // Blue-teal to violet-blue (195°–305°) & warm red-orange (15°–75°), per Perrett (2021)
    if ((normHue >= 195 && normHue <= 305) || (normHue >= 15 && normHue <= 75)) {
      hasPreferredHue = true;
    }
    // Empirically least-favoured bright yellow-green clothing band (~100°–132° Lab)
    if (normHue >= 100 && normHue <= 132 && chroma >= 42) {
      hasHarshYellowGreen = true;
    }
  }

  const avgChroma = chromaSum / palette.colors.length;
  const hasAnyCrispLight = hasCoolWhite || hasWarmIvory;
  let score = 0;

  // 1. Simultaneous contrast: clear lightness separation lifts perceived clarity
  if (maxLightGap >= 40) score += 28;
  else if (maxLightGap >= 28) score += 18;
  else if (maxLightGap >= 18) score += 8;
  else score -= 14;

  // 2. Avoid muddy tone-on-tone palettes that blend into skin (CIEDE2000 D65)
  if (minSkinDist < 9) score -= 24;
  else if (minSkinDist < 14) score -= 12;
  else if (minSkinDist >= 22) score += 10;
  score -= muddyCount * 8;

  // 3. Depth-specific brightness anchors (warm vs cool white respected)
  if (depth === "brown" || depth === "deep") {
    if (undertone === "cool" && hasCoolWhite) score += 20;
    else if (undertone === "warm" && hasWarmIvory) score += 20;
    else if (hasAnyCrispLight) score += 10;
    if (bestLumaLift >= 32) score += 10;
    if (avgChroma >= 28 && avgChroma <= 66) score += 10;
    else if (avgChroma < 16) score -= 12;
  } else if (depth === "fair") {
    if (hasRichDeep) score += 18;
    if (avgChroma >= 14 && avgChroma <= 48) score += 8;
  } else {
    if (hasAnyCrispLight || hasRichDeep) score += 12;
    if (avgChroma >= 20 && avgChroma <= 60) score += 8;
  }

  // 4. Undertone harmony, complementary lift, and clash penalties
  let undertoneHit = false;
  if (undertone === "warm") {
    if (hasWarm) {
      score += 14;
      undertoneHit = true;
    }
    if (hasTeal) {
      score += 12;
      undertoneHit = true;
    }
    if (hasCool && !hasWarm && !hasWarmIvory) score -= 10;
  } else if (undertone === "cool") {
    if (hasCool) {
      score += 16;
      undertoneHit = true;
    }
    if (hasBurgundy || hasLilacOrPlum) {
      score += 12;
      undertoneHit = true;
    }
    if (hasStrongWarmYellow) score -= 16;
    else if (warmChroma > coolChroma * 1.4 && hasWarm) score -= 10;
  } else if (undertone === "olive") {
    if (hasTeal || hasLilacOrPlum || hasBurgundy) {
      score += 18;
      undertoneHit = true;
    }
    if (hasWarmIvory && !hasHarshYellowGreen) score += 6;
    if (hasHarshYellowGreen) score -= 14;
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
  if (hasHarshYellowGreen) score -= 10;

  // Selective thresholds so only roughly the top 15–25% earn a badge
  let label: SkinFitLabel = null;
  if (score >= 76) {
    if (undertone === "cool" && (hasCool || hasBurgundy || hasLilacOrPlum)) {
      label = "Cool lift";
    } else if (undertone === "warm" && hasWarm) {
      label = hasWarmIvory && (depth === "brown" || depth === "deep")
        ? "Brightens you"
        : "Warm glow";
    } else if (maxLightGap >= 38 && minSkinDist >= 20) {
      label = depth === "fair" ? "Rich contrast" : "Brightens you";
    } else if (undertoneHit) {
      label = "Rich contrast";
    }
  } else if (score >= 68 && maxLightGap >= 42 && minSkinDist >= 22) {
    label = depth === "fair" ? "Rich contrast" : "Brightens you";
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
