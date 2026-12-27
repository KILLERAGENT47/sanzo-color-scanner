import { describe, expect, it } from "vitest";
import modernData from "@/data/modern-lookbook.json";
import {
  getWcagContrast,
  hexToOklch,
  scorePaletteGrading,
} from "@/lib/color-grading";
import { getAllColors, getAllPalettes } from "@/lib/palette-index";

describe("Modern Menswear Lookbook (Non-Sanzo)", () => {
  it("keeps the original Sanzo dataset untouched (159 colours, 348 palettes)", () => {
    expect(getAllColors()).toHaveLength(159);
    expect(getAllPalettes()).toHaveLength(348);
  });

  it("contains 28 modern swatches all safely below 300% TAC limit", () => {
    expect(modernData.swatches).toHaveLength(28);
    for (const s of modernData.swatches) {
      expect(s.hex).toMatch(/^#[0-9A-F]{6}$/i);
      const tacSum = s.cmyk.reduce((a, b) => a + b, 0);
      expect(tacSum).toBe(s.tac);
      expect(s.tac).toBeLessThanOrEqual(300);
    }
  });

  it("contains 30 palettes (10× 2-colour, 10× 3-colour, 10× 4-colour) referencing valid swatches", () => {
    const names = new Set(modernData.swatches.map((s) => s.name));
    expect(modernData.palettes).toHaveLength(30);
    expect(modernData.palettes.filter((p) => p.size === 2)).toHaveLength(10);
    expect(modernData.palettes.filter((p) => p.size === 3)).toHaveLength(10);
    expect(modernData.palettes.filter((p) => p.size === 4)).toHaveLength(10);

    for (const p of modernData.palettes) {
      expect(p.colors).toHaveLength(p.size);
      for (const name of p.colors) {
        expect(names.has(name)).toBe(true);
      }
    }
  });
});

describe("color-grading (OKLCH & Anti-Mud scoring)", () => {
  it("scores Cloud Dancer + Midnight Navy at 100 with crisp contrast", () => {
    const res = scorePaletteGrading(["#F0EEE9", "#1B263B"]);
    expect(res.score).toBe(100);
    expect(res.maxWcag).toBeGreaterThan(12);
    expect(res.verdict).toBe("Crisp contrast");
    expect(res.warning).toBeNull();
  });

  it("flags Aubergine Plum + Espresso Bean + Stone Khaki + Warm Amber as close-value warning", () => {
    const res = scorePaletteGrading([
      "#3E263D",
      "#3B2820",
      "#B5A894",
      "#C88A3B",
    ]);
    expect(res.minDeltaL).toBeLessThan(4);
    expect(res.warning).toBeTruthy();
  });

  it("converts sRGB hex to hue-linear OKLCH", () => {
    const [L, C, H] = hexToOklch("#1C3F5E");
    expect(L).toBeCloseTo(0.355, 2);
    expect(C).toBeGreaterThan(0.05);
    expect(H).toBeGreaterThan(220);
    expect(H).toBeLessThan(280);
  });

  it("computes WCAG contrast symmetrically", () => {
    expect(getWcagContrast("#F6F5F1", "#1C1E21")).toBeCloseTo(
      getWcagContrast("#1C1E21", "#F6F5F1"),
      5
    );
    expect(getWcagContrast("#FFFFFF", "#000000")).toBeCloseTo(21, 1);
  });
});
