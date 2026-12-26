import {
  getCategoryById,
  MAX_OUTFIT_PIECES,
  OUTFIT_CATEGORIES,
  sortPiecesByWearingOrder,
  validateOutfitSelection,
} from "./outfits";
import { getAllPalettes } from "./palette-index";
import type { Palette, SanzoColor } from "./types";

export const MAX_COMBO_PINS = 8;

export interface PinnedGarment {
  readonly id: string;
  readonly index: number; // 1-based badge displayed on the photo
  readonly x: number; // normalized [0, 1]
  readonly y: number; // normalized [0, 1]
  readonly pieceId: string;
  readonly sampledHex: string;
  readonly color: SanzoColor;
  readonly deltaE: number;
}

export interface SuggestedMissingPiece {
  readonly pieceId: string;
  readonly label: string;
  readonly color: SanzoColor;
}

export interface ComboRecommendation {
  readonly id: string;
  readonly rank: number;
  readonly palette: Palette;
  /** Pins included in this wearable combo, sorted top-to-bottom */
  readonly pins: readonly PinnedGarment[];
  /** Leftover authentic colours from this exact Sanzo palette not yet covered by pins */
  readonly missingColors: readonly SanzoColor[];
  /** Suggested extra garment shaded with the first leftover Sanzo colour */
  readonly suggestedMissingPiece: SuggestedMissingPiece | null;
  readonly isExactMatch: boolean;
  readonly matchedPinCount: number;
  readonly score: number;
}

/**
 * Picks a sensible default garment category when a user taps a photo,
 * based on vertical position (upper/mid/lower) and avoiding already-used items.
 */
export function guessDefaultPieceForTap(
  normalizedY: number,
  existingPieceIds: readonly string[]
): string {
  const used = new Set(existingPieceIds);
  const candidates =
    normalizedY < 0.42
      ? ["tshirt", "shirt", "overcoat", "jacket", "sweater", "hoodie", "blazer", "cap"]
      : normalizedY < 0.74
        ? ["jeans", "trousers", "chinos", "shorts", "belt", "overcoat", "shirt"]
        : ["shoes", "boots", "jeans", "trousers", "belt"];

  for (const id of candidates) {
    if (!used.has(id)) return id;
  }
  const unusedAny = OUTFIT_CATEGORIES.find((cat) => !used.has(cat.id));
  return unusedAny?.id ?? "tshirt";
}

/**
 * Picks the most natural missing garment slot to wear a leftover Sanzo colour.
 */
export function pickMissingGarmentCategory(
  usedPieceIds: readonly string[]
): { pieceId: string; label: string } | null {
  const used = new Set(usedPieceIds);
  const usedCats = usedPieceIds
    .map((id) => getCategoryById(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const hasInner = usedCats.some((c) => c.layer === 1);
  const hasOuter = usedCats.some((c) => c.layer === 2);
  const hasBottom = usedCats.some((c) => c.layer === 3);
  const hasFootwear = usedCats.some((c) => c.id === "shoes" || c.id === "boots");

  const prefer = (id: string) => {
    const cat = getCategoryById(id);
    return cat ? { pieceId: cat.id, label: cat.label } : null;
  };

  if (!hasInner) return prefer("tshirt");
  if (!hasBottom) return prefer("trousers");
  if (!hasOuter) return prefer("overcoat");
  if (!hasFootwear) return prefer("shoes");
  if (!used.has("belt")) return prefer("belt");
  if (!used.has("cap")) return prefer("cap");
  return null;
}

/**
 * Suggests a single missing garment slot + leftover authentic colour for an existing palette.
 */
export function suggestMissingPieceForPalette(
  usedPieceIds: readonly string[],
  usedColorHexes: readonly string[],
  palette: Palette
): {
  missingColors: SanzoColor[];
  suggestedMissingPiece: SuggestedMissingPiece | null;
} {
  const usedHexSet = new Set(usedColorHexes.map((h) => h.toLowerCase()));
  const missingColors = palette.colors.filter(
    (c) => !usedHexSet.has(c.hex.toLowerCase())
  );
  if (missingColors.length === 0) {
    return { missingColors: [], suggestedMissingPiece: null };
  }
  const slot = pickMissingGarmentCategory(usedPieceIds);
  return {
    missingColors,
    suggestedMissingPiece: slot
      ? { pieceId: slot.pieceId, label: slot.label, color: missingColors[0] }
      : null,
  };
}

function enumerateWearableSubsets(
  pins: readonly PinnedGarment[]
): PinnedGarment[][] {
  const results: PinnedGarment[][] = [];
  const maxSubsetSize = Math.min(MAX_OUTFIT_PIECES, pins.length);

  function backtrack(start: number, current: PinnedGarment[]) {
    if (current.length >= 2) {
      if (validateOutfitSelection(current.map((p) => p.pieceId)).valid) {
        results.push([...current]);
      } else {
        // Adding more items cannot turn an invalid subset valid
        return;
      }
    }
    if (current.length >= maxSubsetSize) return;
    for (let i = start; i < pins.length; i++) {
      // Avoid duplicate category in the same outfit subset
      if (current.some((p) => p.pieceId === pins[i].pieceId)) continue;
      current.push(pins[i]);
      backtrack(i + 1, current);
      current.pop();
    }
  }

  backtrack(0, []);
  return results;
}

function orderPinsTopToBottom(pins: readonly PinnedGarment[]): PinnedGarment[] {
  const ordered = sortPiecesByWearingOrder(pins.map((p) => p.pieceId));
  return ordered
    .map((slot) => pins.find((p) => p.pieceId === slot.pieceId))
    .filter((p): p is PinnedGarment => Boolean(p));
}

/**
 * Evaluates every valid wearable outfit that can be assembled from the user's
 * pinned garments on a photo and ranks the best matches strictly against the
 * 348 authentic Sanzo Wada palettes (never fabricating combinations).
 */
export function findCombosFromPins(
  pins: readonly PinnedGarment[],
  limit = 12
): ComboRecommendation[] {
  if (pins.length < 2) return [];

  const allPalettes = getAllPalettes();
  const subsets = enumerateWearableSubsets(pins);
  const scored: ComboRecommendation[] = [];

  for (const subset of subsets) {
    const orderedPins = orderPinsTopToBottom(subset);
    const pinHexes = Array.from(
      new Set(orderedPins.map((p) => p.color.hex.toLowerCase()))
    );
    const avgDeltaE =
      orderedPins.reduce((sum, p) => sum + p.deltaE, 0) / orderedPins.length;

    const cats = orderedPins
      .map((p) => getCategoryById(p.pieceId))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const hasUpper = cats.some((c) => c.layer === 1 || c.layer === 2);
    const hasBottom = cats.some((c) => c.layer === 3);

    let bestPalette: Palette | null = null;
    let bestPaletteRank = -Infinity;
    let bestMatchedCount = 0;

    for (const palette of allPalettes) {
      const paletteHexSet = new Set(palette.colors.map((c) => c.hex.toLowerCase()));
      let matchedDistinct = 0;
      for (const hex of pinHexes) {
        if (paletteHexSet.has(hex)) matchedDistinct++;
      }
      if (matchedDistinct === 0) continue;

      const isExact = matchedDistinct === pinHexes.length;
      const missingCount = palette.size - matchedDistinct;

      // Strongly prefer authentic palettes that contain ALL pinned colours in this outfit
      const rank =
        (isExact ? 1000 : 0) +
        matchedDistinct * 60 -
        missingCount * 15 -
        palette.size * 2;

      if (rank > bestPaletteRank) {
        bestPaletteRank = rank;
        bestPalette = palette;
        bestMatchedCount = matchedDistinct;
      }
    }

    if (!bestPalette) continue;

    const isExactMatch = bestMatchedCount === pinHexes.length;
    const paletteHexSet = new Set(
      bestPalette.colors.map((c) => c.hex.toLowerCase())
    );
    const matchedPinCount = orderedPins.filter((p) =>
      paletteHexSet.has(p.color.hex.toLowerCase())
    ).length;

    // Require at least 2 distinct colours or an exact 2+ pin match
    if (!isExactMatch && matchedPinCount < 2 && orderedPins.length > 2) continue;

    const { missingColors, suggestedMissingPiece } =
      suggestMissingPieceForPalette(
        orderedPins.map((p) => p.pieceId),
        pinHexes,
        bestPalette
      );

    let score = 0;
    if (isExactMatch) score += 200;
    score += matchedPinCount * 35;
    score += bestMatchedCount * 15;
    if (hasUpper && hasBottom) score += 28;
    score -= missingColors.length * 8;
    score -= avgDeltaE * 0.6;

    // Reward natural lightness separation between upper and bottom
    const upper = orderedPins.find((p) => {
      const c = getCategoryById(p.pieceId);
      return c && c.layer <= 2;
    });
    const bottom = orderedPins.find(
      (p) => getCategoryById(p.pieceId)?.layer === 3
    );
    if (upper && bottom) {
      const diffL = Math.abs(upper.color.labD50[0] - bottom.color.labD50[0]);
      score += Math.min(16, diffL * 0.25);
    }

    // 60-30-10 balance: reward palettes pairing a calm base with a controlled accent
    const chromas = bestPalette.colors.map((c) =>
      Math.hypot(c.labD50[1], c.labD50[2])
    );
    const minChroma = Math.min(...chromas);
    const maxChroma = Math.max(...chromas);
    if (minChroma <= 20 && maxChroma >= 24) score += 8;

    scored.push({
      id: `${bestPalette.id}-${orderedPins.map((p) => p.id).join("-")}`,
      rank: 0,
      palette: bestPalette,
      pins: orderedPins,
      missingColors,
      suggestedMissingPiece,
      isExactMatch,
      matchedPinCount,
      score: Number(score.toFixed(1)),
    });
  }

  // Sort best combos first, keeping distinct outfit/palette pairings
  scored.sort((a, b) => {
    if (a.isExactMatch !== b.isExactMatch) return a.isExactMatch ? -1 : 1;
    if (b.score !== a.score) return b.score - a.score;
    return a.palette.id - b.palette.id;
  });

  // Deduplicate exact same palette + same pin labels while preserving best variety
  const seen = new Set<string>();
  const unique: ComboRecommendation[] = [];
  for (const combo of scored) {
    const key = `${combo.palette.id}:${combo.pins.map((p) => p.id).join(",")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ ...combo, rank: unique.length + 1 });
    if (unique.length >= limit) break;
  }

  return unique;
}

/** Plain-English match label so users never have to read raw ΔE numbers. */
export function matchQualityLabel(deltaE: number): string {
  if (deltaE <= 3) return "Exact match";
  if (deltaE <= 6) return "Very close";
  if (deltaE <= 10) return "Close shade";
  return "Nearest shade";
}

/**
 * Generates instant outfit recommendations when only 1 garment is pinned,
 * preferring authentic 2-colour and 3-colour Sanzo palettes with clean contrast.
 */
export function buildSinglePinSuggestions(
  pin: PinnedGarment,
  limit = 6
): ComboRecommendation[] {
  const targetHex = pin.color.hex.toLowerCase();
  const candidates: ComboRecommendation[] = [];

  for (const palette of getAllPalettes()) {
    const contains = palette.colors.some(
      (c) => c.hex.toLowerCase() === targetHex
    );
    if (!contains) continue;

    const { missingColors, suggestedMissingPiece } =
      suggestMissingPieceForPalette([pin.pieceId], [targetHex], palette);

    if (missingColors.length === 0) continue;

    // Prefer crisp 2-colour and 3-colour outfits with clear lightness contrast
    const sizeScore = palette.size === 2 ? 38 : palette.size === 3 ? 32 : 18;
    const lightnesses = palette.colors.map((c) => c.labD50[0]);
    const contrastBonus = Math.min(
      14,
      (Math.max(...lightnesses) - Math.min(...lightnesses)) * 0.22
    );
    const chromas = palette.colors.map((c) =>
      Math.hypot(c.labD50[1], c.labD50[2])
    );
    const balanceBonus =
      Math.min(...chromas) <= 22 && Math.max(...chromas) >= 20 ? 5 : 0;

    candidates.push({
      id: `single-${palette.id}-${pin.id}`,
      rank: 0,
      palette,
      pins: [pin],
      missingColors,
      suggestedMissingPiece,
      isExactMatch: true,
      matchedPinCount: 1,
      score: Number(
        (sizeScore + contrastBonus + balanceBonus - pin.deltaE * 0.4).toFixed(1)
      ),
    });
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.palette.id - b.palette.id;
  });

  return candidates.slice(0, limit).map((combo, idx) => ({
    ...combo,
    rank: idx + 1,
  }));
}
