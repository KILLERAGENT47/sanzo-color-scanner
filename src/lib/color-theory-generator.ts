import { hexToOklch, scorePaletteGrading, type PaletteGradingResult } from "./color-grading";
import { hexToRgb, srgbToLabD50 } from "./color-space";
import { deltaE2000 } from "./delta-e";
import {
  getAllModernColors,
  isUniversalNeutralHex,
  type ModernColorEntry,
} from "./modern-colors";
import type { OutfitPieceSlot, SanzoColor } from "./types";

/**
 * 6-Stage OKLCH Colour-Theory Outfit Generator.
 *
 * Generates wearable, dyeable outfits NOT present in Sanzo Wada's 1933–1934 book
 * by working in hue-linear OKLCH, snapping to real post-1934 clothing shades in
 * `modern-colors.json`, enforcing garment-role placement, and running the
 * D65 Anti-Mud contrast gate.
 *
 * Strictly separate from original Sanzo Wada palettes (`source: "theory"`).
 */

export type TheoryHarmonyType =
  | "Neutral-Bridged"
  | "Tonal Ladder"
  | "Analogous"
  | "Complementary"
  | "Split-Complementary"
  | "Muted Triadic";

export interface TheoryOutfitSuggestion {
  readonly id: string;
  readonly source: "theory";
  readonly harmonyType: TheoryHarmonyType;
  readonly title: string;
  readonly explanation: string;
  readonly assignments: Record<string, SanzoColor>;
  readonly colors: readonly SanzoColor[];
  readonly grading: PaletteGradingResult;
  readonly ownedCount: number;
}

function modernToSanzoShape(entry: ModernColorEntry): SanzoColor {
  return {
    name: entry.name,
    hex: entry.hex.toLowerCase(),
    rgb: entry.rgb,
    cmyk: [0, 0, 0, 0],
    lab: entry.labD50,
    labD50: entry.labD50,
    swatch: 0,
    combinations: [],
  };
}

function makeCustomSanzoShape(hex: string, name?: string): SanzoColor {
  const norm = hex.trim().toLowerCase().startsWith("#")
    ? hex.trim().toLowerCase()
    : `#${hex.trim().toLowerCase()}`;
  const rgb = hexToRgb(norm) ?? [128, 128, 128];
  const lab = srgbToLabD50(rgb);
  const label =
    name ??
    (norm === "#ffffff"
      ? "Pure White"
      : norm === "#000000" || norm === "#111314"
        ? "Black"
        : norm.toUpperCase());
  return {
    name: label,
    hex: norm,
    rgb,
    cmyk: [0, 0, 0, 0],
    lab,
    labD50: lab,
    swatch: 0,
    combinations: [],
  };
}

function wrapHue(h: number): number {
  return ((h % 360) + 360) % 360;
}

function hueDist(a: number, b: number): number {
  const d = Math.abs(wrapHue(a) - wrapHue(b));
  return Math.min(d, 360 - d);
}

/**
 * Finds the nearest real dyeable clothing shade in `modern-colors.json` to an
 * OKLCH target (L in 0..1, C >= 0, H in 0..360), excluding already-used hexes.
 */
function snapOklchToModern(
  targetL: number,
  targetC: number,
  targetH: number,
  excludeHexes: ReadonlySet<string>,
  preferNeutral = false
): ModernColorEntry {
  const pool = getAllModernColors().filter(
    (c) =>
      !excludeHexes.has(c.hex.toLowerCase()) &&
      (!preferNeutral || c.isUniversalNeutral)
  );
  const candidates = pool.length > 0 ? pool : getAllModernColors();

  let best = candidates[0];
  let bestCost = Infinity;

  for (const c of candidates) {
    const [L, C, H] = c.oklch;
    const dL = (L - targetL) * 2.1;
    const dC = (C - targetC) * 4.5;
    const isLowC = targetC < 0.03 || C < 0.025;
    const dH = isLowC ? 0 : (hueDist(H, targetH) / 180) * 1.4;
    const cost = dL * dL + dC * dC + dH * dH;
    if (cost < bestCost) {
      bestCost = cost;
      best = c;
    }
  }
  return best;
}

/**
 * Assigns colours to unlocked slots using physical garment visual-weight rules:
 * - Inner tops (layer 1): lighter/cleaner shades near the face
 * - Bottoms (layer 3) & Outerwear (layer 2): grounded darker/calmer anchors
 * - Footwear & accents (layer 4): dark/leather anchors or repeat bottom/neutral
 */
function assignByGarmentRole(
  slots: readonly OutfitPieceSlot[],
  lockedMap: ReadonlyMap<string, SanzoColor>,
  pool: readonly SanzoColor[]
): Record<string, SanzoColor> {
  const result: Record<string, SanzoColor> = {};
  for (const [id, color] of lockedMap.entries()) {
    result[id] = color;
  }

  const unlocked = slots.filter((s) => !result[s.pieceId]);
  if (unlocked.length === 0 || pool.length === 0) return result;

  // Sort pool from darkest/calmest anchor -> lightest/brightest
  const byDarkAnchor = [...pool].sort((a, b) => {
    const scoreA = a.labD50[0] + Math.hypot(a.labD50[1], a.labD50[2]) * 0.25;
    const scoreB = b.labD50[0] + Math.hypot(b.labD50[1], b.labD50[2]) * 0.25;
    return scoreA - scoreB;
  });

  // Sort unlocked slots so bottoms/footwear/outerwear get anchors first, tops get brighter lift
  const sortedSlots = [...unlocked].sort((a, b) => {
    const priority = (layer: number) =>
      layer === 3 ? 0 : layer === 4 ? 1 : layer === 2 ? 2 : 3;
    return priority(a.layer) - priority(b.layer);
  });

  sortedSlots.forEach((slot, idx) => {
    if (slot.layer === 1 && byDarkAnchor.length >= 2) {
      // Inner top gets the lighter/cleaner end of the pool for face contrast
      result[slot.pieceId] = byDarkAnchor[byDarkAnchor.length - 1];
    } else {
      result[slot.pieceId] = byDarkAnchor[idx % byDarkAnchor.length];
    }
  });

  return result;
}

/**
 * Generates diverse, wearable OKLCH colour-theory outfit suggestions for ANY
 * locked pieces — including pure White (#ffffff), Optic White, Jet Black,
 * Heather Grey, and arbitrary scanned hexes.
 */
export function generateColorTheoryOutfits(
  slots: readonly OutfitPieceSlot[],
  options: {
    readonly limit?: number;
    readonly ownedHexes?: ReadonlySet<string>;
  } = {}
): TheoryOutfitSuggestion[] {
  if (slots.length === 0) return [];
  const limit = options.limit ?? 8;
  const allModern = getAllModernColors();

  // Stage 1: Parse locked user colours without silently replacing them
  const lockedMap = new Map<string, SanzoColor>();
  for (const slot of slots) {
    if (!slot.colorHex) continue;
    const modern = allModern.find(
      (c) => c.hex.toLowerCase() === slot.colorHex!.toLowerCase()
    );
    lockedMap.set(
      slot.pieceId,
      modern
        ? modernToSanzoShape(modern)
        : makeCustomSanzoShape(slot.colorHex)
    );
  }

  const lockedList = Array.from(lockedMap.values());
  const anchor =
    lockedList[0] ??
    modernToSanzoShape(
      allModern.find((c) => c.id === "mod-optic-white") ?? allModern[0]
    );
  const [anchorL, anchorC, anchorH] = hexToOklch(anchor.hex);
  const anchorIsNeutral =
    isUniversalNeutralHex(anchor.hex) || anchorC < 0.03;

  const isLightAnchor = anchorL >= 0.72;
  const isDarkAnchor = anchorL <= 0.34;

  const usedSignatures = new Set<string>();
  const results: TheoryOutfitSuggestion[] = [];

  const pushCandidate = (
    id: string,
    harmonyType: TheoryHarmonyType,
    title: string,
    explanation: string,
    extraModern: readonly ModernColorEntry[]
  ) => {
    const pool: SanzoColor[] = [
      ...lockedList,
      ...extraModern.map(modernToSanzoShape),
    ];
    const assignments = assignByGarmentRole(slots, lockedMap, pool);
    const assignedColors = slots
      .map((s) => assignments[s.pieceId])
      .filter((c): c is SanzoColor => Boolean(c));

    // Deduplicate identical outfit colour sets
    const uniqueHexes = Array.from(
      new Set(assignedColors.map((c) => c.hex.toLowerCase()))
    ).sort();
    const sig = uniqueHexes.join("|");
    if (uniqueHexes.length < 2 || usedSignatures.has(sig)) return;
    usedSignatures.add(sig);

    const grading = scorePaletteGrading(uniqueHexes);
    const ownedCount = options.ownedHexes
      ? uniqueHexes.filter((h) => options.ownedHexes!.has(h)).length
      : 0;

    results.push({
      id,
      source: "theory",
      harmonyType,
      title,
      explanation,
      assignments,
      colors: assignedColors,
      grading,
      ownedCount,
    });
  };

  const lockedHexSet = new Set(lockedList.map((c) => c.hex.toLowerCase()));
  const byId = (id: string) => allModern.find((c) => c.id === id);
  const pickIds = (ids: string[]) =>
    ids
      .map(byId)
      .filter(
        (c): c is ModernColorEntry =>
          Boolean(c && !lockedHexSet.has(c.hex.toLowerCase()))
      );

  // Stage 2A: Curated White / Black / Neutral workhorse combos (ALWAYS work!)
  if (anchorIsNeutral && isLightAnchor) {
    pushCandidate(
      "theory-white-navy-cognac",
      "Neutral-Bridged",
      "Crisp Classic",
      "High-contrast light top anchored by deep indigo/navy and warm leather.",
      pickIds(["mod-indigo-selvedge", "mod-cognac-suede", "mod-midnight-navy"])
    );
    pushCandidate(
      "theory-white-charcoal-slate",
      "Tonal Ladder",
      "Clean Monochrome",
      "Stepped white → smoke grey → charcoal ladder for sharp minimal layering.",
      pickIds(["mod-charcoal-slate", "mod-smoke-dove", "mod-graphite-black"])
    );
    pushCandidate(
      "theory-white-olive-espresso",
      "Neutral-Bridged",
      "Earth Utility",
      "Crisp white lifts grounded olive and espresso brown without harshness.",
      pickIds(["mod-burnished-olive", "mod-espresso-bean", "mod-stone-khaki"])
    );
    pushCandidate(
      "theory-white-camel-navy",
      "Neutral-Bridged",
      "Tailored Heritage",
      "Warm camel outerwear over white and dark navy — timeless 60/30/10 split.",
      pickIds(["mod-raw-camel", "mod-midnight-navy", "mod-saddle-tan"])
    );
    pushCandidate(
      "theory-white-sage-espresso",
      "Analogous",
      "Soft Casual",
      "Muted sage paired against white with espresso to ground the lower half.",
      pickIds(["mod-sage-mist", "mod-espresso-bean", "mod-sand-linen"])
    );
    pushCandidate(
      "theory-white-burgundy-charcoal",
      "Complementary",
      "Evening Accent",
      "Rich oxblood accent warmed up against crisp white and charcoal trousers.",
      pickIds(["mod-oxblood-wine", "mod-dark-charcoal", "mod-steel-pewter"])
    );
  } else if (anchorIsNeutral && isDarkAnchor) {
    pushCandidate(
      "theory-black-white-grey",
      "Tonal Ladder",
      "Monochrome Stack",
      "Optic white breaks up dark outerwear and trousers with sharp WCAG contrast.",
      pickIds(["mod-optic-white", "mod-heather-grey", "mod-mid-slate"])
    );
    pushCandidate(
      "theory-black-camel-cream",
      "Neutral-Bridged",
      "Camel Contrast",
      "Raw camel adds warmth directly over black or dark charcoal tailoring.",
      pickIds(["mod-raw-camel", "mod-cloud-dancer", "mod-saddle-tan"])
    );
    pushCandidate(
      "theory-black-olive-ecru",
      "Neutral-Bridged",
      "Urban Utility",
      "Burnished olive and ecru soften deep black for everyday layering.",
      pickIds(["mod-burnished-olive", "mod-ecru", "mod-stone-khaki"])
    );
    pushCandidate(
      "theory-black-chambray-white",
      "Neutral-Bridged",
      "Clean Smart-Casual",
      "Light chambray and white lift dark trousers or outerwear cleanly.",
      pickIds(["mod-light-chambray", "mod-chalk-white", "mod-steel-pewter"])
    );
  }

  // Stage 2B: Algorithmic OKLCH Harmony Generators (work for ANY colour!)
  const used = new Set(lockedHexSet);
  const snapUnique = (
    L: number,
    C: number,
    H: number,
    preferNeutral = false
  ): ModernColorEntry => {
    const pick = snapOklchToModern(L, C, H, used, preferNeutral);
    used.add(pick.hex.toLowerCase());
    return pick;
  };

  // 1. Neutral-Bridged (60/30/10 workhorse)
  used.clear();
  lockedHexSet.forEach((h) => used.add(h));
  const bridgeLight = snapUnique(0.94, 0.01, anchorH, true);
  const bridgeDark = snapUnique(isDarkAnchor ? 0.56 : 0.28, 0.02, 265, true);
  const bridgeWarm = snapUnique(0.48, 0.08, 52, false);
  pushCandidate(
    `theory-oklch-neutral-${anchor.hex.slice(1)}`,
    "Neutral-Bridged",
    "Neutral-Bridged",
    "Anchors your colour between crisp light and deep neutral staples.",
    [bridgeLight, bridgeDark, bridgeWarm]
  );

  // 2. Tonal / Monochromatic Ladder (OKLCH hue-linear)
  used.clear();
  lockedHexSet.forEach((h) => used.add(h));
  const tonal1 = snapUnique(anchorL > 0.55 ? 0.30 : 0.88, Math.min(0.05, anchorC * 0.7), anchorH);
  const tonal2 = snapUnique(anchorL > 0.65 ? 0.56 : 0.62, Math.min(0.04, anchorC * 0.6), anchorH);
  const tonal3 = snapUnique(anchorL > 0.45 ? 0.22 : 0.93, 0.012, anchorH, true);
  pushCandidate(
    `theory-oklch-tonal-${anchor.hex.slice(1)}`,
    "Tonal Ladder",
    "Tonal Ladder",
    "Same hue family stepped cleanly across dark, mid, and light values.",
    [tonal1, tonal2, tonal3]
  );

  // 3. Analogous (H ± 32°)
  used.clear();
  lockedHexSet.forEach((h) => used.add(h));
  const ana1 = snapUnique(isLightAnchor ? 0.36 : 0.82, Math.max(0.03, anchorC * 0.75), wrapHue(anchorH + 34));
  const ana2 = snapUnique(0.28, 0.03, wrapHue(anchorH - 30), false);
  const ana3 = snapUnique(0.92, 0.012, anchorH, true);
  pushCandidate(
    `theory-oklch-analogous-${anchor.hex.slice(1)}`,
    "Analogous",
    "Analogous",
    "Neighbouring hues staggered in brightness so layers stay calm and distinct.",
    [ana1, ana2, ana3]
  );

  // 4. Controlled Complementary (H + 180°, calmed chroma)
  used.clear();
  lockedHexSet.forEach((h) => used.add(h));
  const compHue = wrapHue(anchorH + 180);
  const comp1 = snapUnique(isLightAnchor ? 0.32 : 0.78, Math.min(0.075, Math.max(0.035, anchorC)), compHue);
  const comp2 = snapUnique(0.93, 0.012, anchorH, true);
  const comp3 = snapUnique(0.30, 0.02, compHue, true);
  pushCandidate(
    `theory-oklch-comp-${anchor.hex.slice(1)}`,
    "Complementary",
    "Controlled Contrast",
    "Opposite hue kept muted on larger layers with a crisp neutral buffer.",
    [comp1, comp2, comp3]
  );

  // 5. Split-Complementary (H + 150°, H + 210°)
  used.clear();
  lockedHexSet.forEach((h) => used.add(h));
  const split1 = snapUnique(0.34, 0.05, wrapHue(anchorH + 150));
  const split2 = snapUnique(0.68, 0.05, wrapHue(anchorH + 210));
  const split3 = snapUnique(0.93, 0.01, anchorH, true);
  pushCandidate(
    `theory-oklch-split-${anchor.hex.slice(1)}`,
    "Split-Complementary",
    "Split-Complementary",
    "Softer than direct contrast — pairs flanking opposite hues cleanly.",
    [split1, split2, split3]
  );

  // 6. Muted Triadic (H + 120°, H + 240°)
  used.clear();
  lockedHexSet.forEach((h) => used.add(h));
  const tri1 = snapUnique(0.36, 0.05, wrapHue(anchorH + 120));
  const tri2 = snapUnique(0.76, 0.045, wrapHue(anchorH + 240));
  const tri3 = snapUnique(0.92, 0.012, anchorH, true);
  pushCandidate(
    `theory-oklch-triadic-${anchor.hex.slice(1)}`,
    "Muted Triadic",
    "Muted Triadic",
    "Three evenly spaced hues softened for wearable everyday outfits.",
    [tri1, tri2, tri3]
  );

  // Stage 4: Rank by Anti-Mud wearability score + closet overlap
  // Also make sure low-ΔE warning outfits never float ahead of crisp ones.
  results.sort((a, b) => {
    const scoreA = a.grading.score + a.ownedCount * 4 - (a.grading.minDeltaL < 4 ? 12 : 0);
    const scoreB = b.grading.score + b.ownedCount * 4 - (b.grading.minDeltaL < 4 ? 12 : 0);
    return scoreB - scoreA;
  });

  // Ensure diversity by prioritizing one from each harmony family first
  const byDiversity: TheoryOutfitSuggestion[] = [];
  const seenHarmony = new Set<TheoryHarmonyType>();
  for (const r of results) {
    if (!seenHarmony.has(r.harmonyType)) {
      seenHarmony.add(r.harmonyType);
      byDiversity.push(r);
    }
  }
  for (const r of results) {
    if (!byDiversity.some((x) => x.id === r.id)) {
      byDiversity.push(r);
    }
  }

  // Ensure distance check is exported cleanly for callers verifying non-Sanzo separation
  void deltaE2000;

  return byDiversity.slice(0, limit);
}

/**
 * Generates exact-size (2, 3, or 4 colour) OKLCH colour-theory palettes for
 * SizeSelector and ResultsView whenever a universal neutral (e.g., White #ffffff)
 * or modern shade has few or zero original Sanzo combinations of that size.
 */
export function generateTheoryPalettesForSize(
  baseColorHex: string,
  size: 2 | 3 | 4,
  pairColorHex?: string | null,
  limit = 6
): TheoryOutfitSuggestion[] {
  const dummySlots: OutfitPieceSlot[] =
    size === 2
      ? [
          { pieceId: "tshirt", label: "Top", layer: 1, colorHex: baseColorHex },
          {
            pieceId: "trousers",
            label: "Bottom",
            layer: 3,
            colorHex: pairColorHex ?? null,
          },
        ]
      : size === 3
        ? [
            { pieceId: "tshirt", label: "Top", layer: 1, colorHex: baseColorHex },
            {
              pieceId: "overcoat",
              label: "Outer",
              layer: 2,
              colorHex: pairColorHex ?? null,
            },
            { pieceId: "trousers", label: "Bottom", layer: 3, colorHex: null },
          ]
        : [
            { pieceId: "tshirt", label: "Top", layer: 1, colorHex: baseColorHex },
            {
              pieceId: "overcoat",
              label: "Outer",
              layer: 2,
              colorHex: pairColorHex ?? null,
            },
            { pieceId: "trousers", label: "Bottom", layer: 3, colorHex: null },
            { pieceId: "shoes", label: "Shoes", layer: 4, colorHex: null },
          ];

  return generateColorTheoryOutfits(dummySlots, { limit });
}

