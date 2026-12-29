import { describe, expect, it } from "vitest";
import { generateColorTheoryOutfits } from "@/lib/color-theory-generator";
import { findOutfitSuggestions, sortPiecesByWearingOrder } from "@/lib/outfits";

describe("6-Stage OKLCH Colour-Theory Outfit Generator", () => {
  it("generates diverse wearable outfits for Pure White (#ffffff) upper layering", () => {
    const slots = sortPiecesByWearingOrder([
      "tshirt",
      "overcoat",
      "trousers",
      "shoes",
    ]).map((s) => (s.pieceId === "tshirt" ? { ...s, colorHex: "#ffffff" } : s));

    const outfits = generateColorTheoryOutfits(slots, { limit: 6 });
    expect(outfits.length).toBeGreaterThanOrEqual(4);
    expect(outfits.every((o) => o.source === "theory")).toBe(true);
    expect(outfits.every((o) => o.assignments.tshirt?.hex === "#ffffff")).toBe(true);
    const harmonies = new Set(outfits.map((o) => o.harmonyType));
    expect(harmonies.size).toBeGreaterThanOrEqual(3);
  });

  it("supports Optic White on LOWER layering (trousers) cleanly", () => {
    const slots = sortPiecesByWearingOrder([
      "shirt",
      "blazer",
      "trousers",
    ]).map((s) => (s.pieceId === "trousers" ? { ...s, colorHex: "#f8f9fa" } : s));

    const outfits = generateColorTheoryOutfits(slots, { limit: 6 });
    expect(outfits.length).toBeGreaterThanOrEqual(4);
    expect(outfits.every((o) => o.assignments.trousers?.hex === "#f8f9fa")).toBe(true);
    expect(outfits.every((o) => o.grading.score >= 50)).toBe(true);
  });

  it("generates layered outfits for Jet Black (#0d0e10) and chromatic modern shades", () => {
    const blackSlots = sortPiecesByWearingOrder([
      "tshirt",
      "jacket",
      "jeans",
    ]).map((s) => (s.pieceId === "jeans" ? { ...s, colorHex: "#0d0e10" } : s));
    const blackOutfits = generateColorTheoryOutfits(blackSlots, { limit: 6 });
    expect(blackOutfits.length).toBeGreaterThanOrEqual(4);
    expect(blackOutfits.every((o) => o.assignments.jeans?.hex === "#0d0e10")).toBe(true);

    const cobaltSlots = sortPiecesByWearingOrder([
      "sweater",
      "trousers",
      "shoes",
    ]).map((s) => (s.pieceId === "sweater" ? { ...s, colorHex: "#2347b5" } : s));
    const cobaltOutfits = generateColorTheoryOutfits(cobaltSlots, { limit: 6 });
    expect(cobaltOutfits.length).toBeGreaterThanOrEqual(4);
    expect(cobaltOutfits.every((o) => o.assignments.sweater?.hex === "#2347b5")).toBe(true);
  });

  it("preserves modern Optic White inside findOutfitSuggestions neutralBridge results", () => {
    const slots = sortPiecesByWearingOrder([
      "tshirt",
      "overcoat",
      "trousers",
    ]).map((s) => (s.pieceId === "tshirt" ? { ...s, colorHex: "#f8f9fa" } : s));

    const suggestions = findOutfitSuggestions(slots, { limit: 8 });
    expect(suggestions.length).toBeGreaterThanOrEqual(4);
    expect(suggestions.every((s) => s.neutralBridge === true)).toBe(true);
    expect(suggestions.every((s) => s.assignments.tshirt?.hex === "#f8f9fa")).toBe(true);
  });
});
