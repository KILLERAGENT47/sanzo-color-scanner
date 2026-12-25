import { describe, expect, it } from "vitest";
import { findNearestColorWithPaletteSize } from "@/lib/color-matcher";
import {
  browsePalettes,
  filterPalettesByColorAndSize,
  filterPalettesByColorsAndSize,
  getPaletteById,
} from "@/lib/palette-index";
import {
  addRecentScan,
  toggleFavoriteId,
} from "@/lib/storage";
import type { RecentScanEntry } from "@/lib/types";

describe("Phase 1 multi-colour pairing and browse index", () => {
  it("filters strictly to original palettes containing BOTH selected colours", () => {
    const p176 = getPaletteById(176);
    expect(p176).toBeDefined();
    expect(p176!.colors.length).toBeGreaterThanOrEqual(2);

    const [first, second] = p176!.colors;
    const matches = filterPalettesByColorsAndSize([first.hex, second.hex]);
    expect(matches.some((p) => p.id === 176)).toBe(true);

    for (const palette of matches) {
      expect(palette.colors.some((c) => c.hex === first.hex)).toBe(true);
      expect(palette.colors.some((c) => c.hex === second.hex)).toBe(true);
    }

    const exactSizeMatches = filterPalettesByColorsAndSize(
      [first.hex, second.hex],
      p176!.size
    );
    expect(exactSizeMatches.every((p) => p.size === p176!.size)).toBe(true);
    expect(exactSizeMatches.some((p) => p.id === 176)).toBe(true);
  });

  it("browses all 348 palettes with size, swatch family, number, and favourite filters", () => {
    expect(browsePalettes({})).toHaveLength(348);
    expect(browsePalettes({ size: 2 })).toHaveLength(120);
    expect(browsePalettes({ size: 3 })).toHaveLength(120);
    expect(browsePalettes({ size: 4 })).toHaveLength(108);

    const byNumber = browsePalettes({ query: "No. 176" });
    expect(byNumber.some((p) => p.id === 176)).toBe(true);

    const byColor = browsePalettes({ query: "Hermosa Pink" });
    expect(byColor).toHaveLength(3);

    const bySwatch = browsePalettes({ swatch: 5 });
    expect(bySwatch.length).toBeGreaterThan(0);
    for (const p of bySwatch) {
      expect(p.colors.some((c) => c.swatch === 5)).toBe(true);
    }

    const favs = browsePalettes({
      favoritesOnly: true,
      favoriteIds: new Set([1, 176]),
    });
    expect(favs.map((p) => p.id)).toEqual([1, 176]);
  });

  it("finds a nearby CIEDE2000 colour fallback when base colour has 0 matches for a size", () => {
    // Hermosa Pink (#f9c1ce) has 0 two-colour combinations in the original book
    expect(filterPalettesByColorAndSize("#f9c1ce", 2)).toHaveLength(0);

    const fallback = findNearestColorWithPaletteSize("#f9c1ce", 2);
    expect(fallback).not.toBeNull();
    expect(fallback!.color.hex).not.toBe("#f9c1ce");
    expect(fallback!.deltaE).toBeGreaterThan(0);
    expect(filterPalettesByColorAndSize(fallback!.color.hex, 2).length).toBeGreaterThan(0);
  });

  it("manages favourites and deduplicates recent scans safely without invalid IDs", () => {
    let favs = toggleFavoriteId([], 176);
    expect(favs).toEqual([176]);
    // Ignore non-existent palette ID
    expect(toggleFavoriteId(favs, 9999)).toEqual([176]);
    favs = toggleFavoriteId(favs, 176);
    expect(favs).toEqual([]);

    let recents: RecentScanEntry[] = [];
    recents = addRecentScan(
      recents,
      { hex: "#f9c1ce", name: "Hermosa Pink", mode: "wardrobe", tag: "Top" },
      100
    );
    recents = addRecentScan(
      recents,
      { hex: "#f9c1ce", name: "Hermosa Pink", mode: "wardrobe", tag: "Jacket" },
      200
    );
    expect(recents).toHaveLength(1);
    expect(recents[0].tag).toBe("Jacket");
    expect(recents[0].timestamp).toBe(200);

    // Same colour in Home mode stays separate so context is preserved
    recents = addRecentScan(
      recents,
      { hex: "#f9c1ce", name: "Hermosa Pink", mode: "home", tag: "Wall" },
      300
    );
    expect(recents).toHaveLength(2);
    expect(recents[0].mode).toBe("home");
  });
});
