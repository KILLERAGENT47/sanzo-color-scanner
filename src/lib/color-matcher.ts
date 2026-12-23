import { srgbToLabD50 } from "./color-space";
import { deltaE2000 } from "./delta-e";
import { getAllColors } from "./palette-index";
import type { ColorMatch, Lab, RGB } from "./types";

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
