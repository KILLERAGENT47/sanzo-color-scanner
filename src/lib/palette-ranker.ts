import roleRules from "@/data/role-rules.json";
import { labToLch } from "./color-space";
import {
  HARMONY_PROFILES,
  scoreHarmonyFeatures,
  type HarmonyProfileConfig,
} from "./color-features";
import { deltaE2000 } from "./delta-e";
import { computeUserPreferenceScore } from "./feedback";
import type { GeneratedOutfitCandidate } from "./outfit-generator";
import {
  DEFAULT_RECOMMENDATION_CONFIG,
  type RecommendationConfig,
} from "./recommendation-config";
import type {
  RecommendationExplanation,
  ScoreBreakdown,
  UserFeedbackEvent,
} from "./types";

/**
 * Hybrid palette ranker & greedy diversity reranker (Spec v1.0 §6).
 *
 * Score formula:
 *   S = w1*W + w2*C + w3*H + w4*V + w5*R + w6*U - w7*P
 * Every component is normalized to [0, 1] and stored for full explainability.
 */

export interface RankedOutfitRecommendation {
  readonly candidate: GeneratedOutfitCandidate;
  readonly scoreBreakdown: ScoreBreakdown;
  readonly explanation: RecommendationExplanation;
  readonly configVersion: string;
  readonly isExactBaseMatch: boolean;
  readonly baseDistance: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

/** Measures how well large-area roles (outerwear/trousers) hold calmer, lower-chroma colours. */
function computeRoleAreaBalance(candidate: GeneratedOutfitCandidate): number {
  const colorByHex = new Map(
    candidate.paletteRecord.colors.map((c) => [c.hex, c])
  );
  let weightedSum = 0;
  let totalArea = 0;

  for (const piece of candidate.pieces) {
    const hex = piece.assignedPaletteColorHex ?? piece.colorHex;
    const color = hex ? colorByHex.get(hex) : undefined;
    if (!color) continue;
    const rule = roleRules.roles[piece.role];
    const area = rule?.areaWeight ?? 0.1;
    const chroma = labToLch(color.labD50)[1];
    // High-chroma shades score better on small accents; calm shades on big outerwear/trousers.
    const suitability = rule?.preferNeutral
      ? clamp01(1 - Math.max(0, chroma - 16) / 68)
      : clamp01(0.75 + Math.min(0.25, chroma / 120));
    weightedSum += area * suitability;
    totalArea += area;
  }

  return totalArea > 0 ? clamp01(weightedSum / totalArea) : 0.65;
}

export function scoreAndExplainCandidate(
  candidate: GeneratedOutfitCandidate,
  options: {
    readonly paletteMatchScore: number;
    readonly baseDistance: number;
    readonly isExactBaseMatch: boolean;
    readonly unmatchedCount?: number;
    readonly harmonyProfile?: HarmonyProfileConfig;
    readonly feedbackEvents?: readonly UserFeedbackEvent[];
    readonly config?: RecommendationConfig;
  }
): RankedOutfitRecommendation {
  const config = options.config ?? DEFAULT_RECOMMENDATION_CONFIG;
  const profile = options.harmonyProfile ?? HARMONY_PROFILES.balanced;
  const labs = candidate.paletteRecord.colors.map((c) => c.labD50);
  const harmony = scoreHarmonyFeatures(labs, profile);

  const W = clamp01(options.paletteMatchScore);
  const C = clamp01(harmony.harmonyScore);
  const H = clamp01(harmony.hueScore);
  const V = clamp01((harmony.lightnessBalance + harmony.chromaBalance) / 2);
  const R = computeRoleAreaBalance(candidate);

  const { score: U, explicitDislike } = computeUserPreferenceScore(
    candidate.paletteRecord.id,
    candidate.paletteRecord.sourcePaletteId,
    candidate.paletteRecord.colors.map((c) => c.hex),
    options.feedbackEvents ?? []
  );

  // Explicit penalties: unmatched garments, generated extensions, explicit dislikes
  let penalty = 0;
  if (candidate.isGeneratedExtension) {
    penalty += config.generatedExtensionPenalty;
  }
  if ((options.unmatchedCount ?? 0) > 0) {
    penalty += Math.min(0.6, (options.unmatchedCount ?? 0) * 0.22);
  }
  if (explicitDislike) {
    penalty += 0.45;
  }
  const P = clamp01(penalty);

  const w = config.weights;
  const rawTotal =
    w.paletteMatch * W +
    w.harmonyFeatures * C +
    w.hueCompatibility * H +
    w.lightnessChromaBalance * V +
    w.roleAreaBalance * R +
    w.userPreference * U -
    w.mismatchPenalties * P;

  const totalScore = clamp01(rawTotal);

  const positives: string[] = [];
  const negatives: string[] = [];

  if (options.isExactBaseMatch) {
    positives.push(
      `Exact member of original Wada palette #${candidate.paletteRecord.sourcePaletteId}.`
    );
  } else if (W >= 0.72) {
    positives.push(
      `Close perceptual match (ΔE ${options.baseDistance.toFixed(1)}) to a Wada swatch.`
    );
  } else {
    negatives.push(
      `Approximate match (ΔE ${options.baseDistance.toFixed(1)}) — confirm swatch under daylight.`
    );
  }

  positives.push(`${harmony.detectedPattern} hue relationship.`);
  if (V >= 0.68) positives.push("Well-separated lightness and chroma balance.");
  else negatives.push("Lightness or chroma values sit close — vary fabric texture.");

  if (R >= 0.72) {
    positives.push("Calm anchor colours placed on larger garment roles.");
  }

  if (candidate.hasRepeatedColors) {
    positives.push(
      `Repeats a neutral swatch across ${candidate.repeatedCount + 1} pieces for cohesion.`
    );
  }

  if (candidate.isGeneratedExtension) {
    negatives.push(
      "Includes 1 app-generated bridge colour beyond the original Wada palette."
    );
  }

  if (explicitDislike) {
    negatives.push("Previously disliked — ranked lower.");
  }

  const sourceSummary = candidate.isGeneratedExtension
    ? `App-generated extension of Wada #${candidate.paletteRecord.sourcePaletteId}`
    : `Original Wada palette #${candidate.paletteRecord.sourcePaletteId} (${candidate.paletteRecord.originalSize} colours)`;

  const explanation: RecommendationExplanation = {
    headline: `${harmony.detectedPattern} · ${candidate.uniqueColorCount} unique colours for ${candidate.pieceCount} pieces`,
    harmonyProfile: profile.id,
    sourceSummary,
    positives,
    negatives,
    hasRepeatedColors: candidate.hasRepeatedColors,
    isGeneratedExtension: candidate.isGeneratedExtension,
    repeatedCount: candidate.repeatedCount,
  };

  const scoreBreakdown: ScoreBreakdown = {
    paletteMatch: Number(W.toFixed(3)),
    harmonyFeatures: Number(C.toFixed(3)),
    hueCompatibility: Number(H.toFixed(3)),
    lightnessChromaBalance: Number(V.toFixed(3)),
    roleAreaBalance: Number(R.toFixed(3)),
    userPreference: Number(U.toFixed(3)),
    mismatchPenalties: Number(P.toFixed(3)),
    totalScore: Number(totalScore.toFixed(3)),
  };

  return {
    candidate,
    scoreBreakdown,
    explanation,
    configVersion: config.version,
    isExactBaseMatch: options.isExactBaseMatch,
    baseDistance: Number(options.baseDistance.toFixed(2)),
  };
}

/**
 * Average minimum CIEDE2000 distance between two palettes, normalized to [0, 1].
 */
function paletteDiversityDistance(
  a: RankedOutfitRecommendation,
  b: RankedOutfitRecommendation
): number {
  const colorsA = a.candidate.paletteRecord.colors;
  const colorsB = b.candidate.paletteRecord.colors;
  if (colorsA.length === 0 || colorsB.length === 0) return 0;

  let sum = 0;
  for (const ca of colorsA) {
    let minD = Infinity;
    for (const cb of colorsB) {
      const d = deltaE2000(ca.labD50, cb.labD50);
      if (d < minD) minD = d;
    }
    sum += minD;
  }
  const avg = sum / colorsA.length;
  return clamp01(avg / 38);
}

/**
 * Greedy diversity reranker (Spec v1.0 §6): avoids returning near-identical
 * variations in the top results while maintaining a minimum quality threshold.
 */
export function diversityRerank(
  ranked: readonly RankedOutfitRecommendation[],
  limit = 12,
  config: RecommendationConfig = DEFAULT_RECOMMENDATION_CONFIG
): RankedOutfitRecommendation[] {
  const eligible = [...ranked]
    .filter((r) => r.scoreBreakdown.totalScore >= config.minQualityThreshold)
    .sort((a, b) => b.scoreBreakdown.totalScore - a.scoreBreakdown.totalScore);

  const pool =
    eligible.length > 0
      ? eligible
      : [...ranked].sort(
          (a, b) => b.scoreBreakdown.totalScore - a.scoreBreakdown.totalScore
        );

  const selected: RankedOutfitRecommendation[] = [];
  const remaining = [...pool];

  while (selected.length < limit && remaining.length > 0) {
    let bestIdx = 0;
    let bestCombined = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      let divBonus = 1;
      if (selected.length > 0) {
        let minDist = Infinity;
        for (const chosen of selected) {
          const dist = paletteDiversityDistance(cand, chosen);
          if (dist < minDist) minDist = dist;
        }
        divBonus = minDist;
      }

      const combined =
        (1 - config.diversityWeight) * cand.scoreBreakdown.totalScore +
        config.diversityWeight * divBonus;
      if (combined > bestCombined) {
        bestCombined = combined;
        bestIdx = i;
      }
    }

    selected.push(remaining.splice(bestIdx, 1)[0]);
  }

  return selected;
}
