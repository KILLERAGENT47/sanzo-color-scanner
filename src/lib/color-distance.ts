import {
  rgbToHsv,
  srgbChannelToLinear,
  srgbToLabD50,
} from "./color-space";
import { deltaE2000 } from "./delta-e";
import type { Lab, RGB } from "./types";

/**
 * Multi-space colour distance & perceptual comparison utilities.
 * Note: colour distance measures difference, NOT fashion compatibility.
 */

export type ColorTemperature = "warm" | "cool" | "neutral";

/** Euclidean RGB distance in [0..441.67]. Baseline only; not perceptually uniform. */
export function rgbEuclideanDistance(a: RGB, b: RGB): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Circular HSV distance weighted so hue wraps smoothly across 0/360°.
 * Returns normalized distance in [0..sqrt(3)].
 */
export function hsvCircularDistance(a: RGB, b: RGB): number {
  const [h1, s1, v1] = rgbToHsv(a);
  const [h2, s2, v2] = rgbToHsv(b);
  const rawHueDiff = Math.abs(h1 - h2);
  const dH = Math.min(rawHueDiff, 360 - rawHueDiff) / 180;
  // Scale hue difference down when either colour is low-saturation (hue is unstable near grey)
  const satFactor = Math.min(s1, s2) / 100;
  const hTerm = dH * satFactor;
  const dS = (s1 - s2) / 100;
  const dV = (v1 - v2) / 100;
  return Math.sqrt(hTerm * hTerm + dS * dS + dV * dV);
}

/** CIE76 Euclidean distance in CIELAB space. */
export function deltaE76(a: Lab, b: Lab): number {
  const dL = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

/** Converts 8-bit sRGB to Björn Ottosson's OKLab [L, a, b]. */
export function srgbToOklab(rgb: RGB): readonly [number, number, number] {
  const r = srgbChannelToLinear(rgb[0] / 255);
  const g = srgbChannelToLinear(rgb[1] / 255);
  const b = srgbChannelToLinear(rgb[2] / 255);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return [
    0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  ];
}

/** Perceptual Euclidean distance in OKLab space (~0..1.4). */
export function oklabDistance(a: RGB, b: RGB): number {
  const la = srgbToOklab(a);
  const lb = srgbToOklab(b);
  const dL = la[0] - lb[0];
  const da = la[1] - lb[1];
  const db = la[2] - lb[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

/**
 * Classifies perceptual colour temperature from CIELAB (D50) chroma and b/a warmth axis.
 */
export function classifyTemperature(lab: Lab, neutralChroma = 12): ColorTemperature {
  const chroma = Math.hypot(lab[1], lab[2]);
  if (chroma < neutralChroma) return "neutral";
  // Positive b* (yellow) & positive a* (red) read warm; negative b* (blue) & green-blue read cool
  const warmth = lab[2] * 0.75 + lab[1] * 0.25;
  if (warmth > 5) return "warm";
  if (warmth < -5) return "cool";
  return "neutral";
}

/**
 * Computes all distance metrics side by side for analysis, testing, and debugging.
 */
export function compareColorDistances(a: RGB, b: RGB): {
  readonly rgbEuclidean: number;
  readonly hsvCircular: number;
  readonly deltaE76: number;
  readonly deltaE2000: number;
  readonly oklab: number;
} {
  const labA = srgbToLabD50(a);
  const labB = srgbToLabD50(b);
  return {
    rgbEuclidean: rgbEuclideanDistance(a, b),
    hsvCircular: hsvCircularDistance(a, b),
    deltaE76: deltaE76(labA, labB),
    deltaE2000: deltaE2000(labA, labB),
    oklab: oklabDistance(a, b),
  };
}
