import { srgbToLabD50 } from "./color-space";
import { deltaE2000 } from "./delta-e";
import {
  filterPalettesByColorsAndSize,
  getAllColors,
  getColorByHex,
} from "./palette-index";
import type { ColorMatch, Lab, PaletteSize, RGB } from "./types";

function toConfidenceLabel(deltaE: number): ColorMatch["confidenceLabel"] {
  if (deltaE <= 4) return "Very close";
  if (deltaE <= 10) return "Close";
  return "Approximate";
}

export function findClosestColorsFromLab(targetLab: Lab, limit = 3): ColorMatch[] {
  const matches = getAllColors().map((color) => {
    const distance = deltaE2000(targetLab, color.labD50);
    return {
      color,
      deltaE: Number(distance.toFixed(2)),
      confidenceLabel: toConfidenceLabel(distance),
    };
  });

  matches.sort((a, b) => a.deltaE - b.deltaE);
  return matches.slice(0, Math.max(1, limit));
}

export function findClosestColors(rgb: RGB, limit = 3): ColorMatch[] {
  return findClosestColorsFromLab(srgbToLabD50(rgb), limit);
}

/**
 * When a dictionary colour has 0 original palettes of a requested size
 * (or when pairing with a second colour yields 0 matches), find the nearest
 * alternative dictionary colour (by CIEDE2000) that DOES produce results.
 */
export function findNearestColorWithPaletteSize(
  baseColorHex: string,
  size: PaletteSize,
  companionHex?: string | null
): ColorMatch | null {
  const source = getColorByHex(baseColorHex);
  if (!source) return null;

  const candidates = getAllColors()
    .filter((color) => color.hex !== source.hex)
    .map((color) => {
      const distance = deltaE2000(source.labD50, color.labD50);
      return {
        color,
        deltaE: Number(distance.toFixed(2)),
        confidenceLabel: toConfidenceLabel(distance),
      };
    })
    .sort((a, b) => a.deltaE - b.deltaE);

  for (const candidate of candidates) {
    const hexes = companionHex
      ? [candidate.color.hex, companionHex]
      : [candidate.color.hex];
    if (filterPalettesByColorsAndSize(hexes, size).length > 0) {
      return candidate;
    }
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Spec v1.0 §5.1–§5.2 Two-stage approximate palette retrieval               */
/* -------------------------------------------------------------------------- */

export interface RetrievedPaletteCandidate {
  readonly paletteId: number;
  readonly isExactMatch: boolean;
  /** Minimum CIEDE2000 from scanned Lab D50 to any swatch in the palette */
  readonly baseDistance: number;
  /** Exponential similarity score exp(-base_distance / tau) in (0, 1] */
  readonly baseMatch: number;
  /** Closest dictionary swatch inside this palette */
  readonly matchedColorHex: string;
  readonly matchedColorName: string;
}

export interface ApproximateRetrievalOptions {
  /** Number of closest dictionary colours retained in Stage A (default 5) */
  readonly topK?: number;
  /** Scale parameter tau for exp(-base_distance / tau) (default 10) */
  readonly tau?: number;
  /** Exact confirmed dictionary hex (preferred before approximate fallback) */
  readonly exactConfirmedHex?: string;
  /** Optional filter for original Wada swatch count (2, 3, or 4) */
  readonly size?: PaletteSize;
}

/**
 * Two-stage retrieval:
 *   Stage A: retain top-K nearest dictionary colours by CIEDE2000 (Lab D50).
 *   Stage B: retrieve all original Wada palettes containing each candidate,
 *            scoring each with base_match(P, x) = exp(-base_distance(P, x) / τ).
 *
 * Never silently replaces the scanned colour; always surfaces baseDistance.
 */
export function retrievePalettesForScannedLab(
  scannedLabD50: Lab,
  options: ApproximateRetrievalOptions = {}
): readonly RetrievedPaletteCandidate[] {
  const topK = Math.max(1, options.topK ?? 5);
  const tau = Math.max(1, options.tau ?? 10);
  const confirmedHex = options.exactConfirmedHex
    ? getColorByHex(options.exactConfirmedHex)?.hex
    : undefined;

  const nearest = findClosestColorsFromLab(scannedLabD50, topK);
  const candidateMap = new Map<string, { hex: string; name: string; distance: number; exact: boolean }>();

  if (confirmedHex) {
    const confirmed = getColorByHex(confirmedHex);
    if (confirmed) {
      candidateMap.set(confirmed.hex, {
        hex: confirmed.hex,
        name: confirmed.name,
        distance: deltaE2000(scannedLabD50, confirmed.labD50),
        exact: true,
      });
    }
  }

  for (const m of nearest) {
    const existing = candidateMap.get(m.color.hex);
    if (!existing) {
      candidateMap.set(m.color.hex, {
        hex: m.color.hex,
        name: m.color.name,
        distance: deltaE2000(scannedLabD50, m.color.labD50),
        exact: m.color.hex === confirmedHex,
      });
    }
  }

  const bestByPalette = new Map<number, RetrievedPaletteCandidate>();
  for (const cand of candidateMap.values()) {
    const palettes = options.size
      ? filterPalettesByColorsAndSize([cand.hex], options.size)
      : getAllColors()
          .find((c) => c.hex === cand.hex)
          ?.combinations.map((id) => ({ id })) ?? [];

    for (const p of palettes) {
      const baseMatch = Math.exp(-cand.distance / tau);
      const existing = bestByPalette.get(p.id);
      if (
        !existing ||
        (cand.exact && !existing.isExactMatch) ||
        (cand.exact === existing.isExactMatch && cand.distance < existing.baseDistance)
      ) {
        bestByPalette.set(p.id, {
          paletteId: p.id,
          isExactMatch: cand.exact,
          baseDistance: cand.distance,
          baseMatch,
          matchedColorHex: cand.hex,
          matchedColorName: cand.name,
        });
      }
    }
  }

  return Array.from(bestByPalette.values()).sort((a, b) => {
    if (a.isExactMatch !== b.isExactMatch) return a.isExactMatch ? -1 : 1;
    return a.baseDistance - b.baseDistance;
  });
}

