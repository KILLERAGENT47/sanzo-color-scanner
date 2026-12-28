import { hexToRgb, srgbToLabD50 } from "./color-space";
import { HARMONY_PROFILES, type HarmonyProfileConfig } from "./color-features";
import { retrievePalettesForScannedLab } from "./color-matcher";
import { assignGarmentsToPalette } from "./outfit-assignment";
import {
  generateOutfitForPalette,
  type FivePieceStrategy,
} from "./outfit-generator";
import { getPaletteRecordById } from "./palette-index";
import {
  diversityRerank,
  scoreAndExplainCandidate,
  type RankedOutfitRecommendation,
} from "./palette-ranker";
import {
  DEFAULT_RECOMMENDATION_CONFIG,
  type RecommendationConfig,
} from "./recommendation-config";
import type { OutfitPiece, UserFeedbackEvent } from "./types";

/**
 * Unified Recommendation Engine orchestrating:
 *   1. Two-stage retrieval (exact + top-K approximate Wada matches)
 *   2. Multi-garment minimum-cost assignment when multiple pieces have colours
 *   3. Dynamic 3/4/5-piece outfit generation (repeat neutral or generated bridge)
 *   4. Hybrid scoring + explainability + greedy diversity reranking
 */

export interface RecommendationRequest {
  readonly pieces: readonly OutfitPiece[];
  readonly harmonyProfileId?: HarmonyProfileConfig["id"];
  readonly fivePieceStrategy?: FivePieceStrategy;
  readonly feedbackEvents?: readonly UserFeedbackEvent[];
  readonly config?: RecommendationConfig;
  readonly limit?: number;
}

export function generateRankedRecommendations(
  request: RecommendationRequest
): RankedOutfitRecommendation[] {
  const config = request.config ?? DEFAULT_RECOMMENDATION_CONFIG;
  const profile =
    HARMONY_PROFILES[request.harmonyProfileId ?? "balanced"] ??
    HARMONY_PROFILES.balanced;
  const strategy = request.fivePieceStrategy ?? "repeat_neutral";
  const limit = request.limit ?? 10;

  const coloredPieces = request.pieces
    .map((p) => {
      if (!p.colorHex) return null;
      const rgb = hexToRgb(p.colorHex);
      if (!rgb) return null;
      return {
        id: p.id,
        label: p.label ?? p.role,
        hex: p.colorHex,
        labD50: srgbToLabD50(rgb),
        weight: p.locked ? 1.4 : 1,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (coloredPieces.length === 0) return [];

  // Stage A+B: retrieve Wada candidate palette IDs across all scanned/selected pieces
  const candidateMap = new Map<
    number,
    { isExact: boolean; minDistance: number; bestMatch: number }
  >();

  for (const piece of coloredPieces) {
    const retrieved = retrievePalettesForScannedLab(piece.labD50, {
      topK: config.topKColors,
      tau: config.paletteMatchTau,
      exactConfirmedHex: piece.hex,
    });
    for (const r of retrieved) {
      const existing = candidateMap.get(r.paletteId);
      if (
        !existing ||
        (r.isExactMatch && !existing.isExact) ||
        r.baseDistance < existing.minDistance
      ) {
        candidateMap.set(r.paletteId, {
          isExact: existing ? existing.isExact || r.isExactMatch : r.isExactMatch,
          minDistance: existing
            ? Math.min(existing.minDistance, r.baseDistance)
            : r.baseDistance,
          bestMatch: existing
            ? Math.max(existing.bestMatch, r.baseMatch)
            : r.baseMatch,
        });
      }
    }
  }

  const scored: RankedOutfitRecommendation[] = [];
  for (const [paletteId, meta] of candidateMap.entries()) {
    const record = getPaletteRecordById(paletteId);
    if (!record) continue;

    let paletteMatchScore = meta.bestMatch;
    let unmatchedCount = 0;

    if (coloredPieces.length >= 2) {
      const assignment = assignGarmentsToPalette(coloredPieces, record.colors, {
        tau: config.assignmentTau,
        unmatchedPenalty: config.unmatchedPenalty,
        maxAcceptableDeltaE: config.maxAcceptableDeltaE,
      });
      paletteMatchScore = assignment.assignmentMatch;
      unmatchedCount = assignment.unmatchedGarmentIds.length;
    }

    const generated = generateOutfitForPalette(request.pieces, record, {
      strategy,
    });

    scored.push(
      scoreAndExplainCandidate(generated, {
        paletteMatchScore,
        baseDistance: meta.minDistance,
        isExactBaseMatch: meta.isExact,
        unmatchedCount,
        harmonyProfile: profile,
        feedbackEvents: request.feedbackEvents,
        config,
      })
    );
  }

  return diversityRerank(scored, limit, config);
}
