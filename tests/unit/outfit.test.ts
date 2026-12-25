import { describe, expect, it } from "vitest";
import { searchSanzoColorsSmart } from "@/lib/color-aliases";
import {
  buildRotatedAssignments,
  canAddPieceToSelection,
  findOutfitSuggestions,
  sortPiecesByWearingOrder,
  validateOutfitSelection,
} from "@/lib/outfits";
import { getPaletteById } from "@/lib/palette-index";
import { removeSavedOutfit, saveOutfit } from "@/lib/storage";
import type { SavedOutfit } from "@/lib/types";

describe("Plain-word colour alias search", () => {
  it("maps everyday words like red, navy, olive, and cream to real Sanzo colours", () => {
    for (const word of ["red", "navy", "olive", "cream", "beige", "grey"]) {
      const results = searchSanzoColorsSmart(word);
      expect(results.length).toBeGreaterThan(0);
    }
    const reds = searchSanzoColorsSmart("red");
    expect(reds.some((c) => c.name.toLowerCase().includes("red"))).toBe(true);
    expect(searchSanzoColorsSmart("#d96629")[0].name).toBe("English Red");
  });
});

describe("Outfit Builder logic", () => {
  it("always orders selected pieces from top to bottom (Inner -> Outer -> Bottom -> Footwear)", () => {
    const ordered = sortPiecesByWearingOrder(["shoes", "trousers", "overcoat", "tshirt"]);
    expect(ordered.map((s) => s.label)).toEqual([
      "T-shirt",
      "Overcoat",
      "Trousers",
      "Shoes",
    ]);
  });

  it("matches authentic Sanzo palettes containing 1 locked colour and auto-fills remaining pieces", () => {
    const slots = sortPiecesByWearingOrder(["tshirt", "overcoat", "trousers"]);
    slots[0] = { ...slots[0], colorHex: "#c55347" }; // Etruscan Red

    const suggestions = findOutfitSuggestions(slots, { sizeFilter: 3 });
    expect(suggestions.length).toBeGreaterThan(0);
    for (const s of suggestions) {
      expect(s.palette.size).toBe(3);
      expect(s.assignments.tshirt.hex).toBe("#c55347");
      expect(s.assignments.overcoat).toBeDefined();
      expect(s.assignments.trousers).toBeDefined();
    }
  });

  it("filters strictly to combinations containing BOTH locked colours when 2 pieces are chosen", () => {
    const p25 = getPaletteById(25)!;
    const [first, second] = p25.colors;
    const slots = sortPiecesByWearingOrder(["tshirt", "overcoat", "trousers"]);
    slots[0] = { ...slots[0], colorHex: first.hex };
    slots[2] = { ...slots[2], colorHex: second.hex };

    const suggestions = findOutfitSuggestions(slots, { sizeFilter: 2 });
    expect(suggestions.some((s) => s.palette.id === 25)).toBe(true);
    // 3 pieces in a 2-colour palette cleanly shares a colour without inventing a 3rd
    const match25 = suggestions.find((s) => s.palette.id === 25)!;
    expect(match25.assignments.tshirt.hex).toBe(first.hex);
    expect(match25.assignments.trousers.hex).toBe(second.hex);
    expect(
      p25.colors.some((c) => c.hex === match25.assignments.overcoat.hex)
    ).toBe(true);
  });

  it("rotates unlocked colours while keeping locked priority pieces pinned", () => {
    const p176 = getPaletteById(176)!;
    const slots = sortPiecesByWearingOrder(["tshirt", "overcoat", "trousers"]);
    slots[0] = { ...slots[0], colorHex: p176.colors[0].hex };

    const a = buildRotatedAssignments(p176, slots, 0);
    const b = buildRotatedAssignments(p176, slots, 1);
    expect(a.tshirt.hex).toBe(p176.colors[0].hex);
    expect(b.tshirt.hex).toBe(p176.colors[0].hex);
    expect(a.overcoat.hex).not.toBe(b.overcoat.hex);
  });

  it("saves and removes valid outfits in storage", () => {
    let saved: SavedOutfit[] = [];
    saved = saveOutfit(
      saved,
      {
        paletteId: 25,
        slots: [
          { pieceId: "tshirt", label: "T-shirt", layer: 1, colorHex: "#c55347" },
          { pieceId: "trousers", label: "Trousers", layer: 3, colorHex: "#bce4e5" },
        ],
      },
      500
    );
    expect(saved).toHaveLength(1);
    // Reject invalid palette ID
    expect(
      saveOutfit(saved, { paletteId: 9999, slots: saved[0].slots })
    ).toHaveLength(1);
    saved = removeSavedOutfit(saved, saved[0].id);
    expect(saved).toEqual([]);
  });
});

describe("Outfit wearing compatibility rules", () => {
  it("orders outer layers light-to-heavy (Overshirt/Cardigan/Blazer -> Jacket -> Overcoat)", () => {
    const ordered = sortPiecesByWearingOrder(["overcoat", "cardigan", "shirt", "trousers"]);
    expect(ordered.map((s) => s.label)).toEqual([
      "Shirt",
      "Cardigan",
      "Overcoat",
      "Trousers",
    ]);
  });

  it("blocks impossible combos including T-shirt + Shirt + Hoodie + Overcoat + Trousers", () => {
    expect(
      validateOutfitSelection(["tshirt", "shirt", "hoodie", "overcoat", "trousers"]).valid
    ).toBe(false);
    expect(validateOutfitSelection(["tshirt", "shirt", "hoodie"]).valid).toBe(false);
    expect(validateOutfitSelection(["tshirt", "polo", "trousers"]).valid).toBe(false);
    expect(validateOutfitSelection(["sweater", "hoodie", "jeans"]).valid).toBe(false);
    expect(validateOutfitSelection(["jacket", "overcoat", "trousers"]).valid).toBe(false);
    expect(validateOutfitSelection(["jeans", "trousers"]).valid).toBe(false);
    expect(validateOutfitSelection(["shoes", "boots", "tshirt", "jeans"]).valid).toBe(false);
    expect(
      validateOutfitSelection(["tshirt", "shirt", "cardigan", "overcoat", "trousers"]).valid
    ).toBe(false);
  });

  it("allows realistic layered outfits up to 3 upper layers + 1 bottom + footwear/accent", () => {
    expect(
      validateOutfitSelection(["tshirt", "hoodie", "overcoat", "jeans", "boots"]).valid
    ).toBe(true);
    expect(
      validateOutfitSelection(["tshirt", "shirt", "overcoat", "trousers", "shoes"]).valid
    ).toBe(true);
    expect(
      validateOutfitSelection(["shirt", "sweater", "blazer", "chinos", "belt"]).valid
    ).toBe(true);
    expect(
      validateOutfitSelection(["tshirt", "overshirt", "jacket", "shorts", "cap"]).valid
    ).toBe(true);
  });

  it("auto-swaps mutually exclusive bottoms and footwear even at max 7 pieces (belt & cap both allowed)", () => {
    const withBelt = ["tshirt", "hoodie", "overcoat", "trousers", "shoes", "belt"];
    expect(canAddPieceToSelection(withBelt, "cap").allowed).toBe(true);
    expect(validateOutfitSelection([...withBelt, "cap"]).valid).toBe(true);

    const full7 = ["tshirt", "hoodie", "overcoat", "trousers", "shoes", "belt", "cap"];
    expect(canAddPieceToSelection(full7, "jeans")).toEqual({
      allowed: true,
      replacesId: "trousers",
    });
    expect(canAddPieceToSelection(full7, "boots")).toEqual({
      allowed: true,
      replacesId: "shoes",
    });
    expect(canAddPieceToSelection(["tshirt", "shirt"], "hoodie").allowed).toBe(false);
  });

  it("formats copy summary text, renames outfits, and computes Closet gap suggestions", async () => {
    const { findWardrobeGapSuggestions, formatOutfitSummaryText } = await import(
      "@/lib/outfits"
    );
    const { importBackupJson, renameSavedOutfit } = await import("@/lib/storage");

    expect(
      formatOutfitSummaryText(
        137,
        [{ label: "T-shirt", colorName: "Etruscan Red", colorHex: "#c55347" }],
        "Office"
      )
    ).toBe("Office (Sanzo No. 137) — T-shirt: Etruscan Red (#C55347)");

    const base: SavedOutfit[] = saveOutfit([], {
      paletteId: 25,
      slots: [
        { pieceId: "tshirt", label: "T-shirt", layer: 1, colorHex: "#c55347" },
        { pieceId: "trousers", label: "Trousers", layer: 3, colorHex: "#bce4e5" },
      ],
    });
    const renamed = renameSavedOutfit(base, base[0].id, "Casual Fri");
    expect(renamed[0].name).toBe("Casual Fri");

    const gap = findWardrobeGapSuggestions(new Set(["#c55347", "#bce4e5"]), 3);
    expect(gap.fullyOwnedCount).toBeGreaterThanOrEqual(1);
    expect(gap.suggestions.length).toBeGreaterThan(0);

    expect(importBackupJson("not-json").ok).toBe(false);
    expect(importBackupJson("{}").ok).toBe(false);
  });
});
