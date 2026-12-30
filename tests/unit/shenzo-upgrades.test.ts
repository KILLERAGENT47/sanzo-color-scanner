import { describe, expect, it } from "vitest";
import {
  classifyTemperature,
  compareColorDistances,
  deltaE76,
  hsvCircularDistance,
  oklabDistance,
  rgbEuclideanDistance,
} from "@/lib/color-distance";
import {
  extractDominantPalette,
  kMeansClusterColors,
  medianCutQuantize,
} from "@/lib/color-extraction";
import { HARMONY_PROFILES, scoreHarmonyFeatures } from "@/lib/color-features";
import { srgbToLabD50 } from "@/lib/color-space";
import { evaluateOutfitCompatibility } from "@/lib/outfit-compatibility";
import { createDefaultOutfitPieces } from "@/lib/outfit-generator";
import {
  exportPaletteAsCssVars,
  exportPaletteAsSvg,
  exportPaletteAsTailwindConfig,
} from "@/lib/palette-export";
import type { RGB } from "@/lib/types";

function makeSolidPatch(width: number, height: number, bands: readonly { color: RGB; endX: number }[]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const band = bands.find((b) => x < b.endX) ?? bands[bands.length - 1];
      const i = (y * width + x) * 4;
      data[i] = band.color[0];
      data[i + 1] = band.color[1];
      data[i + 2] = band.color[2];
      data[i + 3] = 255;
    }
  }
  return { data, width, height };
}

describe("Multi-space colour distance & temperature", () => {
  it("returns zero across every metric for identical colours", () => {
    const navy: RGB = [27, 38, 59];
    const d = compareColorDistances(navy, navy);
    expect(d.rgbEuclidean).toBe(0);
    expect(d.hsvCircular).toBe(0);
    expect(d.deltaE76).toBe(0);
    expect(d.deltaE2000).toBe(0);
    expect(d.oklab).toBe(0);
  });

  it("handles circular red hue boundary across 355° vs 5° cleanly", () => {
    const r1: RGB = [255, 0, 22];
    const r2: RGB = [255, 22, 0];
    expect(hsvCircularDistance(r1, r2)).toBeLessThan(0.1);
    expect(oklabDistance(r1, r2)).toBeLessThan(0.1);
    expect(deltaE76(srgbToLabD50(r1), srgbToLabD50(r2))).toBeGreaterThan(0);
    expect(rgbEuclideanDistance([0, 0, 0], [255, 255, 255])).toBeCloseTo(441.67, 1);
  });

  it("classifies warm, cool, and neutral colours accurately", () => {
    expect(classifyTemperature(srgbToLabD50([128, 128, 128]))).toBe("neutral");
    expect(classifyTemperature(srgbToLabD50([200, 120, 45]))).toBe("warm");
    expect(classifyTemperature(srgbToLabD50([30, 80, 180]))).toBe("cool");
  });
});

describe("Deterministic K-means++ and median-cut extraction", () => {
  const twoTone = makeSolidPatch(40, 20, [
    { color: [20, 40, 90], endX: 30 }, // 75% navy
    { color: [230, 220, 200], endX: 40 }, // 25% cream
  ]);

  it("extracts exact two-tone shares deterministically with K-means++", () => {
    const first = extractDominantPalette(twoTone, { x: 0, y: 0, width: 1, height: 1 }, 2, "kmeans++");
    const second = extractDominantPalette(twoTone, { x: 0, y: 0, width: 1, height: 1 }, 2, "kmeans++");
    expect(first).toEqual(second);
    expect(first).toHaveLength(2);
    expect(first[0].share).toBeCloseTo(0.75, 1);
    expect(first[1].share).toBeCloseTo(0.25, 1);
  });

  it("supports median-cut quantization and single-colour edge case", () => {
    const pixels: RGB[] = Array.from({ length: 16 }, (_, i) =>
      i < 8 ? [240, 240, 240] : [18, 20, 24]
    );
    const cuts = medianCutQuantize(pixels, 2);
    expect(cuts).toHaveLength(2);
    const mono = kMeansClusterColors([[10, 10, 10], [10, 10, 10]], 3);
    expect(mono).toHaveLength(1);
    expect(mono[0].hex).toBe("#0a0a0a");
  });
});

describe("Tetradic harmony, 2-item outfits, compatibility & exporters", () => {
  it("classifies 4 evenly spaced hues as Tetradic", () => {
    const tetrad = [
      srgbToLabD50([200, 60, 60]),
      srgbToLabD50([140, 180, 45]),
      srgbToLabD50([45, 175, 185]),
      srgbToLabD50([125, 60, 190]),
    ];
    const res = scoreHarmonyFeatures(tetrad, HARMONY_PROFILES.tetradic);
    expect(res.detectedPattern).toBe("Tetradic");
    expect(res.harmonyScore).toBeGreaterThan(0.5);
  });

  it("creates 2-item default outfit blueprints", () => {
    const two = createDefaultOutfitPieces(2);
    expect(two).toHaveLength(2);
    expect(two.map((p) => p.role)).toEqual(["top", "trousers"]);
  });

  it("evaluates outfit compatibility and catches pattern conflicts", () => {
    const good = evaluateOutfitCompatibility([
      { role: "top", colorHex: "#1b263b" },
      { role: "trousers", colorHex: "#eae5dc" },
      { role: "footwear", colorHex: "#7d4825" },
    ]);
    expect(good.score).toBeGreaterThanOrEqual(75);
    expect(good.verdict).toBe("Well-balanced");
    expect(good.reasons.length).toBeGreaterThanOrEqual(2);

    const conflict = evaluateOutfitCompatibility([
      { role: "top", colorHex: "#1b263b", pattern: "stripe" },
      { role: "trousers", colorHex: "#36393f", pattern: "check" },
    ]);
    expect(conflict.verdict).toBe("Pattern conflict");
    expect(conflict.patternWarning).not.toBeNull();
  });

  it("exports palettes as valid CSS vars, Tailwind config, and SVG", () => {
    const sample = [
      { name: "Midnight Navy", hex: "#1B263B" },
      { name: "Cloud Dancer", hex: "#F0EEE9" },
    ];
    expect(exportPaletteAsCssVars(sample, "look")).toContain("--look-1-midnight-navy: #1b263b;");
    expect(exportPaletteAsTailwindConfig(sample, "look")).toContain('"2-cloud-dancer": "#f0eee9"');
    const svg = exportPaletteAsSvg(sample, "Test");
    expect(svg).toContain("<svg");
    expect(svg).toContain("#1b263b");
    expect(svg).toContain("</svg>");
  });
});
