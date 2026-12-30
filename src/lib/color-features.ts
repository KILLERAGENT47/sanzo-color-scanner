import { labToLch } from "./color-space";
import { deltaE2000 } from "./delta-e";
import type { Lab, LCh } from "./types";

/**
 * Pure CIELAB LCh colour-feature and cautious harmony scoring helpers.
 * Implements Spec v1.0 §4.1–§4.4.
 */

export const DEFAULT_NEUTRAL_CHROMA = 12;

export interface PairwiseColorFeatures {
  /** Circular hue distance in degrees [0..180], or null when either colour is near-neutral */
  readonly hueDistance: number | null;
  readonly lightnessDiff: number;
  readonly chromaDiff: number;
  readonly deltaE: number;
  readonly isNeutralPair: boolean;
}

export interface HarmonyProfileConfig {
  readonly id:
    | "balanced"
    | "complementary"
    | "analogous"
    | "triadic"
    | "tetradic"
    | "split_complementary"
    | "monochromatic";
  readonly targetAngle: number;
  readonly sigma: number;
  readonly targetLightnessDiff: number;
  readonly lightnessSigma: number;
  readonly targetChromaDiff: number;
  readonly chromaSigma: number;
}

export const HARMONY_PROFILES: Record<HarmonyProfileConfig["id"], HarmonyProfileConfig> = {
  balanced: {
    id: "balanced",
    targetAngle: 120,
    sigma: 65,
    targetLightnessDiff: 35,
    lightnessSigma: 28,
    targetChromaDiff: 22,
    chromaSigma: 24,
  },
  complementary: {
    id: "complementary",
    targetAngle: 180,
    sigma: 32,
    targetLightnessDiff: 40,
    lightnessSigma: 28,
    targetChromaDiff: 24,
    chromaSigma: 26,
  },
  analogous: {
    id: "analogous",
    targetAngle: 32,
    sigma: 24,
    targetLightnessDiff: 28,
    lightnessSigma: 22,
    targetChromaDiff: 18,
    chromaSigma: 20,
  },
  triadic: {
    id: "triadic",
    targetAngle: 120,
    sigma: 26,
    targetLightnessDiff: 32,
    lightnessSigma: 24,
    targetChromaDiff: 20,
    chromaSigma: 22,
  },
  tetradic: {
    id: "tetradic",
    targetAngle: 90,
    sigma: 28,
    targetLightnessDiff: 30,
    lightnessSigma: 24,
    targetChromaDiff: 20,
    chromaSigma: 22,
  },
  split_complementary: {
    id: "split_complementary",
    targetAngle: 150,
    sigma: 26,
    targetLightnessDiff: 35,
    lightnessSigma: 26,
    targetChromaDiff: 22,
    chromaSigma: 24,
  },
  monochromatic: {
    id: "monochromatic",
    targetAngle: 0,
    sigma: 22,
    targetLightnessDiff: 36,
    lightnessSigma: 22,
    targetChromaDiff: 18,
    chromaSigma: 18,
  },
};

/**
 * Circular hue distance in degrees [0, 180].
 * Spec v1.0 §4.1: d_h(h1, h2) = min(|h1 - h2|, 360 - |h1 - h2|).
 */
export function circularHueDistance(h1: number, h2: number): number {
  const a = ((h1 % 360) + 360) % 360;
  const b = ((h2 % 360) + 360) % 360;
  const diff = Math.abs(a - b);
  return Math.min(diff, 360 - diff);
}

/** Returns true when chroma C* is too low for reliable hue comparisons. */
export function isNearNeutralLch(
  lch: LCh,
  threshold = DEFAULT_NEUTRAL_CHROMA
): boolean {
  return lch[1] < threshold;
}

/** Computes pairwise feature vector [d_h, ΔL, ΔC, ΔE00] between two Lab D50 values. */
export function computePairwiseFeatures(
  labA: Lab,
  labB: Lab,
  neutralChroma = DEFAULT_NEUTRAL_CHROMA
): PairwiseColorFeatures {
  const lchA = labToLch(labA);
  const lchB = labToLch(labB);
  const neutral =
    isNearNeutralLch(lchA, neutralChroma) ||
    isNearNeutralLch(lchB, neutralChroma);

  return {
    hueDistance: neutral ? null : circularHueDistance(lchA[2], lchB[2]),
    lightnessDiff: Math.abs(lchA[0] - lchB[0]),
    chromaDiff: Math.abs(lchA[1] - lchB[1]),
    deltaE: deltaE2000(labA, labB),
    isNeutralPair: neutral,
  };
}

function gaussianResponse(value: number, target: number, sigma: number): number {
  const s = Math.max(1e-6, sigma);
  const z = (value - target) / s;
  return Math.exp(-z * z);
}

/**
 * Evaluates a cautious [0, 1] harmony score across a set of Lab D50 colours.
 * Down-weights/omits hue distance for near-neutral pairs (Spec v1.0 §4.4).
 */
export function scoreHarmonyFeatures(
  labs: readonly Lab[],
  profile: HarmonyProfileConfig = HARMONY_PROFILES.balanced
): {
  readonly hueScore: number;
  readonly lightnessBalance: number;
  readonly chromaBalance: number;
  readonly harmonyScore: number;
  readonly detectedPattern: string;
} {
  if (labs.length < 2) {
    return {
      hueScore: 0.5,
      lightnessBalance: 0.5,
      chromaBalance: 0.5,
      harmonyScore: 0.5,
      detectedPattern: "Single colour",
    };
  }

  let hueSum = 0;
  let hueCount = 0;
  let lightSum = 0;
  let chromaSum = 0;
  let pairCount = 0;
  const validHueDeltas: number[] = [];

  for (let i = 0; i < labs.length; i++) {
    for (let j = i + 1; j < labs.length; j++) {
      const f = computePairwiseFeatures(labs[i], labs[j]);
      pairCount++;
      lightSum += gaussianResponse(
        f.lightnessDiff,
        profile.targetLightnessDiff,
        profile.lightnessSigma
      );
      chromaSum += gaussianResponse(
        f.chromaDiff,
        profile.targetChromaDiff,
        profile.chromaSigma
      );
      if (f.hueDistance !== null) {
        validHueDeltas.push(f.hueDistance);
        hueSum += gaussianResponse(
          f.hueDistance,
          profile.targetAngle,
          profile.sigma
        );
        hueCount++;
      }
    }
  }

  const lightnessBalance = pairCount > 0 ? lightSum / pairCount : 0.5;
  const chromaBalance = pairCount > 0 ? chromaSum / pairCount : 0.5;
  // When all pairs involve neutrals, treat neutral harmony favourably rather than penalizing.
  const hueScore = hueCount > 0 ? hueSum / hueCount : 0.78;
  const harmonyScore =
    hueCount > 0
      ? 0.45 * hueScore + 0.35 * lightnessBalance + 0.2 * chromaBalance
      : 0.6 * lightnessBalance + 0.4 * chromaBalance;

  let detectedPattern = "Neutral balance";
  if (validHueDeltas.length > 0) {
    const maxD = Math.max(...validHueDeltas);
    const minD = Math.min(...validHueDeltas);
    if (maxD <= 22) detectedPattern = "Monochromatic";
    else if (maxD <= 58) detectedPattern = "Analogous";
    else if (validHueDeltas.length >= 3 && maxD >= 145 && minD <= 58) {
      detectedPattern = "Split-complementary";
    } else if (
      labs.length >= 4 &&
      validHueDeltas.length >= 6 &&
      maxD >= 150 &&
      minD >= 62 &&
      minD <= 118
    ) {
      detectedPattern = "Tetradic";
    } else if (
      validHueDeltas.length >= 3 &&
      validHueDeltas.every((d) => d >= 80 && d <= 155)
    ) {
      detectedPattern = "Triadic";
    } else if (maxD >= 145) detectedPattern = "Complementary";
    else detectedPattern = "Dynamic contrast";
  }

  return {
    hueScore: Math.max(0, Math.min(1, hueScore)),
    lightnessBalance: Math.max(0, Math.min(1, lightnessBalance)),
    chromaBalance: Math.max(0, Math.min(1, chromaBalance)),
    harmonyScore: Math.max(0, Math.min(1, harmonyScore)),
    detectedPattern,
  };
}
