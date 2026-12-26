export type RGB = readonly [number, number, number];
export type CMYK = readonly [number, number, number, number];
export type Lab = readonly [number, number, number];
export type WhiteBalanceGains = readonly [number, number, number];

export type PaletteSize = 2 | 3 | 4;

export type AppMode = "wardrobe" | "home";

export type SampleWarning = "mixed" | "shadow" | "overexposed";

export interface SampleQuality {
  readonly stdDevLuma: number;
  readonly dominantShare: number;
  readonly warning?: SampleWarning;
  readonly message?: string;
}

export interface SanzoColor {
  readonly name: string;
  readonly hex: string;
  readonly rgb: RGB;
  readonly cmyk: CMYK;
  readonly lab: Lab;
  readonly labD50: Lab;
  readonly swatch: number;
  readonly combinations: readonly number[];
}

export interface RawSanzoColor {
  name: string;
  hex: string;
  rgb: [number, number, number];
  cmyk: [number, number, number, number];
  lab: [number, number, number];
  swatch: number;
  combinations: number[];
}

export interface Palette {
  readonly id: number;
  readonly size: PaletteSize;
  readonly colors: readonly SanzoColor[];
}

export interface ColorMatch {
  readonly color: SanzoColor;
  readonly deltaE: number;
  readonly confidenceLabel: "Very close" | "Close" | "Approximate";
}

export interface SelectionRect {
  /** Normalized coordinates in [0, 1] relative to image dimensions */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SampledColorResult {
  readonly rgb: RGB;
  readonly hex: string;
  readonly labD50: Lab;
  readonly sampleCount: number;
  readonly quality?: SampleQuality;
  readonly whiteBalanced?: boolean;
}

export interface RecentScanEntry {
  readonly hex: string;
  readonly name: string;
  readonly mode: AppMode;
  readonly tag?: string;
  readonly timestamp: number;
}

export interface SlotAssignment {
  /** Maps colour hex -> slot number (1..4). Multiple colours can share a number when pairing items. */
  readonly slots: Record<string, number>;
  /** Maps item tag (e.g. "Top", "Jacket", "Trousers") -> slot number (1..4). */
  readonly itemTags: Record<string, number>;
}

export interface WardrobeItem {
  readonly id: string;
  readonly label: string;
  readonly colorHex: string;
  readonly colorName: string;
  readonly tag?: string;
  readonly createdAt: number;
}

export type OutfitLayer = 1 | 2 | 3 | 4;

export interface OutfitCategory {
  readonly id: string;
  readonly label: string;
  readonly layer: OutfitLayer;
  readonly group: "Inner / Top" | "Layering / Outer" | "Bottom" | "Footwear & Accent";
}

export interface OutfitPieceSlot {
  readonly pieceId: string;
  readonly label: string;
  readonly layer: OutfitLayer;
  readonly colorHex: string | null;
}

export interface SavedOutfit {
  readonly id: string;
  readonly paletteId: number;
  readonly name?: string;
  readonly slots: readonly {
    readonly pieceId: string;
    readonly label: string;
    readonly layer: OutfitLayer;
    readonly colorHex: string;
  }[];
  readonly createdAt: number;
}

export type SkinUndertone = "warm" | "cool" | "neutral" | "olive";

export type SkinDepthGroup = "fair" | "wheatish" | "brown" | "deep";

export interface SkinToneProfile {
  /** Monk Skin Tone index (1..10) */
  readonly mst: number;
  readonly undertone: SkinUndertone;
  readonly source: "manual" | "photo";
  /** Stored only as a colorimetric summary; photos are never saved */
  readonly ita?: number;
  readonly hueAngle?: number;
  readonly updatedAt: number;
}

