/**
 * Centralized, versioned configuration for the hybrid outfit recommendation engine.
 * Spec v1.0 §6: starting weights are conservative baselines meant to be tuned
 * using explicit user feedback — never hard-coded inside domain logic.
 */

export interface RecommendationWeights {
  /** W: Perceptual match to curated Wada palette */
  readonly paletteMatch: number;
  /** C: Overall colour harmony feature score */
  readonly harmonyFeatures: number;
  /** H: Circular hue compatibility (down-weighted for neutrals) */
  readonly hueCompatibility: number;
  /** V: Lightness & chroma balance */
  readonly lightnessChromaBalance: number;
  /** R: Garment-role visual area balance */
  readonly roleAreaBalance: number;
  /** U: Deterministic user feedback preference */
  readonly userPreference: number;
  /** P: Explicit mismatch/extension/dislike penalties */
  readonly mismatchPenalties: number;
}

export interface RecommendationConfig {
  readonly version: string;
  readonly weights: RecommendationWeights;
  /** Scale factor tau for exp(-baseDistance / tau) */
  readonly paletteMatchTau: number;
  /** Scale factor tau for multi-garment assignment match */
  readonly assignmentTau: number;
  /** Number of nearest Wada dictionary colours retrieved in Stage A */
  readonly topKColors: number;
  /** Penalty for each unmatched scanned garment in assignment */
  readonly unmatchedPenalty: number;
  /** Maximum acceptable CIEDE2000 before treating a garment as unmatched */
  readonly maxAcceptableDeltaE: number;
  /** Weight of diversity distance in greedy reranking [0..1] */
  readonly diversityWeight: number;
  /** Minimum quality score [0..1] for diversity-reranked candidates */
  readonly minQualityThreshold: number;
  /** Maximum penalty applied when a palette is an algorithmic extension */
  readonly generatedExtensionPenalty: number;
}

export const RECOMMENDATION_CONFIG_VERSION = "1.0.0";

export const DEFAULT_RECOMMENDATION_CONFIG: RecommendationConfig = {
  version: RECOMMENDATION_CONFIG_VERSION,
  weights: {
    paletteMatch: 0.28,
    harmonyFeatures: 0.16,
    hueCompatibility: 0.10,
    lightnessChromaBalance: 0.16,
    roleAreaBalance: 0.12,
    userPreference: 0.18,
    mismatchPenalties: 0.24,
  },
  paletteMatchTau: 10,
  assignmentTau: 14,
  topKColors: 5,
  unmatchedPenalty: 28,
  maxAcceptableDeltaE: 26,
  diversityWeight: 0.22,
  minQualityThreshold: 0.35,
  generatedExtensionPenalty: 0.12,
};
