import type { AppMode, PaletteSize } from "./types";

export interface ModeConfig {
  readonly id: AppMode;
  readonly label: string;
  readonly itemNoun: string;
  readonly itemNounPlural: string;
  readonly selectHeading: string;
  readonly selectHint: string;
  readonly sizeQuestion: string;
  readonly sizeExplanation: string;
  readonly headerCountLabel: string;
  readonly pairPlaceholder: string;
  readonly tags: readonly string[];
  readonly slotRoles: Record<1 | 2 | 3 | 4, string>;
  readonly tipText: (size: PaletteSize, comboId: number) => string;
}

export const MODE_CONFIG: Record<AppMode, ModeConfig> = {
  wardrobe: {
    id: "wardrobe",
    label: "Wardrobe",
    itemNoun: "clothing item",
    itemNounPlural: "garments",
    selectHeading: "Select clothing area",
    selectHint:
      "Tap the dot onto a plain patch of fabric (away from shadows or the background).",
    sizeQuestion: "How many colours do you want to wear?",
    sizeExplanation:
      "Count different colours, not pieces. A navy jacket and navy trousers still count as 1 colour.",
    headerCountLabel: "Outfit colours",
    pairPlaceholder: "Add a 2nd colour",
    tags: [
      "T-shirt",
      "Shirt",
      "Polo",
      "Sweater",
      "Hoodie",
      "Overshirt",
      "Cardigan",
      "Blazer",
      "Jacket",
      "Overcoat",
      "Trousers",
      "Jeans",
      "Chinos",
      "Shorts",
      "Belt",
      "Shoes",
      "Boots",
      "Cap",
    ],
    slotRoles: {
      1: "Main base",
      2: "Secondary",
      3: "Layer / tie-in",
      4: "Accent",
    },
    tipText: (size, comboId) =>
      `Tip: Two pieces can share a number (like a shirt and jacket both in 1). Staying inside these ${size} colours keeps Combination No. ${comboId}.`,
  },
  home: {
    id: "home",
    label: "Home",
    itemNoun: "surface or piece",
    itemNounPlural: "items",
    selectHeading: "Select surface area",
    selectHint:
      "Tap or drag over a matte, evenly lit patch of paint, fabric, or wood to avoid glare.",
    sizeQuestion: "How many different colours do you want in your space?",
    sizeExplanation:
      "Count distinct colours, not separate pieces. A wall and rug in the same tone (both slot 1) still count as one colour in the palette.",
    headerCountLabel: "Room colours",
    pairPlaceholder: "Add 2nd piece colour",
    tags: ["Wall", "Sofa", "Curtains", "Wood", "Rug", "Accent"],
    slotRoles: {
      1: "Dominant",
      2: "Main piece",
      3: "Secondary",
      4: "Accent",
    },
    tipText: (size, comboId) =>
      `Tip: Multiple surfaces can share one slot number (for example, Wall and Rug both in slot 1, Sofa in slot 2). Staying within these ${size} colours preserves Combination No. ${comboId}.`,
  },
};

export const SWATCH_FAMILIES: readonly {
  readonly id: number;
  readonly label: string;
  readonly previewHex: string;
}[] = [
  { id: 0, label: "Reds & pinks", previewHex: "#f8b6ba" },
  { id: 1, label: "Yellows & earth", previewHex: "#ebd3a2" },
  { id: 2, label: "Greens", previewHex: "#b4cdc2" },
  { id: 3, label: "Blues", previewHex: "#97acc8" },
  { id: 4, label: "Purples", previewHex: "#b984af" },
  { id: 5, label: "Neutrals", previewHex: "#b6bfc1" },
];

export const SLOT_PROPORTIONS: Record<PaletteSize, readonly number[]> = {
  2: [62, 38],
  3: [55, 30, 15],
  4: [46, 26, 16, 12],
};

export function formatSlotOrdinal(slot: number): string {
  if (slot === 1) return "1st";
  if (slot === 2) return "2nd";
  if (slot === 3) return "3rd";
  return "4th";
}
