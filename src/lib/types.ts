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

/* -------------------------------------------------------------------------- */
/*  Mathematical Outfit Intelligence Engine types (Spec v1.0, additive)       */
/* -------------------------------------------------------------------------- */

export type Illuminant = "D50" | "D65";

export interface TaggedLab {
  readonly illuminant: Illuminant;
  readonly lab: Lab;
}

export type XYZ = readonly [number, number, number];
export type HSL = readonly [number, number, number]; // [0..360, 0..100, 0..100]
export type HSV = readonly [number, number, number]; // [0..360, 0..100, 0..100]
export type LCh = readonly [number, number, number]; // [0..100, >=0, 0..360)

export type OutfitPieceCount = 2 | 3 | 4 | 5;

export type GarmentPattern = "solid" | "stripe" | "check" | "print" | "textured";

export type GarmentRole =
  | "top"
  | "trousers"
  | "outerwear"
  | "footwear"
  | "bag"
  | "accessory";

export type PaletteSource = "wada" | "generated" | "user";

export interface OutfitPiece {
  readonly id: string;
  readonly role: GarmentRole;
  readonly label?: string;
  /** User's actual scanned or manually chosen sRGB hex (never silently replaced) */
  readonly colorHex?: string;
  /** Assigned palette swatch hex (may be shared across multiple garments) */
  readonly assignedPaletteColorHex?: string;
  /** Assigned palette colour name or identifier */
  readonly assignedPaletteColorId?: string;
  /** True when the user locks this piece's colour during regeneration */
  readonly locked?: boolean;
  /** True when colour was algorithmically generated beyond an original Wada palette */
  readonly isGeneratedColor?: boolean;
}

export interface PaletteColorRecord {
  readonly id: string;
  readonly name: string;
  readonly hex: string;
  readonly rgb: RGB;
  readonly labD50: Lab;
  readonly source: PaletteSource;
}

export interface PaletteProvenance {
  readonly dataset: string;
  readonly version: string;
  readonly licence: string;
  readonly attribution: string;
  readonly url?: string;
  readonly isOriginal: boolean;
  readonly extensionNote?: string;
}

export interface PaletteRecord {
  readonly id: string;
  readonly source: PaletteSource;
  readonly sourcePaletteId?: number;
  readonly originalSize: number;
  readonly colors: readonly PaletteColorRecord[];
  readonly provenance: PaletteProvenance;
}

export interface ScoreBreakdown {
  readonly paletteMatch: number; // W in [0, 1]
  readonly harmonyFeatures: number; // C in [0, 1]
  readonly hueCompatibility: number; // H in [0, 1]
  readonly lightnessChromaBalance: number; // V in [0, 1]
  readonly roleAreaBalance: number; // R in [0, 1]
  readonly userPreference: number; // U in [0, 1]
  readonly mismatchPenalties: number; // P in [0, 1]
  readonly totalScore: number; // S in [0, 1]
}

export interface RecommendationExplanation {
  readonly headline: string;
  readonly harmonyProfile: string;
  readonly sourceSummary: string;
  readonly positives: readonly string[];
  readonly negatives: readonly string[];
  readonly hasRepeatedColors: boolean;
  readonly isGeneratedExtension: boolean;
  readonly repeatedCount: number;
}

export type FeedbackAction = "like" | "dislike" | "save" | "select" | "reject_color";

export interface UserFeedbackEvent {
  readonly id: string;
  readonly action: FeedbackAction;
  readonly paletteId: string;
  readonly sourcePaletteId?: number;
  readonly colorHex?: string;
  readonly pieceCount?: OutfitPieceCount;
  readonly configVersion: string;
  readonly timestamp: number;
}


