import {
  filterPalettesByColorsAndSize,
  getAllPalettes,
  getColorByHex,
} from "./palette-index";
import type {
  OutfitCategory,
  OutfitLayer,
  OutfitPieceSlot,
  Palette,
  PaletteSize,
  SanzoColor,
} from "./types";

/**
 * Common everyday clothing categories (~80% of daily outfits).
 * Layer order controls top-to-bottom wearing order:
 * 1: Inner / Top -> 2: Layering / Outer -> 3: Bottom -> 4: Footwear & Accent
 */
export const OUTFIT_CATEGORIES: readonly OutfitCategory[] = [
  // Inner / Top
  { id: "tshirt", label: "T-shirt", layer: 1, group: "Inner / Top" },
  { id: "shirt", label: "Shirt", layer: 1, group: "Inner / Top" },
  { id: "polo", label: "Polo", layer: 1, group: "Inner / Top" },
  { id: "sweater", label: "Sweater", layer: 1, group: "Inner / Top" },
  { id: "hoodie", label: "Hoodie", layer: 1, group: "Inner / Top" },
  // Layering / Outer
  { id: "overcoat", label: "Overcoat", layer: 2, group: "Layering / Outer" },
  { id: "jacket", label: "Jacket", layer: 2, group: "Layering / Outer" },
  { id: "blazer", label: "Blazer", layer: 2, group: "Layering / Outer" },
  { id: "overshirt", label: "Overshirt", layer: 2, group: "Layering / Outer" },
  { id: "cardigan", label: "Cardigan", layer: 2, group: "Layering / Outer" },
  // Bottom
  { id: "trousers", label: "Trousers", layer: 3, group: "Bottom" },
  { id: "jeans", label: "Jeans", layer: 3, group: "Bottom" },
  { id: "chinos", label: "Chinos", layer: 3, group: "Bottom" },
  { id: "shorts", label: "Shorts", layer: 3, group: "Bottom" },
  // Footwear & Accent
  { id: "shoes", label: "Shoes", layer: 4, group: "Footwear & Accent" },
  { id: "boots", label: "Boots", layer: 4, group: "Footwear & Accent" },
  { id: "belt", label: "Belt", layer: 4, group: "Footwear & Accent" },
  { id: "cap", label: "Cap", layer: 4, group: "Footwear & Accent" },
];

export const OUTFIT_GROUPS: readonly OutfitCategory["group"][] = [
  "Inner / Top",
  "Layering / Outer",
  "Bottom",
  "Footwear & Accent",
];

export interface QuickOutfitTemplate {
  readonly id: string;
  readonly title: string;
  readonly pieceIds: readonly string[];
}

export const QUICK_TEMPLATES: readonly QuickOutfitTemplate[] = [
  {
    id: "tee-trousers",
    title: "T-shirt + Trousers",
    pieceIds: ["tshirt", "trousers"],
  },
  {
    id: "shirt-trousers",
    title: "Shirt + Trousers",
    pieceIds: ["shirt", "trousers"],
  },
  {
    id: "tee-overcoat-trousers",
    title: "T-shirt + Overcoat + Trousers",
    pieceIds: ["tshirt", "overcoat", "trousers"],
  },
  {
    id: "shirt-blazer-trousers",
    title: "Shirt + Blazer + Trousers",
    pieceIds: ["shirt", "blazer", "trousers"],
  },
];

export function getCategoryById(id: string): OutfitCategory | undefined {
  return OUTFIT_CATEGORIES.find((cat) => cat.id === id);
}

export function sortPiecesByWearingOrder(
  pieceIds: readonly string[]
): OutfitPieceSlot[] {
  const unique = Array.from(new Set(pieceIds));
  return unique
    .map((id) => getCategoryById(id))
    .filter((cat): cat is OutfitCategory => Boolean(cat))
    .sort((a, b) => {
      if (a.layer !== b.layer) return a.layer - b.layer;
      return (
        OUTFIT_CATEGORIES.findIndex((c) => c.id === a.id) -
        OUTFIT_CATEGORIES.findIndex((c) => c.id === b.id)
      );
    })
    .map((cat) => ({
      pieceId: cat.id,
      label: cat.label,
      layer: cat.layer as OutfitLayer,
      colorHex: null,
    }));
}

export interface OutfitSuggestion {
  readonly palette: Palette;
  /** Maps pieceId -> SanzoColor assigned from this exact original palette */
  readonly assignments: Record<string, SanzoColor>;
  readonly ownedCount: number;
  readonly score: number;
}

function assignPaletteToSlots(
  palette: Palette,
  slots: readonly OutfitPieceSlot[],
  rotationOffset = 0
): Record<string, SanzoColor> {
  const result: Record<string, SanzoColor> = {};
  const lockedHexes = new Set<string>();

  for (const slot of slots) {
    if (slot.colorHex) {
      const matched = palette.colors.find((c) => c.hex === slot.colorHex);
      if (matched) {
        result[slot.pieceId] = matched;
        lockedHexes.add(matched.hex);
      }
    }
  }

  const remainingPalette = palette.colors.filter((c) => !lockedHexes.has(c.hex));
  const pool = remainingPalette.length > 0 ? remainingPalette : palette.colors;
  const unlocked = slots.filter((s) => !result[s.pieceId]);

  unlocked.forEach((slot, idx) => {
    result[slot.pieceId] = pool[(idx + rotationOffset) % pool.length];
  });

  return result;
}

/**
 * Rotates unlocked piece colours across the palette's remaining colours while
 * keeping every locked priority piece fixed.
 */
export function buildRotatedAssignments(
  palette: Palette,
  slots: readonly OutfitPieceSlot[],
  rotationOffset: number
): Record<string, SanzoColor> {
  return assignPaletteToSlots(palette, slots, rotationOffset);
}

/**
 * Finds authentic Sanzo Wada palettes matching all locked outfit pieces and
 * ranks them so balanced, wearable combinations appear first:
 * - Strict inclusion of EVERY locked colour
 * - Optional exact distinct-colour size filter (2, 3, or 4)
 * - Prioritizes size matching piece count (clamped to 2..4)
 * - Boosts palettes containing clothes already in the user's Closet
 * - Rewards natural lightness separation between upper and lower garments
 */
export function findOutfitSuggestions(
  slots: readonly OutfitPieceSlot[],
  options: {
    sizeFilter?: PaletteSize | "auto";
    ownedHexes?: ReadonlySet<string>;
    limit?: number;
  } = {}
): OutfitSuggestion[] {
  const lockedHexes = Array.from(
    new Set(
      slots
        .map((s) => s.colorHex)
        .filter((h): h is string => Boolean(h && getColorByHex(h)))
        .map((h) => h.toLowerCase())
    )
  );

  const desiredSize: PaletteSize =
    slots.length <= 2 ? 2 : slots.length === 3 ? 3 : 4;
  const explicitSize =
    options.sizeFilter && options.sizeFilter !== "auto"
      ? options.sizeFilter
      : undefined;

  const baseCandidates: readonly Palette[] =
    lockedHexes.length > 0
      ? filterPalettesByColorsAndSize(lockedHexes, explicitSize)
      : explicitSize
        ? getAllPalettes().filter((p) => p.size === explicitSize)
        : getAllPalettes();

  const owned = options.ownedHexes;
  const scored: OutfitSuggestion[] = baseCandidates.map((palette) => {
    const assignments = assignPaletteToSlots(palette, slots, 0);
    const ownedCount = owned
      ? palette.colors.filter((c) => owned.has(c.hex)).length
      : 0;

    let score = 0;
    if (palette.size === desiredSize) score += 30;
    else if (palette.size < desiredSize) score += 10; // allows repeating a colour across pieces
    score += ownedCount * 12;

    // Gentle lightness separation bonus between upper garment and bottom
    const upper = slots.find((s) => s.layer <= 2);
    const bottom = slots.find((s) => s.layer === 3);
    if (upper && bottom) {
      const uc = assignments[upper.pieceId];
      const bc = assignments[bottom.pieceId];
      if (uc && bc) {
        const diffL = Math.abs(uc.labD50[0] - bc.labD50[0]);
        score += Math.min(20, diffL * 0.35);
      }
    }

    return {
      palette,
      assignments,
      ownedCount,
      score: Number(score.toFixed(1)),
    };
  });

  scored.sort((a, b) => b.score - a.score || a.palette.id - b.palette.id);
  return options.limit ? scored.slice(0, options.limit) : scored;
}
