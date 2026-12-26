import { describe, expect, it } from "vitest";
import { getAllPalettes } from "@/lib/palette-index";
import {
  computeItaAngle,
  computeSkinHueAngle,
  estimateSkinProfileFromRgb,
  getAllMonkSwatches,
  getDepthGroup,
  getSkinStyleGuide,
  scorePaletteForSkin,
  sortPalettesForSkin,
} from "@/lib/skin-tone";
import { importBackupJson } from "@/lib/storage";
import type { SkinToneProfile } from "@/lib/types";

describe("Monk scale & D65 skin colorimetry", () => {
  it("loads all 10 official Monk swatches and 16 style guides", () => {
    const swatches = getAllMonkSwatches();
    expect(swatches).toHaveLength(10);
    expect(swatches[0].hex).toBe("#f6ede4");
    expect(swatches[9].hex).toBe("#292420");

    for (const depth of ["fair", "wheatish", "brown", "deep"] as const) {
      for (const undertone of ["warm", "cool", "neutral", "olive"] as const) {
        const guide = getSkinStyleGuide(depth, undertone);
        expect(guide.tops.length).toBeGreaterThanOrEqual(4);
        expect(guide.bottoms.length).toBeGreaterThanOrEqual(4);
        expect(guide.avoidNearFace.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("matches Indian adult cohort cluster means (PMC11614129) to expected ITA° ranges", () => {
    // Cluster 3 (Light), Cluster 2 (Medium/Brown), Cluster 1 (Dark)
    expect(computeItaAngle([62.66, 6.53, 17.73])).toBeCloseTo(35.5, 0);
    expect(computeItaAngle([51.67, 8.79, 21.36])).toBeCloseTo(4.5, 0);
    expect(computeItaAngle([34.53, 8.55, 11.42])).toBeCloseTo(-53.6, 0);
    expect(computeItaAngle([50, 0, 0])).toBe(90);
    expect(computeItaAngle([40, 0, 0])).toBe(-90);
  });

  it("splits hue angle h* around Sony AI's 55° threshold", () => {
    expect(computeSkinHueAngle([55, 10, 8])).toBeLessThan(55); // rosy / red-leaning
    expect(computeSkinHueAngle([55, 8, 22])).toBeGreaterThan(55); // golden / yellow-leaning
  });

  it("estimates each Monk swatch RGB accurately back to itself", () => {
    for (const swatch of getAllMonkSwatches()) {
      const est = estimateSkinProfileFromRgb(swatch.rgb);
      expect(est.mst).toBe(swatch.id);
    }
    expect(getDepthGroup(2)).toBe("fair");
    expect(getDepthGroup(5)).toBe("wheatish");
    expect(getDepthGroup(6)).toBe("brown");
    expect(getDepthGroup(9)).toBe("deep");
  });

  it("ranks authentic Sanzo palettes without mutating or dropping any", () => {
    const all = getAllPalettes();
    const brownWarm: SkinToneProfile = {
      mst: 6,
      undertone: "warm",
      source: "manual",
      updatedAt: 1,
    };
    const ranked = sortPalettesForSkin(all, brownWarm);
    expect(ranked).toHaveLength(all.length);
    expect(new Set(ranked.map((r) => r.palette.id)).size).toBe(348);

    // High-contrast crisp ivory + deep indigo/jewel combo should outscore a muddy skin-toned palette
    const top = ranked[0].fit.score;
    const bottom = ranked[ranked.length - 1].fit.score;
    expect(top).toBeGreaterThan(bottom);
    expect(ranked[0].fit.label).not.toBeNull();

    const sampleFit = scorePaletteForSkin(ranked[0].palette, brownWarm);
    expect(sampleFit.score).toBe(top);
  });

  it("rejects invalid skin profiles in backup import", () => {
    const bad = importBackupJson(
      JSON.stringify({
        version: 1,
        skinProfile: { mst: 99, undertone: "warm", source: "manual", updatedAt: 1 },
      })
    );
    expect(bad.ok).toBe(false);
  });
});
