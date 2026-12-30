import rawColors from "@/data/colors.json";
import paletteMetadata from "@/data/palette-metadata.json";
import { srgbToLabD50 } from "./color-space";
import type {
  Palette,
  PaletteProvenance,
  PaletteRecord,
  PaletteSize,
  RawSanzoColor,
  SanzoColor,
} from "./types";

const COLORS: readonly SanzoColor[] = (rawColors as RawSanzoColor[]).map((entry) => ({
  name: entry.name,
  hex: entry.hex.toLowerCase(),
  rgb: [entry.rgb[0], entry.rgb[1], entry.rgb[2]] as const,
  cmyk: [entry.cmyk[0], entry.cmyk[1], entry.cmyk[2], entry.cmyk[3]] as const,
  lab: [entry.lab[0], entry.lab[1], entry.lab[2]] as const,
  // Compute CIELAB using the exact same D50 sRGB->Lab pipeline used for scanned samples
  labD50: srgbToLabD50(entry.rgb),
  swatch: entry.swatch,
  combinations: [...entry.combinations].sort((a, b) => a - b),
}));

const COLOR_BY_HEX = new Map<string, SanzoColor>();
const COLOR_BY_NAME = new Map<string, SanzoColor>();

for (const color of COLORS) {
  COLOR_BY_HEX.set(color.hex.toLowerCase(), color);
  COLOR_BY_NAME.set(color.name.toLowerCase(), color);
}

const paletteMap = new Map<number, SanzoColor[]>();
for (const color of COLORS) {
  for (const comboId of color.combinations) {
    const list = paletteMap.get(comboId);
    if (list) {
      list.push(color);
    } else {
      paletteMap.set(comboId, [color]);
    }
  }
}

const PALETTES: readonly Palette[] = Array.from(paletteMap.entries())
  .sort(([a], [b]) => a - b)
  .map(([id, colors]) => {
    const size = colors.length;
    if (size !== 2 && size !== 3 && size !== 4) {
      throw new Error(`Invalid palette size ${size} for combination #${id}`);
    }
    return {
      id,
      size: size as PaletteSize,
      colors,
    };
  });

const PALETTE_BY_ID = new Map<number, Palette>();
const PALETTE_HEX_SETS = new Map<number, ReadonlySet<string>>();
for (const palette of PALETTES) {
  PALETTE_BY_ID.set(palette.id, palette);
  PALETTE_HEX_SETS.set(
    palette.id,
    new Set(palette.colors.map((c) => c.hex))
  );
}

export function getAllColors(): readonly SanzoColor[] {
  return COLORS;
}

export function getAllPalettes(): readonly Palette[] {
  return PALETTES;
}

export function getPaletteById(id: number): Palette | undefined {
  return PALETTE_BY_ID.get(id);
}

export function getColorByHex(hex: string): SanzoColor | undefined {
  const normalized = hex.trim().toLowerCase();
  return COLOR_BY_HEX.get(normalized.startsWith("#") ? normalized : `#${normalized}`);
}

export function getColorByName(name: string): SanzoColor | undefined {
  return COLOR_BY_NAME.get(name.trim().toLowerCase());
}

export function searchColors(query: string): readonly SanzoColor[] {
  const q = query.trim().toLowerCase();
  if (!q) return COLORS;
  const normalizedHex = q.startsWith("#") ? q : `#${q}`;
  return COLORS.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.hex.includes(q) ||
      c.hex === normalizedHex
  );
}

/**
 * Returns every original Sanzo Wada palette that:
 * 1. Contains the exact confirmed base colour.
 * 2. Has the exact requested distinct colour count (2, 3, or 4).
 */
export function filterPalettesByColorAndSize(
  baseColorHex: string,
  size: PaletteSize
): readonly Palette[] {
  return filterPalettesByColorsAndSize([baseColorHex], size);
}

/**
 * Returns every original Sanzo Wada palette that contains ALL supplied colours
 * (deduplicated) and optionally matches an exact palette size (2, 3, or 4).
 */
export function filterPalettesByColorsAndSize(
  colorHexes: readonly string[],
  size?: PaletteSize
): readonly Palette[] {
  const seen = new Set<string>();
  const requiredColors: SanzoColor[] = [];
  for (const hex of colorHexes) {
    const color = getColorByHex(hex);
    if (color && !seen.has(color.hex)) {
      seen.add(color.hex);
      requiredColors.push(color);
    }
  }
  if (requiredColors.length === 0) return [];

  let anchor = requiredColors[0];
  for (let i = 1; i < requiredColors.length; i++) {
    if (requiredColors[i].combinations.length < anchor.combinations.length) {
      anchor = requiredColors[i];
    }
  }

  const results: Palette[] = [];
  for (const id of anchor.combinations) {
    const palette = PALETTE_BY_ID.get(id);
    if (!palette) continue;
    if (size !== undefined && palette.size !== size) continue;
    if (requiredColors.length > 1) {
      const hexSet = PALETTE_HEX_SETS.get(id);
      if (!hexSet) continue;
      let match = true;
      for (const req of requiredColors) {
        if (!hexSet.has(req.hex)) {
          match = false;
          break;
        }
      }
      if (!match) continue;
    }
    results.push(palette);
  }
  return results;
}

export function getAvailablePaletteSizesForColor(baseColorHex: string): readonly PaletteSize[] {
  return getAvailablePaletteSizesForColors([baseColorHex]);
}

export function getAvailablePaletteSizesForColors(
  colorHexes: readonly string[]
): readonly PaletteSize[] {
  const sizes: PaletteSize[] = [2, 3, 4];
  return sizes.filter((s) => filterPalettesByColorsAndSize(colorHexes, s).length > 0);
}

export interface PaletteBrowseFilter {
  readonly size?: PaletteSize | "all";
  readonly swatch?: number | "all";
  readonly query?: string;
  readonly favoriteIds?: ReadonlySet<number>;
  readonly favoritesOnly?: boolean;
}

/**
 * Filters the full 348-palette dictionary index for Browse & Favourites views.
 */
export function browsePalettes(filter: PaletteBrowseFilter): readonly Palette[] {
  const q = filter.query?.trim().toLowerCase() ?? "";
  const numericQuery = q.replace(/^(no\.?\s*|#)/i, "");
  const isNumber = /^\d+$/.test(numericQuery);

  return PALETTES.filter((palette) => {
    if (filter.favoritesOnly && !filter.favoriteIds?.has(palette.id)) {
      return false;
    }
    if (filter.size && filter.size !== "all" && palette.size !== filter.size) {
      return false;
    }
    if (
      filter.swatch !== undefined &&
      filter.swatch !== "all" &&
      !palette.colors.some((c) => c.swatch === filter.swatch)
    ) {
      return false;
    }
    if (q) {
      if (isNumber && String(palette.id).includes(numericQuery)) {
        return true;
      }
      const matchesColor = palette.colors.some(
        (c) => c.name.toLowerCase().includes(q) || c.hex.includes(q)
      );
      if (!matchesColor) return false;
    }
    return true;
  });
}

const WADA_PROVENANCE: PaletteProvenance = {
  dataset: paletteMetadata.datasets.wada.dataset,
  version: paletteMetadata.datasets.wada.version,
  licence: paletteMetadata.datasets.wada.licence,
  attribution: paletteMetadata.datasets.wada.attribution,
  url: paletteMetadata.datasets.wada.url,
  isOriginal: true,
};

const PALETTE_RECORDS: readonly PaletteRecord[] = PALETTES.map((palette) => ({
  id: `wada-${palette.id}`,
  source: "wada" as const,
  sourcePaletteId: palette.id,
  originalSize: palette.size,
  colors: palette.colors.map((c) => ({
    id: `wada-color-${c.hex.replace("#", "")}`,
    name: c.name,
    hex: c.hex,
    rgb: c.rgb,
    labD50: c.labD50,
    source: "wada" as const,
  })),
  provenance: WADA_PROVENANCE,
}));

const PALETTE_RECORD_BY_ID = new Map<number, PaletteRecord>(
  PALETTE_RECORDS.map((rec) => [rec.sourcePaletteId!, rec])
);

export function getAllPaletteRecords(): readonly PaletteRecord[] {
  return PALETTE_RECORDS;
}

export function getPaletteRecordById(id: number): PaletteRecord | undefined {
  return PALETTE_RECORD_BY_ID.get(id);
}

export function getGeneratedProvenance(extensionNote: string): PaletteProvenance {
  return {
    dataset: paletteMetadata.datasets.generated.dataset,
    version: paletteMetadata.datasets.generated.version,
    licence: paletteMetadata.datasets.generated.licence,
    attribution: paletteMetadata.datasets.generated.attribution,
    isOriginal: false,
    extensionNote,
  };
}

