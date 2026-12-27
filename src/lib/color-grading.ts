/**
 * OKLCH conversion & CIE D65 Anti-Mud palette grading engine.
 *
 * Implements the quantitative wearability heuristic from the Non-Sanzo Menswear
 * Lookbook & Grading Audit:
 *   score = min(100, 50 + (ΔL_span * 0.45) + (min(MaxWCAG, 10) * 1.2) + (min(Min_ΔL, 15) * 0.35))
 *
 * Kept strictly independent from Sanzo dictionary records.
 */

export interface PaletteGradingResult {
  score: number;
  deltaLSpan: number;
  maxWcag: number;
  minDeltaL: number;
  verdict: "Crisp contrast" | "Balanced" | "Tonal — mix textures";
  warning: string | null;
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const n = Number.parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** WCAG 2.1 relative luminance (0 = black, 1 = white) */
export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb01(hex).map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.1 contrast ratio between two sRGB hex colours */
export function getWcagContrast(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Convert sRGB hex to CIELAB D65 lightness L* (0..100) */
export function getLabD65Lightness(hex: string): number {
  const [r, g, b] = hexToRgb01(hex).map(srgbToLinear);
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const epsilon = 216 / 24389;
  const kappa = 24389 / 27;
  const fy = y > epsilon ? Math.cbrt(y) : (kappa * y + 16) / 116;
  return 116 * fy - 16;
}

/** Convert sRGB hex to OKLCH [L (0..1), C, H° (0..360)] — hue-linear near blues/purples */
export function hexToOklch(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb01(hex).map(srgbToLinear);
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bk = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.sqrt(a * a + bk * bk);
  let H = (Math.atan2(bk, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [
    Math.round(L * 1000) / 1000,
    Math.round(C * 1000) / 1000,
    Math.round(H * 10) / 10,
  ];
}

/** Compute Anti-Mud wearability grading for any 2-4 colour outfit palette */
export function scorePaletteGrading(hexes: readonly string[]): PaletteGradingResult {
  if (hexes.length < 2) {
    return {
      score: 50,
      deltaLSpan: 0,
      maxWcag: 1,
      minDeltaL: 0,
      verdict: "Tonal — mix textures",
      warning: null,
    };
  }

  const lightness = hexes.map(getLabD65Lightness);
  const deltaLSpan = Math.max(...lightness) - Math.min(...lightness);

  let maxWcag = 1;
  let minDeltaL = Infinity;
  for (let i = 0; i < hexes.length; i++) {
    for (let j = i + 1; j < hexes.length; j++) {
      maxWcag = Math.max(maxWcag, getWcagContrast(hexes[i], hexes[j]));
      minDeltaL = Math.min(minDeltaL, Math.abs(lightness[i] - lightness[j]));
    }
  }

  const rawScore =
    50 +
    deltaLSpan * 0.45 +
    Math.min(maxWcag, 10) * 1.2 +
    Math.min(minDeltaL, 15) * 0.35;
  const score = Math.round(Math.min(100, rawScore) * 10) / 10;

  let verdict: PaletteGradingResult["verdict"] = "Balanced";
  if (score >= 85) verdict = "Crisp contrast";
  else if (minDeltaL < 4 || maxWcag < 2.5) verdict = "Tonal — mix textures";

  let warning: string | null = null;
  if (minDeltaL < 4) {
    warning =
      "Two pieces sit close in brightness — pair matte wool or cotton with smooth fabrics so they stay distinct.";
  } else if (maxWcag < 2.5) {
    warning =
      "Low-contrast tonal look — sharpen it with texture contrast or a lighter collar/belt break.";
  }

  return {
    score,
    deltaLSpan: Math.round(deltaLSpan * 10) / 10,
    maxWcag: Math.round(maxWcag * 100) / 100,
    minDeltaL: Math.round(minDeltaL * 10) / 10,
    verdict,
    warning,
  };
}
