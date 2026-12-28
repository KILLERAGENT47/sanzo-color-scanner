import { deltaE2000 } from "./delta-e";
import type { Lab, SampleQuality } from "./types";

/**
 * Qualitative scan-confidence & multi-frame stability estimation (Spec v1.0 §7.3).
 *
 * IMPORTANT: Never displays fabricated confidence percentages. Until calibrated
 * against repeated real-world garment measurements, returns qualitative labels.
 */

export type ScanConfidenceLabel =
  | "Stable scan"
  | "Moderate uncertainty"
  | "Poor lighting"
  | "Manual confirmation recommended";

export interface ScanConfidenceInput {
  readonly sampleSpreadDeltaE: number;
  readonly nearestGapDeltaE: number;
  readonly quality?: SampleQuality;
  readonly referencePatchPresent?: boolean;
  readonly frameSpreadDeltaE?: number;
}

export interface ScanConfidenceEstimate {
  readonly label: ScanConfidenceLabel;
  readonly reasons: readonly string[];
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Computes median CIEDE2000 spread of sample pixels around the representative Lab D50 colour.
 */
export function computeSampleSpread(
  samplesLabD50: readonly Lab[],
  representativeLabD50: Lab
): number {
  if (samplesLabD50.length === 0) return 0;
  const distances = samplesLabD50.map((s) =>
    deltaE2000(s, representativeLabD50)
  );
  return Number(median(distances).toFixed(2));
}

/**
 * Compares multiple repeated camera frames in Lab D50 to detect auto-exposure
 * or auto-white-balance drift between captures.
 */
export function evaluateMultiFrameStability(framesLabD50: readonly Lab[]): {
  readonly frameCount: number;
  readonly medianFrameSpread: number;
  readonly maxFrameDeltaE: number;
  readonly isStable: boolean;
  readonly warning?: string;
} {
  if (framesLabD50.length <= 1) {
    return {
      frameCount: framesLabD50.length,
      medianFrameSpread: 0,
      maxFrameDeltaE: 0,
      isStable: true,
    };
  }

  const medLab: Lab = [
    median(framesLabD50.map((f) => f[0])),
    median(framesLabD50.map((f) => f[1])),
    median(framesLabD50.map((f) => f[2])),
  ];

  const distances = framesLabD50.map((f) => deltaE2000(f, medLab));
  const medianFrameSpread = Number(median(distances).toFixed(2));
  const maxFrameDeltaE = Number(Math.max(...distances).toFixed(2));
  const isStable = medianFrameSpread <= 2.5 && maxFrameDeltaE <= 5.0;

  return {
    frameCount: framesLabD50.length,
    medianFrameSpread,
    maxFrameDeltaE,
    isStable,
    warning: isStable
      ? undefined
      : "Camera exposure or white balance shifted between frames — hold steady in even daylight.",
  };
}

/**
 * Produces a qualitative scan-confidence label (never a fake percentage).
 */
export function estimateScanConfidence(
  input: ScanConfidenceInput
): ScanConfidenceEstimate {
  const reasons: string[] = [];

  if (input.quality?.warning === "shadow") {
    reasons.push("Deep shadow detected — move toward indirect daylight.");
    return { label: "Poor lighting", reasons };
  }

  if (input.quality?.warning === "overexposed") {
    reasons.push("Strong reflection or glare detected — tilt fabric slightly.");
    return { label: "Poor lighting", reasons };
  }

  if (input.quality?.warning === "mixed") {
    reasons.push("Mixed or patterned region — confirm or select a smaller solid spot.");
    return { label: "Manual confirmation recommended", reasons };
  }

  if (
    input.frameSpreadDeltaE !== undefined &&
    input.frameSpreadDeltaE > 3.5
  ) {
    reasons.push(
      `Frame-to-frame drift (ΔE ${input.frameSpreadDeltaE.toFixed(1)}) indicates unstable lighting.`
    );
    return { label: "Moderate uncertainty", reasons };
  }

  if (input.sampleSpreadDeltaE > 6) {
    reasons.push(
      `Wide colour spread across sampled pixels (median ΔE ${input.sampleSpreadDeltaE.toFixed(1)}).`
    );
    return { label: "Manual confirmation recommended", reasons };
  }

  if (input.nearestGapDeltaE < 1.2) {
    reasons.push(
      "Two dictionary colours sit very close to this reading — verify visually."
    );
    return { label: "Moderate uncertainty", reasons };
  }

  if (input.sampleSpreadDeltaE > 3.2) {
    reasons.push("Minor lighting or weave variation across the selected area.");
    return { label: "Moderate uncertainty", reasons };
  }

  if (input.referencePatchPresent) {
    reasons.push("White-balance reference applied to linear light.");
  } else {
    reasons.push("Consistent sample (no neutral card — daylight recommended).");
  }

  return { label: "Stable scan", reasons };
}
