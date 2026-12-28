import { deltaE2000 } from "./delta-e";
import type { Lab, PaletteColorRecord } from "./types";

/**
 * Multi-garment minimum-cost assignment engine (Spec v1.0 §5.3).
 *
 * Builds cost matrix D[i, j] = CIEDE2000(garment_i, palette_j) and finds the
 * minimum-cost one-to-one assignment allowing:
 *   - unmatched garments with an explicit penalty (when n > m or D[i, j] > maxDeltaE)
 *   - unused palette swatches returned as missing-piece suggestions
 *   - per-garment importance weights w_i
 */

export interface ScannedGarmentInput {
  readonly id: string;
  readonly label?: string;
  readonly labD50: Lab;
  readonly hex: string;
  readonly weight?: number;
}

export interface GarmentPaletteMatch {
  readonly garmentId: string;
  readonly scannedHex: string;
  readonly assignedColor: PaletteColorRecord | null;
  /** CIEDE2000 between scanned garment and assigned palette swatch (null if unmatched) */
  readonly deltaE: number | null;
  readonly unmatched: boolean;
}

export interface MultiGarmentAssignmentResult {
  readonly costMatrix: readonly (readonly number[])[];
  readonly assignments: readonly GarmentPaletteMatch[];
  readonly unmatchedGarmentIds: readonly string[];
  readonly unusedPaletteColors: readonly PaletteColorRecord[];
  readonly totalCost: number;
  readonly assignmentMatch: number;
}

export interface AssignmentOptions {
  /** Scale factor tau in assignment_match = exp(-totalCost / tau) (default 14) */
  readonly tau?: number;
  /** Explicit cost penalty when leaving a garment unmatched (default 28) */
  readonly unmatchedPenalty?: number;
  /** Avoid forcing a match if CIEDE2000 exceeds this threshold (default 26) */
  readonly maxAcceptableDeltaE?: number;
}

/**
 * Finds the exact minimum-cost partial one-to-one assignment between
 * `n` scanned garments and `m` palette swatches.
 */
export function assignGarmentsToPalette(
  garments: readonly ScannedGarmentInput[],
  paletteColors: readonly PaletteColorRecord[],
  options: AssignmentOptions = {}
): MultiGarmentAssignmentResult {
  const tau = Math.max(1, options.tau ?? 14);
  const unmatchedPenalty = Math.max(1, options.unmatchedPenalty ?? 28);
  const maxAcceptableDeltaE = Math.max(1, options.maxAcceptableDeltaE ?? 26);

  const n = garments.length;
  const m = paletteColors.length;

  const costMatrix: number[][] = garments.map((g) =>
    paletteColors.map((p) => deltaE2000(g.labD50, p.labD50))
  );

  let bestCost = Infinity;
  let bestChoice: number[] = new Array(n).fill(-1);
  const currentChoice: number[] = new Array(n).fill(-1);
  const used = new Array<boolean>(m).fill(false);

  const search = (i: number, runningCost: number) => {
    if (runningCost >= bestCost) return;
    if (i === n) {
      bestCost = runningCost;
      bestChoice = [...currentChoice];
      return;
    }

    const w = garments[i].weight ?? 1;

    // Try matching garment i to every unused, acceptable palette swatch j
    for (let j = 0; j < m; j++) {
      if (used[j]) continue;
      const d = costMatrix[i][j];
      if (d > maxAcceptableDeltaE) continue;
      used[j] = true;
      currentChoice[i] = j;
      search(i + 1, runningCost + w * d);
      used[j] = false;
    }

    // Also allow leaving garment i unmatched with explicit penalty
    currentChoice[i] = -1;
    search(i + 1, runningCost + w * unmatchedPenalty);
  };

  search(0, 0);

  const usedIndices = new Set<number>();
  const assignments: GarmentPaletteMatch[] = garments.map((g, i) => {
    const j = bestChoice[i];
    if (j >= 0 && j < m) {
      usedIndices.add(j);
      return {
        garmentId: g.id,
        scannedHex: g.hex,
        assignedColor: paletteColors[j],
        deltaE: Number(costMatrix[i][j].toFixed(2)),
        unmatched: false,
      };
    }
    return {
      garmentId: g.id,
      scannedHex: g.hex,
      assignedColor: null,
      deltaE: null,
      unmatched: true,
    };
  });

  const unmatchedGarmentIds = assignments
    .filter((a) => a.unmatched)
    .map((a) => a.garmentId);

  const unusedPaletteColors = paletteColors.filter(
    (_, idx) => !usedIndices.has(idx)
  );

  const weightSum = garments.reduce((acc, g) => acc + (g.weight ?? 1), 0) || 1;
  const normalizedCost = bestCost / weightSum;
  const assignmentMatch = Math.exp(-normalizedCost / tau);

  return {
    costMatrix,
    assignments,
    unmatchedGarmentIds,
    unusedPaletteColors,
    totalCost: Number(bestCost.toFixed(2)),
    assignmentMatch: Math.max(0, Math.min(1, assignmentMatch)),
  };
}
