import { classifyTemperature, type ColorTemperature } from "./color-distance";
import { hexToRgb, labToLch, srgbToLabD50 } from "./color-space";
import { circularHueDistance, DEFAULT_NEUTRAL_CHROMA } from "./color-features";
import { deltaE2000 } from "./delta-e";
import type { GarmentPattern, GarmentRole } from "./types";

/**
 * Deterministic multi-item outfit compatibility evaluator.
 * Combines insights verified from reference repositories:
 *  - StyleSence: quick monochrome / balanced / high-contrast outfit verdict (upgraded from RGB to CIEDE2000)
 *  - dress-inventory: neutral-first anchor logic, tone-on-tone lightness spacing, pattern collision guards
 *  - Aurora: deterministic warm/cool balance & human-readable pairing rationale
 */

export interface OutfitCompatibilityInput {
  readonly role: GarmentRole;
  readonly label?: string;
  readonly colorHex: string;
  readonly pattern?: GarmentPattern;
}

export interface OutfitCompatibilityReport {
  /** Deterministic score in [0..100] */
  readonly score: number;
  readonly verdict: "Monochrome cohesive" | "Well-balanced" | "Bold contrast" | "Pattern conflict";
  readonly avgDeltaE: number;
  readonly lightnessSpan: number;
  readonly neutralCount: number;
  readonly temperatures: {
    readonly warm: number;
    readonly cool: number;
    readonly neutral: number;
  };
  readonly warmCoolBalance: "Warm-led" | "Cool-led" | "Neutral-led" | "Warm & cool contrast";
  readonly patternWarning: string | null;
  readonly reasons: readonly string[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function evaluateOutfitCompatibility(
  items: readonly OutfitCompatibilityInput[]
): OutfitCompatibilityReport {
  const parsed = items
    .map((item) => {
      const rgb = hexToRgb(item.colorHex);
      if (!rgb) return null;
      const lab = srgbToLabD50(rgb);
      const lch = labToLch(lab);
      const isNeutral = lch[1] < DEFAULT_NEUTRAL_CHROMA || lch[0] > 92 || lch[0] < 14;
      const temp: ColorTemperature = isNeutral ? "neutral" : classifyTemperature(lab);
      return { ...item, rgb, lab, lch, isNeutral, temp, pattern: item.pattern ?? "solid" };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (parsed.length < 2) {
    return {
      score: 70,
      verdict: "Well-balanced",
      avgDeltaE: 0,
      lightnessSpan: 0,
      neutralCount: parsed.filter((p) => p.isNeutral).length,
      temperatures: {
        warm: parsed.filter((p) => p.temp === "warm").length,
        cool: parsed.filter((p) => p.temp === "cool").length,
        neutral: parsed.filter((p) => p.temp === "neutral").length,
      },
      warmCoolBalance: "Neutral-led",
      patternWarning: null,
      reasons: ["Add at least two garments to evaluate outfit colour compatibility."],
    };
  }

  let deltaSum = 0;
  let pairs = 0;
  let maxHueDiff = 0;
  let minPairDeltaL = Infinity;

  for (let i = 0; i < parsed.length; i++) {
    for (let j = i + 1; j < parsed.length; j++) {
      const a = parsed[i];
      const b = parsed[j];
      deltaSum += deltaE2000(a.lab, b.lab);
      minPairDeltaL = Math.min(minPairDeltaL, Math.abs(a.lch[0] - b.lch[0]));
      if (!a.isNeutral && !b.isNeutral) {
        maxHueDiff = Math.max(maxHueDiff, circularHueDistance(a.lch[2], b.lch[2]));
      }
      pairs++;
    }
  }

  const avgDeltaE = deltaSum / Math.max(1, pairs);
  const lightnessValues = parsed.map((p) => p.lch[0]);
  const lightnessSpan = Math.max(...lightnessValues) - Math.min(...lightnessValues);

  const warm = parsed.filter((p) => p.temp === "warm").length;
  const cool = parsed.filter((p) => p.temp === "cool").length;
  const neutral = parsed.filter((p) => p.temp === "neutral").length;

  const warmCoolBalance: OutfitCompatibilityReport["warmCoolBalance"] =
    warm > 0 && cool > 0
      ? "Warm & cool contrast"
      : warm > neutral
        ? "Warm-led"
        : cool > neutral
          ? "Cool-led"
          : "Neutral-led";

  // Pattern compatibility (inspired by dress-inventory): at most 1 bold pattern unless textured
  const boldPatterns = parsed.filter(
    (p) => p.pattern === "print" || p.pattern === "check" || p.pattern === "stripe"
  );
  const patternWarning =
    boldPatterns.length >= 2
      ? `Multiple patterned pieces (${boldPatterns.map((p) => p.label ?? p.role).join(" + ")}) compete visually — pair bold prints with solids.`
      : null;

  // Score components (deterministic, documented weights)
  let score = 58;
  // Lightness separation (dress-inventory anti-mud rule)
  if (lightnessSpan >= 35) score += 16;
  else if (lightnessSpan >= 20) score += 10;
  else score -= 6;

  // Neutral anchor bonus
  if (neutral >= 1 && neutral < parsed.length) score += 14;
  else if (neutral === parsed.length) score += lightnessSpan >= 22 ? 12 : 4;

  // Chromatic hue harmony bonus / penalty
  const chromatic = parsed.length - neutral;
  if (chromatic >= 2) {
    if (maxHueDiff <= 22) score += minPairDeltaL >= 18 ? 10 : 2;
    else if (maxHueDiff <= 50) score += 8;
    else if (maxHueDiff >= 150) score += 9;
    else if (maxHueDiff >= 95 && maxHueDiff <= 140) score += 4;
    else score -= 4;
  }

  // Colour count discipline (more than 4 distinct non-neutral colours feels busy)
  if (chromatic >= 4) score -= 12;
  if (patternWarning) score -= 18;

  const finalScore = Math.round(clamp(score, 0, 100));

  let verdict: OutfitCompatibilityReport["verdict"] = "Well-balanced";
  if (patternWarning) verdict = "Pattern conflict";
  else if (avgDeltaE < 22) verdict = "Monochrome cohesive";
  else if (avgDeltaE <= 55 || (chromatic <= 2 && finalScore >= 75)) verdict = "Well-balanced";
  else verdict = "Bold contrast";

  const reasons: string[] = [];
  if (neutral >= 1) {
    reasons.push(
      `${neutral} neutral anchor ${neutral === 1 ? "piece keeps" : "pieces keep"} the outfit grounded.`
    );
  }
  if (lightnessSpan >= 30) {
    reasons.push(`Strong light-to-dark separation (ΔL* ${lightnessSpan.toFixed(0)}) creates crisp visual depth.`);
  } else {
    reasons.push(`Close lightness range (ΔL* ${lightnessSpan.toFixed(0)}) — mix fabric textures (knit, denim, twill).`);
  }
  reasons.push(`Temperature profile: ${warmCoolBalance} (${warm} warm, ${cool} cool, ${neutral} neutral).`);
  if (patternWarning) reasons.push(patternWarning);

  return {
    score: finalScore,
    verdict,
    avgDeltaE: Number(avgDeltaE.toFixed(1)),
    lightnessSpan: Number(lightnessSpan.toFixed(1)),
    neutralCount: neutral,
    temperatures: { warm, cool, neutral },
    warmCoolBalance,
    patternWarning,
    reasons,
  };
}
