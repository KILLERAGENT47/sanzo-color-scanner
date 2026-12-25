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
