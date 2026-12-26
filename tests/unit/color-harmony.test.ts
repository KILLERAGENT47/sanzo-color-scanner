import { describe, expect, it } from "vitest";
import { analyzePaletteHarmony } from "@/lib/color-harmony";
import { buildRotatedAssignments, sortPiecesByWearingOrder } from "@/lib/outfits";
import { getAllPalettes, getPaletteById } from "@/lib/palette-index";
import { scorePaletteForSkin, sortPalettesForSkin } from "@/lib/skin-tone";

describe("CIELCH colour harmony analyzer", () => {
  it("classifies every one of the 348 authentic Sanzo palettes with proportions summing to 100%", () => {
    const all = getAllPalettes();
    expect(all).toHaveLength(348);
    for (const p of all) {
      const info = analyzePaletteHarmony(p);
      expect(info.proportions).toHaveLength(p.size);
      const sum = info.proportions.reduce((acc, part) => acc + part.percent, 0);
      expect(sum).toBe(100);
      expect(info.summary.length).toBeGreaterThan(8);
    }
  });

  it("distinguishes complementary high-contrast and neutral-accent palettes accurately", () => {
    const no104 = getPaletteById(104)!; // Carmine Red + Sulpher Yellow
    const no190 = getPaletteById(190)!; // Ivory Buff + English Red + Black
    expect(analyzePaletteHarmony(no104).contrast).toBe("High");
    expect(analyzePaletteHarmony(no190).contrast).toBe("High");
    expect(analyzePaletteHarmony(no190).proportions[0].role).toBe("Base");
    expect(analyzePaletteHarmony(no190).proportions[0].percent).toBe(55);
  });
});

describe("Skin-tone clash & visual-weight anchoring fixes", () => {
  it("scores warm yellow-ochre palette No. 126 higher for Deep Warm than Deep Cool", () => {
    const p126 = getPaletteById(126)!;
    const warm = scorePaletteForSkin(p126, {
      mst: 9,
      undertone: "warm",
      source: "manual",
      updatedAt: 1,
    });
    const cool = scorePaletteForSkin(p126, {
      mst: 9,
      undertone: "cool",
      source: "manual",
      updatedAt: 1,
    });
    expect(warm.score).toBeGreaterThan(cool.score);
  });

  it("keeps skin-fit badges selective instead of labelling most palettes", () => {
    const all = getAllPalettes();
    for (const profile of [
      { mst: 9, undertone: "cool" as const, source: "manual" as const, updatedAt: 1 },
      { mst: 6, undertone: "warm" as const, source: "manual" as const, updatedAt: 1 },
      { mst: 2, undertone: "cool" as const, source: "manual" as const, updatedAt: 1 },
    ]) {
      const badged = sortPalettesForSkin(all, profile).filter(
        (r) => r.fit.label !== null
      );
      expect(badged.length).toBeGreaterThan(10);
      expect(badged.length).toBeLessThan(120);
    }
  });

  it("anchors darker/lower-chroma colours to bottoms/shoes on default slot assignment", () => {
    const no190 = getPaletteById(190)!; // Ivory Buff (light) + English Red + Black (darkest)
    const slots = sortPiecesByWearingOrder(["tshirt", "overcoat", "trousers"]);
    const assigned = buildRotatedAssignments(no190, slots, 0);
    expect(assigned.trousers.labD50[0]).toBeLessThan(assigned.tshirt.labD50[0]);
  });
});
