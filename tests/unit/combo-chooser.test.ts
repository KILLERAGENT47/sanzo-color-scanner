import { describe, expect, it } from "vitest";
import {
  buildSinglePinSuggestions,
  findCombosFromPins,
  guessDefaultPieceForTap,
  matchQualityLabel,
  pickMissingGarmentCategory,
  suggestMissingPieceForPalette,
  type PinnedGarment,
} from "@/lib/combo-chooser";
import { validateOutfitSelection } from "@/lib/outfits";
import { getPaletteById } from "@/lib/palette-index";

function makePin(
  index: number,
  pieceId: string,
  hex: string,
  y = 0.3
): PinnedGarment {
  const palette = getPaletteById(137)!;
  const matched =
    palette.colors.find((c) => c.hex === hex) ??
    getPaletteById(25)!.colors.find((c) => c.hex === hex) ??
    getPaletteById(1)!.colors.find((c) => c.hex === hex) ?? {
      ...palette.colors[0],
      hex,
    };

  return {
    id: `pin-${index}`,
    index,
    x: 0.5,
    y,
    pieceId,
    sampledHex: hex,
    color: matched,
    deltaE: 1.2,
  };
}

describe("Combo Chooser matching engine", () => {
  it("guesses sensible unused garment categories from tap height", () => {
    expect(guessDefaultPieceForTap(0.2, [])).toBe("tshirt");
    expect(guessDefaultPieceForTap(0.2, ["tshirt"])).toBe("shirt");
    expect(guessDefaultPieceForTap(0.55, ["tshirt"])).toBe("jeans");
    expect(guessDefaultPieceForTap(0.85, ["tshirt", "jeans"])).toBe("shoes");
  });

  it("picks the most natural missing garment slot for leftover Sanzo colours", () => {
    expect(pickMissingGarmentCategory(["tshirt", "jeans"])?.pieceId).toBe("overcoat");
    expect(pickMissingGarmentCategory(["tshirt", "overcoat"])?.pieceId).toBe("trousers");
    expect(pickMissingGarmentCategory(["overcoat", "jeans"])?.pieceId).toBe("tshirt");
    expect(
      pickMissingGarmentCategory(["tshirt", "overcoat", "jeans"])?.pieceId
    ).toBe("shoes");
  });

  it("suggests authentic leftover colour from a 3-colour palette when only 2 pieces are worn", () => {
    const p137 = getPaletteById(137)!; // 3 colours
    const [c0, c1, c2] = p137.colors;
    const { missingColors, suggestedMissingPiece } = suggestMissingPieceForPalette(
      ["tshirt", "trousers"],
      [c0.hex, c1.hex],
      p137
    );
    expect(missingColors.map((c) => c.hex)).toEqual([c2.hex]);
    expect(suggestedMissingPiece?.pieceId).toBe("overcoat");
    expect(suggestedMissingPiece?.color.hex).toBe(c2.hex);
  });

  it("ranks exact Sanzo matches from photo pins and never emits invalid wearable combos", () => {
    const p137 = getPaletteById(137)!;
    const [top, mid, bottom] = p137.colors;
    const pins: PinnedGarment[] = [
      makePin(1, "tshirt", top.hex, 0.2),
      makePin(2, "overcoat", mid.hex, 0.45),
      makePin(3, "trousers", bottom.hex, 0.72),
      makePin(4, "jeans", bottom.hex, 0.75), // conflicts with trousers
    ];

    const combos = findCombosFromPins(pins, 10);
    expect(combos.length).toBeGreaterThan(0);
    expect(combos[0].isExactMatch).toBe(true);
    expect(combos[0].palette.id).toBe(137);
    expect(combos[0].rank).toBe(1);

    for (const combo of combos) {
      expect(validateOutfitSelection(combo.pins.map((p) => p.pieceId)).valid).toBe(true);
      // Every colour assigned comes from the authentic Sanzo palette
      const validHexes = new Set(combo.palette.colors.map((c) => c.hex));
      if (combo.isExactMatch) {
        for (const pin of combo.pins) {
          expect(validHexes.has(pin.color.hex)).toBe(true);
        }
      }
    }
  });

  it("keeps two different shirts paired with one pair of jeans as separate combos", () => {
    const p137 = getPaletteById(137)!;
    const [c0, c1, c2] = p137.colors;
    const pins: PinnedGarment[] = [
      makePin(1, "tshirt", c0.hex, 0.2),
      makePin(2, "tshirt", c1.hex, 0.35),
      makePin(3, "jeans", c2.hex, 0.7),
    ];

    const combos = findCombosFromPins(pins, 10);
    const hasPin1Combo = combos.some(
      (c) => c.pins.some((p) => p.id === "pin-1") && !c.pins.some((p) => p.id === "pin-2")
    );
    const hasPin2Combo = combos.some(
      (c) => c.pins.some((p) => p.id === "pin-2") && !c.pins.some((p) => p.id === "pin-1")
    );
    expect(hasPin1Combo).toBe(true);
    expect(hasPin2Combo).toBe(true);
  });

  it("returns instant authentic Sanzo recommendations from just 1 pinned garment", () => {
    const p137 = getPaletteById(137)!;
    const singlePin = makePin(1, "tshirt", p137.colors[0].hex, 0.25);
    const suggestions = buildSinglePinSuggestions(singlePin, 6);

    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(6);
    expect(suggestions[0].rank).toBe(1);
    for (const s of suggestions) {
      expect(s.isExactMatch).toBe(true);
      expect(s.pins).toHaveLength(1);
      expect(s.missingColors.length).toBeGreaterThan(0);
      expect(s.suggestedMissingPiece).not.toBeNull();
      expect(
        s.palette.colors.some((c) => c.hex === singlePin.color.hex)
      ).toBe(true);
    }
  });

  it("maps deltaE values to plain-English match quality labels", () => {
    expect(matchQualityLabel(1.5)).toBe("Exact match");
    expect(matchQualityLabel(4.2)).toBe("Very close");
    expect(matchQualityLabel(8.5)).toBe("Close shade");
    expect(matchQualityLabel(14.0)).toBe("Nearest shade");
  });
});
