import roleRules from "@/data/role-rules.json";
import { labToLch, rgbToHex, srgbToLabD50, hexToRgb } from "./color-space";
import { getGeneratedProvenance } from "./palette-index";
import type {
  GarmentRole,
  OutfitPiece,
  OutfitPieceCount,
  PaletteColorRecord,
  PaletteRecord,
} from "./types";

/**
 * Dynamic 3-, 4-, and 5-piece outfit generator (Spec v1.0 §8).
 *
 * Strictly separates garment count (3, 4, or 5) from unique palette colour count
 * (2, 3, 4, or generated 5). Original Wada palettes remain immutable; when a
 * 5th distinct colour is requested, it is explicitly marked source: "generated".
 */

export type FivePieceStrategy = "repeat_neutral" | "extend_generated";

export interface GeneratedOutfitCandidate {
  readonly pieces: readonly OutfitPiece[];
  readonly paletteRecord: PaletteRecord;
  readonly pieceCount: number;
  readonly uniqueColorCount: number;
  readonly hasRepeatedColors: boolean;
  readonly repeatedCount: number;
  readonly isGeneratedExtension: boolean;
}

const DEFAULT_BLUEPRINTS: Record<OutfitPieceCount, readonly GarmentRole[]> = {
  2: roleRules.defaultBlueprints["2"] as GarmentRole[],
  3: roleRules.defaultBlueprints["3"] as GarmentRole[],
  4: roleRules.defaultBlueprints["4"] as GarmentRole[],
  5: roleRules.defaultBlueprints["5"] as GarmentRole[],
};

export function createDefaultOutfitPieces(
  count: OutfitPieceCount
): OutfitPiece[] {
  return DEFAULT_BLUEPRINTS[count].map((role, index) => ({
    id: `${role}-${index + 1}`,
    role,
    label: roleRules.roles[role].label,
  }));
}

/**
 * Chooses the best neutral/low-chroma colour from a palette for repeating
 * across supporting roles (footwear, bag, outerwear, trousers).
 */
function pickNeutralAnchor(
  colors: readonly PaletteColorRecord[]
): PaletteColorRecord {
  return [...colors].sort((a, b) => {
    const lchA = labToLch(a.labD50);
    const lchB = labToLch(b.labD50);
    // Prefer lower chroma and grounded lightness
    const scoreA = lchA[1] * 1.4 + Math.max(0, lchA[0] - 78);
    const scoreB = lchB[1] * 1.4 + Math.max(0, lchB[0] - 78);
    return scoreA - scoreB;
  })[0];
}

/**
 * Deterministically synthesizes a balanced neutral bridge colour (not a Wada
 * swatch!) to extend an original 4-colour palette to 5 distinct colours.
 */
function synthesizeBridgeColor(
  colors: readonly PaletteColorRecord[]
): PaletteColorRecord {
  const lightnessValues = colors.map((c) => c.labD50[0]);
  const minL = Math.min(...lightnessValues);
  const maxL = Math.max(...lightnessValues);

  // Pick dark grounding charcoal if palette leans light; warm off-white if dark
  const isLightPalette = minL > 38;
  const rgb: readonly [number, number, number] = isLightPalette
    ? [44, 46, 52]
    : maxL < 72
      ? [235, 231, 223]
      : [122, 118, 112];
  const hex = rgbToHex(rgb);
  const name = isLightPalette
    ? "Studio Charcoal (Generated)"
    : maxL < 72
      ? "Soft Chalk (Generated)"
      : "Warm Stone (Generated)";

  return {
    id: `generated-bridge-${hex.replace("#", "")}`,
    name,
    hex,
    rgb,
    labD50: srgbToLabD50(rgb),
    source: "generated",
  };
}

/**
 * Maps any dynamic array of OutfitPieces onto an immutable PaletteRecord.
 * Respects locked pieces (never silently overwrites `piece.colorHex`),
 * repeats neutral swatches when pieces.length > colors.length, or appends a
 * clearly labelled `generated` bridge swatch when `strategy === "extend_generated"`.
 */
export function generateOutfitForPalette(
  inputPieces: readonly OutfitPiece[],
  baseRecord: PaletteRecord,
  options: {
    readonly strategy?: FivePieceStrategy;
  } = {}
): GeneratedOutfitCandidate {
  const strategy: FivePieceStrategy = options.strategy ?? "repeat_neutral";
  const needsExtension =
    strategy === "extend_generated" &&
    inputPieces.length > baseRecord.colors.length;

  let workingRecord: PaletteRecord = baseRecord;
  let workingColors: PaletteColorRecord[] = [...baseRecord.colors];

  if (needsExtension) {
    const bridge = synthesizeBridgeColor(baseRecord.colors);
    workingColors = [...baseRecord.colors, bridge];
    workingRecord = {
      id: `${baseRecord.id}-ext-${workingColors.length}`,
      source: "generated",
      sourcePaletteId: baseRecord.sourcePaletteId,
      originalSize: baseRecord.originalSize,
      colors: workingColors,
      provenance: getGeneratedProvenance(
        `App-generated extension of original ${baseRecord.originalSize}-colour Wada palette #${baseRecord.sourcePaletteId} with 1 neutral bridge swatch.`
      ),
    };
  }

  const neutralAnchor = pickNeutralAnchor(workingColors);
  const usedCounts = new Map<string, number>();

  const assignedPieces: OutfitPiece[] = inputPieces.map((piece) => {
    // Respect locked user colour exactly as provided
    if (piece.locked && piece.colorHex) {
      usedCounts.set(piece.colorHex, (usedCounts.get(piece.colorHex) ?? 0) + 1);
      return {
        ...piece,
        assignedPaletteColorHex: piece.colorHex,
        assignedPaletteColorId: piece.assignedPaletteColorId ?? piece.colorHex,
        isGeneratedColor: false,
      };
    }

    // Prefer an unused palette colour first
    const unused = workingColors.find((c) => !usedCounts.has(c.hex));
    let chosen: PaletteColorRecord;
    if (unused) {
      // For anchoring roles (trousers/outerwear/footwear/bag), prefer neutral-leaning unused swatch
      const roleRule = roleRules.roles[piece.role];
      if (roleRule?.preferNeutral) {
        const neutralUnused = [...workingColors]
          .filter((c) => !usedCounts.has(c.hex))
          .sort((a, b) => labToLch(a.labD50)[1] - labToLch(b.labD50)[1])[0];
        chosen = neutralUnused ?? unused;
      } else {
        chosen = unused;
      }
    } else {
      // Repeat a neutral anchor when garment count > palette size
      chosen = neutralAnchor;
    }

    usedCounts.set(chosen.hex, (usedCounts.get(chosen.hex) ?? 0) + 1);
    return {
      ...piece,
      assignedPaletteColorHex: chosen.hex,
      assignedPaletteColorId: chosen.id,
      isGeneratedColor: chosen.source === "generated",
    };
  });

  const assignedHexes = assignedPieces
    .map((p) => p.assignedPaletteColorHex)
    .filter((h): h is string => Boolean(h));
  const uniqueColorCount = new Set(assignedHexes).size;
  const repeatedCount = Math.max(0, assignedHexes.length - uniqueColorCount);

  return {
    pieces: assignedPieces,
    paletteRecord: workingRecord,
    pieceCount: assignedPieces.length,
    uniqueColorCount,
    hasRepeatedColors: repeatedCount > 0,
    repeatedCount,
    isGeneratedExtension: workingRecord.source === "generated",
  };
}

/**
 * Helper to compute Lab D50 from any OutfitPiece's hex colour if present.
 */
export function getPieceHexLab(hex?: string) {
  if (!hex) return null;
  const rgb = hexToRgb(hex);
  return rgb ? srgbToLabD50(rgb) : null;
}
