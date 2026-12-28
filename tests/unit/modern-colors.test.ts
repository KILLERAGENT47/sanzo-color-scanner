import { describe, expect, it } from "vitest";
import {
  findClosestModernColors,
  getAllModernColors,
  getUniversalNeutrals,
  isUniversalNeutralHex,
  searchModernColors,
} from "@/lib/modern-colors";
import { findOutfitSuggestions, sortPiecesByWearingOrder } from "@/lib/outfits";
import { getAllColors, getAllPalettes } from "@/lib/palette-index";

describe("Modern Post-1934 Colour Database (modern-colors.json)", () => {
  it("keeps original Sanzo Wada dataset untouched (159 colours, 348 palettes)", () => {
    expect(getAllColors()).toHaveLength(159);
    expect(getAllPalettes()).toHaveLength(348);
  });

  it("contains 66 valid post-1934 modern clothing colours", () => {
    const colors = getAllModernColors();
    expect(colors).toHaveLength(66);
    for (const c of colors) {
      expect(c.id).toMatch(/^mod-/);
      expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
      expect(c.source).toBe("modern");
      expect(c.labD50).toHaveLength(3);
      expect(c.oklch).toHaveLength(3);
      expect(c.commonGarments.length).toBeGreaterThan(0);
    }
  });

  it("fills all three previously empty Sanzo lightness bands", () => {
    const colors = getAllModernColors();
    // L* 82 -> 99 (Optic White, Cloud Dancer, Chalk, Ecru)
    expect(colors.filter((c) => c.labD50[0] >= 82 && c.labD50[0] < 99.5).length).toBeGreaterThanOrEqual(6);
    // L* 6 -> 18 (Jet Black, Soft Black, Washed Black, Graphite)
    expect(colors.filter((c) => c.labD50[0] > 5 && c.labD50[0] <= 18.8).length).toBeGreaterThanOrEqual(3);
    // L* 48 -> 66 (Heather Grey, Mid Slate, Steel Pewter, Warm Greige, Soft Taupe)
    expect(colors.filter((c) => c.labD50[0] >= 48 && c.labD50[0] <= 66.7 && c.isUniversalNeutral).length).toBeGreaterThanOrEqual(4);
  });

  it("identifies universal neutrals and excludes chromatic accents", () => {
    expect(getUniversalNeutrals().length).toBeGreaterThanOrEqual(20);
    expect(isUniversalNeutralHex("#ffffff")).toBe(true);
    expect(isUniversalNeutralHex("#F8F9FA")).toBe(true); // Optic White
    expect(isUniversalNeutralHex("#0D0E10")).toBe(true); // Jet Black
    expect(isUniversalNeutralHex("#9EA3A8")).toBe(true); // Heather Grey
    expect(isUniversalNeutralHex("#C8FF2E")).toBe(false); // Neon Volt
    expect(isUniversalNeutralHex("#A8245E")).toBe(false); // Quinacridone Magenta
  });

  it("searches modern colours by alias and matches exactly with ΔE = 0", () => {
    expect(searchModernColors("heather").some((c) => c.name === "Heather Grey")).toBe(true);
    expect(searchModernColors("denim").length).toBeGreaterThanOrEqual(3);
    const optic = searchModernColors("Optic White")[0];
    const match = findClosestModernColors(optic.labD50, 1)[0];
    expect(match.color.id).toBe(optic.id);
    expect(match.deltaE).toBe(0);
  });

  it("fixes the White (#ffffff) outfit gap with exact No. 55 first plus neutralBridge outfits", () => {
    const slots = sortPiecesByWearingOrder(["tshirt", "overcoat", "trousers"]).map(
      (s) => (s.pieceId === "tshirt" ? { ...s, colorHex: "#ffffff" } : s)
    );
    const suggestions = findOutfitSuggestions(slots, { limit: 10 });
    expect(suggestions.length).toBeGreaterThanOrEqual(6);
    // Exact Wada match #55 stays first and is NOT marked neutralBridge
    expect(suggestions[0].palette.id).toBe(55);
    expect(suggestions[0].neutralBridge).toBeFalsy();
    // Subsequent fallback pairings are honestly flagged neutralBridge: true
    expect(suggestions.slice(1).every((s) => s.neutralBridge === true)).toBe(true);
    // User's White T-shirt stays assigned on every suggestion
    expect(suggestions.every((s) => s.assignments.tshirt?.hex === "#ffffff")).toBe(true);
  });
});
