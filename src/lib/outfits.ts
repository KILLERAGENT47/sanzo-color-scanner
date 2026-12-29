import { getModernColorByHex, isUniversalNeutralHex } from "./modern-colors";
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
  // Layering / Outer (ordered inner-most to outer-most)
  { id: "overshirt", label: "Overshirt", layer: 2, group: "Layering / Outer" },
  { id: "cardigan", label: "Cardigan", layer: 2, group: "Layering / Outer" },
  { id: "blazer", label: "Blazer", layer: 2, group: "Layering / Outer" },
  { id: "jacket", label: "Jacket", layer: 2, group: "Layering / Outer" },
  { id: "overcoat", label: "Overcoat", layer: 2, group: "Layering / Outer" },
  // Bottom
  { id: "trousers", label: "Trousers", layer: 3, group: "Bottom" },
  { id: "jeans", label: "Jeans", layer: 3, group: "Bottom" },
  { id: "chinos", label: "Chinos", layer: 3, group: "Bottom" },
  { id: "shorts", label: "Shorts", layer: 3, group: "Bottom" },
  // Footwear & Accent
  { id: "belt", label: "Belt", layer: 4, group: "Footwear & Accent" },
  { id: "shoes", label: "Shoes", layer: 4, group: "Footwear & Accent" },
  { id: "boots", label: "Boots", layer: 4, group: "Footwear & Accent" },
  { id: "cap", label: "Cap", layer: 4, group: "Footwear & Accent" },
];

export const OUTFIT_GROUPS: readonly OutfitCategory["group"][] = [
  "Inner / Top",
  "Layering / Outer",
  "Bottom",
  "Footwear & Accent",
];

export const OUTFIT_GROUP_HINTS: Record<OutfitCategory["group"], string> = {
  "Inner / Top": "Up to 2 compatible",
  "Layering / Outer": "Up to 2 compatible",
  Bottom: "Pick 1",
  "Footwear & Accent": "1 shoe, belt & cap",
};

export const MAX_OUTFIT_PIECES = 7;
export const MAX_UPPER_LAYERS = 3;

const FOOTWEAR_IDS = new Set(["shoes", "boots"]);

function pairKey(a: string, b: string): string {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

/** Realistic everyday 2-piece layering pairs inside Inner / Top. */
const ALLOWED_INNER_PAIRS = new Set([
  pairKey("tshirt", "shirt"),
  pairKey("tshirt", "sweater"),
  pairKey("tshirt", "hoodie"),
  pairKey("shirt", "sweater"),
  pairKey("polo", "sweater"),
]);

/** Realistic everyday 2-piece layering pairs inside Layering / Outer. */
const ALLOWED_OUTER_PAIRS = new Set([
  pairKey("overshirt", "jacket"),
  pairKey("overshirt", "overcoat"),
  pairKey("cardigan", "blazer"),
  pairKey("cardigan", "jacket"),
  pairKey("cardigan", "overcoat"),
  pairKey("blazer", "overcoat"),
]);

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

export interface PieceCompatibilityResult {
  readonly allowed: boolean;
  /** When selecting a mutually exclusive piece (Bottom or Footwear), replaces this ID */
  readonly replacesId?: string;
  readonly reason?: string;
}

/**
 * Enforces physical wearing rules:
 * - Bottom (trousers, jeans, chinos, shorts): max 1 (auto-replaces previous)
 * - Footwear (shoes, boots): max 1 (auto-replaces previous)
 * - Inner / Top: max 2, only realistic layering pairs
 * - Layering / Outer: max 2, only realistic layering pairs
 * - Combined upper layers (Inner + Outer): max 3
 * - Total outfit pieces: max 5
 */
export function canAddPieceToSelection(
  currentIds: readonly string[],
  candidateId: string
): PieceCompatibilityResult {
  const candidate = getCategoryById(candidateId);
  if (!candidate) return { allowed: false, reason: "Unknown clothing item." };
  if (currentIds.includes(candidateId)) return { allowed: true };

  const currentCats = currentIds
    .map((id) => getCategoryById(id))
    .filter((c): c is OutfitCategory => Boolean(c));

  // Mutually exclusive: Bottom (always allow swapping even at max 5)
  if (candidate.layer === 3) {
    const existingBottom = currentCats.find((c) => c.layer === 3);
    if (existingBottom) {
      return { allowed: true, replacesId: existingBottom.id };
    }
  }

  // Mutually exclusive: Footwear (always allow swapping even at max 5)
  if (FOOTWEAR_IDS.has(candidate.id)) {
    const existingFootwear = currentCats.find((c) => FOOTWEAR_IDS.has(c.id));
    if (existingFootwear) {
      return { allowed: true, replacesId: existingFootwear.id };
    }
  }

  if (currentCats.length >= MAX_OUTFIT_PIECES) {
    return {
      allowed: false,
      reason: `Max ${MAX_OUTFIT_PIECES} pieces per outfit. Remove one first.`,
    };
  }

  if (candidate.layer === 1 || candidate.layer === 2) {
    const upperCount = currentCats.filter(
      (c) => c.layer === 1 || c.layer === 2
    ).length;
    if (upperCount >= MAX_UPPER_LAYERS) {
      return {
        allowed: false,
        reason: `Max ${MAX_UPPER_LAYERS} upper-body layers at once.`,
      };
    }
  }

  if (candidate.layer === 1) {
    const existingInners = currentCats.filter((c) => c.layer === 1);
    if (existingInners.length >= 2) {
      return {
        allowed: false,
        reason: `Max 2 inner tops (already have ${existingInners.map((c) => c.label).join(" + ")}).`,
      };
    }
    if (existingInners.length === 1) {
      const other = existingInners[0];
      if (!ALLOWED_INNER_PAIRS.has(pairKey(other.id, candidate.id))) {
        return {
          allowed: false,
          reason: `Can't layer ${other.label} and ${candidate.label} together.`,
        };
      }
    }
  }

  if (candidate.layer === 2) {
    const existingOuters = currentCats.filter((c) => c.layer === 2);
    if (existingOuters.length >= 2) {
      return {
        allowed: false,
        reason: `Max 2 outer layers (already have ${existingOuters.map((c) => c.label).join(" + ")}).`,
      };
    }
    if (existingOuters.length === 1) {
      const other = existingOuters[0];
      if (!ALLOWED_OUTER_PAIRS.has(pairKey(other.id, candidate.id))) {
        return {
          allowed: false,
          reason: `Can't wear ${other.label} and ${candidate.label} together.`,
        };
      }
    }
  }

  return { allowed: true };
}

export function validateOutfitSelection(pieceIds: readonly string[]): {
  valid: boolean;
  reason?: string;
} {
  const unique = Array.from(new Set(pieceIds));
  if (unique.length < 2) {
    return { valid: false, reason: "Choose at least 2 pieces." };
  }
  const built: string[] = [];
  for (const id of unique) {
    const check = canAddPieceToSelection(built, id);
    if (!check.allowed) return { valid: false, reason: check.reason };
    if (check.replacesId) {
      const existing = getCategoryById(check.replacesId);
      const next = getCategoryById(id);
      return {
        valid: false,
        reason: `Pick only 1 ${next?.layer === 3 ? "bottom" : "pair of footwear"} (${existing?.label} and ${next?.label} conflict).`,
      };
    }
    built.push(id);
  }
  return { valid: true };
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
  /** True when a locked universal neutral (e.g., Optic White / #ffffff) is layered over an original Wada palette */
  readonly neutralBridge?: boolean;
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

  if (rotationOffset === 0 && unlocked.length > 1 && pool.length > 1) {
    // Visual-weight placement: darkest/lowest-chroma anchors footwear & bottoms;
    // cleaner/lighter colours sit near the face on tops.
    const byAnchorWeight = [...pool].sort((a, b) => {
      const scoreA = a.labD50[0] + Math.hypot(a.labD50[1], a.labD50[2]) * 0.35;
      const scoreB = b.labD50[0] + Math.hypot(b.labD50[1], b.labD50[2]) * 0.35;
      return scoreA - scoreB;
    });
    const slotsBottomUp = [...unlocked].sort((a, b) => b.layer - a.layer);
    slotsBottomUp.forEach((slot, idx) => {
      result[slot.pieceId] = byAnchorWeight[idx % byAnchorWeight.length];
    });
    return result;
  }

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
        .filter((h): h is string =>
          Boolean(
            h &&
              (getColorByHex(h) ||
                getModernColorByHex(h) ||
                isUniversalNeutralHex(h))
          )
        )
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

  // Universal-neutral fallback: Sanzo Wada's 1933 book only has 1 pure White (#ffffff)
  // palette (No. 55) because the cream paper acted as white. When a user locks White
  // or another universal neutral and gets < 4 exact matches, pair it as a layered
  // neutral anchor with authentic Wada palettes (clearly flagged neutralBridge: true).
  const neutralLockedHexes = lockedHexes.filter((h) => isUniversalNeutralHex(h));
  const nonNeutralLockedHexes = lockedHexes.filter(
    (h) => !isUniversalNeutralHex(h)
  );

  if (scored.length < 4 && neutralLockedHexes.length > 0) {
    const existingIds = new Set(scored.map((s) => s.palette.id));
    const bridgePool =
      nonNeutralLockedHexes.length > 0
        ? filterPalettesByColorsAndSize(nonNeutralLockedHexes, explicitSize)
        : explicitSize
          ? getAllPalettes().filter((p) => p.size === explicitSize)
          : getAllPalettes();

    const bridges: OutfitSuggestion[] = [];
    for (const palette of bridgePool) {
      if (existingIds.has(palette.id)) continue;
      const assignments = assignPaletteToSlots(palette, slots, 0);
      // Keep the user's actual locked neutral colour visible on its garment slot
      for (const slot of slots) {
        if (slot.colorHex && isUniversalNeutralHex(slot.colorHex)) {
          const sanzoNeutral = getColorByHex(slot.colorHex);
          if (sanzoNeutral) {
            assignments[slot.pieceId] = sanzoNeutral;
          } else {
            const modern = getModernColorByHex(slot.colorHex);
            if (modern) {
              assignments[slot.pieceId] = {
                name: modern.name,
                hex: modern.hex.toLowerCase(),
                rgb: modern.rgb,
                cmyk: [0, 0, 0, 0],
                lab: modern.labD50,
                labD50: modern.labD50,
                swatch: 0,
                combinations: [],
              };
            }
          }
        }
      }
      const ownedCount = owned
        ? palette.colors.filter((c) => owned.has(c.hex)).length
        : 0;

      let bridgeScore = 0;
      if (palette.size === desiredSize) bridgeScore += 24;
      else if (palette.size < desiredSize) bridgeScore += 10;
      bridgeScore += ownedCount * 10;

      const upper = slots.find((s) => s.layer <= 2);
      const bottom = slots.find((s) => s.layer === 3);
      if (upper && bottom) {
        const uc = assignments[upper.pieceId];
        const bc = assignments[bottom.pieceId];
        if (uc && bc) {
          bridgeScore += Math.min(20, Math.abs(uc.labD50[0] - bc.labD50[0]) * 0.35);
        }
      }

      bridges.push({
        palette,
        assignments,
        ownedCount,
        score: Number((bridgeScore * 0.85).toFixed(1)),
        neutralBridge: true,
      });
    }

    bridges.sort((a, b) => b.score - a.score || a.palette.id - b.palette.id);
    const maxTotal = options.limit ?? 12;
    const needed = Math.max(0, maxTotal - scored.length);
    scored.push(...bridges.slice(0, needed));
  }

  return options.limit ? scored.slice(0, options.limit) : scored;
}

/**
 * Formats a concise shareable summary for clipboard copy / messaging apps.
 */
export function formatOutfitSummaryText(
  paletteId: number,
  pieces: readonly { label: string; colorName: string; colorHex: string }[],
  name?: string
): string {
  const heading = name?.trim()
    ? `${name.trim()} (Sanzo No. ${paletteId})`
    : `Sanzo No. ${paletteId}`;
  const body = pieces
    .map((p) => `${p.label}: ${p.colorName} (${p.colorHex.toUpperCase()})`)
    .join(" · ");
  return `${heading} — ${body}`;
}

export interface WardrobeGapAnalysis {
  readonly fullyOwnedCount: number;
  readonly partialOwnedCount: number;
  readonly suggestions: readonly {
    readonly color: SanzoColor;
    readonly completesCount: number;
    readonly pairsWithCount: number;
  }[];
}

/**
 * Analyzes which authentic Sanzo palettes are already covered by the user's
 * Closet and ranks unowned dictionary colours that unlock the most combos.
 */
export function findWardrobeGapSuggestions(
  ownedHexes: ReadonlySet<string>,
  limit = 3
): WardrobeGapAnalysis {
  const normalized = new Set(
    Array.from(ownedHexes).map((h) => h.toLowerCase())
  );
  const palettes = getAllPalettes();

  let fullyOwnedCount = 0;
  let partialOwnedCount = 0;
  const completesMap = new Map<string, number>();
  const pairsMap = new Map<string, number>();

  for (const palette of palettes) {
    const missing = palette.colors.filter(
      (c) => !normalized.has(c.hex.toLowerCase())
    );
    if (missing.length === 0) {
      fullyOwnedCount++;
    } else if (missing.length < palette.size) {
      partialOwnedCount++;
      if (missing.length === 1) {
        const key = missing[0].hex.toLowerCase();
        completesMap.set(key, (completesMap.get(key) ?? 0) + 1);
      }
      for (const c of missing) {
        const key = c.hex.toLowerCase();
        pairsMap.set(key, (pairsMap.get(key) ?? 0) + 1);
      }
    } else if (normalized.size === 0) {
      for (const c of palette.colors) {
        const key = c.hex.toLowerCase();
        pairsMap.set(key, (pairsMap.get(key) ?? 0) + 1);
      }
    }
  }

  const candidateHexes = new Set([
    ...completesMap.keys(),
    ...pairsMap.keys(),
  ]);

  const suggestions = Array.from(candidateHexes)
    .map((hex) => {
      const color = getColorByHex(hex);
      if (!color) return null;
      return {
        color,
        completesCount: completesMap.get(hex) ?? 0,
        pairsWithCount: pairsMap.get(hex) ?? 0,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .sort(
      (a, b) =>
        b.completesCount - a.completesCount ||
        b.pairsWithCount - a.pairsWithCount ||
        a.color.name.localeCompare(b.color.name)
    )
    .slice(0, limit);

  return {
    fullyOwnedCount,
    partialOwnedCount,
    suggestions,
  };
}
