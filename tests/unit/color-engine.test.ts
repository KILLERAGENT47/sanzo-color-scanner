import { describe, expect, it } from "vitest";
import { findClosestColors } from "@/lib/color-matcher";
import { hexToRgb, rgbToHex, srgbToLabD50 } from "@/lib/color-space";
import { deltaE2000 } from "@/lib/delta-e";
import { sampleRepresentativeColor } from "@/lib/image-processing";
import {
  filterPalettesByColorAndSize,
  getAllColors,
  getAllPalettes,
  getColorByHex,
  getPaletteById,
  searchColors,
} from "@/lib/palette-index";
import type { PaletteSize } from "@/lib/types";

describe("Sanzo palette dataset and index", () => {
  it("contains exactly 159 unique colours", () => {
    const colors = getAllColors();
    expect(colors).toHaveLength(159);
    expect(new Set(colors.map((c) => c.name)).size).toBe(159);
    expect(new Set(colors.map((c) => c.hex)).size).toBe(159);
  });

  it("reconstructs exactly 348 unique combination IDs", () => {
    const palettes = getAllPalettes();
    expect(palettes).toHaveLength(348);
    expect(new Set(palettes.map((p) => p.id)).size).toBe(348);
    expect(palettes[0].id).toBe(1);
    expect(palettes[palettes.length - 1].id).toBe(348);
  });

  it("every palette contains exactly 2, 3, or 4 colours", () => {
    const counts = { 2: 0, 3: 0, 4: 0 };
    for (const palette of getAllPalettes()) {
      expect([2, 3, 4]).toContain(palette.size);
      expect(palette.colors).toHaveLength(palette.size);
      counts[palette.size] += 1;
    }
    expect(counts).toEqual({ 2: 120, 3: 120, 4: 108 });
  });

  it("filters strictly by exact palette size and always includes confirmed base colour", () => {
    const sizes: PaletteSize[] = [2, 3, 4];
    for (const color of getAllColors()) {
      for (const size of sizes) {
        const results = filterPalettesByColorAndSize(color.hex, size);
        for (const palette of results) {
          expect(palette.size).toBe(size);
          expect(palette.colors).toHaveLength(size);
          expect(palette.colors.some((c) => c.hex === color.hex)).toBe(true);
        }
      }
    }
  });

  it("preserves original combination lookup and search by name or hex", () => {
    const p1 = getPaletteById(1);
    expect(p1).toBeDefined();
    expect(p1?.colors.length).toBeGreaterThanOrEqual(2);

    const pinkMatches = searchColors("Hermosa");
    expect(pinkMatches.some((c) => c.name === "Hermosa Pink")).toBe(true);

    const hexMatches = searchColors("#f9c1ce");
    expect(hexMatches).toHaveLength(1);
    expect(hexMatches[0].name).toBe("Hermosa Pink");

    const noHashMatches = searchColors("f9c1ce");
    expect(noHashMatches).toHaveLength(1);
    expect(noHashMatches[0].name).toBe("Hermosa Pink");
  });
});

describe("CIELAB D50 conversion and CIEDE2000 matching", () => {
  it("converts sRGB white and black to expected D50 Lab values", () => {
    const white = srgbToLabD50([255, 255, 255]);
    expect(white[0]).toBeCloseTo(100, 0);
    expect(Math.abs(white[1])).toBeLessThan(0.5);
    expect(Math.abs(white[2])).toBeLessThan(0.5);

    const black = srgbToLabD50([0, 0, 0]);
    expect(black[0]).toBeCloseTo(0, 0);
  });

  it("computes zero Delta E 2000 for identical Lab coordinates", () => {
    const sample = srgbToLabD50([120, 80, 200]);
    expect(deltaE2000(sample, sample)).toBeCloseTo(0, 6);
  });

  it("returns 3 valid dictionary colour matches sorted by ascending Delta E", () => {
    const target = getColorByHex("#f9c1ce");
    expect(target).toBeDefined();

    const exactMatches = findClosestColors(target!.rgb, 3);
    expect(exactMatches).toHaveLength(3);
    expect(exactMatches[0].color.name).toBe("Hermosa Pink");
    expect(exactMatches[0].deltaE).toBe(0);
    expect(exactMatches[0].deltaE).toBeLessThanOrEqual(exactMatches[1].deltaE);
    expect(exactMatches[1].deltaE).toBeLessThanOrEqual(exactMatches[2].deltaE);

    // Every returned match must exist in the original dictionary
    for (const m of exactMatches) {
      expect(getColorByHex(m.color.hex)).toBeDefined();
    }
  });

  it("handles hex/rgb round-trip cleanly", () => {
    expect(hexToRgb("#0f1a2b")).toEqual([15, 26, 43]);
    expect(hexToRgb("fff")).toEqual([255, 255, 255]);
    expect(hexToRgb("not-a-color")).toBeNull();
    expect(rgbToHex([15, 26, 43])).toBe("#0f1a2b");
  });
});

describe("Image region pixel sampling", () => {
  it("extracts only the selected garment region and ignores surrounding background", () => {
    const width = 20;
    const height = 20;
    const data = new Uint8ClampedArray(width * height * 4);

    // Fill entire image with bright green background
    for (let i = 0; i < width * height; i++) {
      data[i * 4] = 0;
      data[i * 4 + 1] = 255;
      data[i * 4 + 2] = 0;
      data[i * 4 + 3] = 255;
    }

    // Paint a navy shirt patch in the center (x: 6..13, y: 6..13) with slight texture
    for (let y = 6; y <= 13; y++) {
      for (let x = 6; x <= 13; x++) {
        const idx = (y * width + x) * 4;
        data[idx] = 30 + ((x + y) % 3);
        data[idx + 1] = 45 + (x % 2);
        data[idx + 2] = 95 + (y % 3);
        data[idx + 3] = 255;
      }
    }

    // Add a single white specular highlight pixel inside the selection
    const highlightIdx = (10 * width + 10) * 4;
    data[highlightIdx] = 255;
    data[highlightIdx + 1] = 255;
    data[highlightIdx + 2] = 255;

    const result = sampleRepresentativeColor(
      { data, width, height },
      { x: 0.35, y: 0.35, width: 0.3, height: 0.3 }
    );

    expect(result.rgb[0]).toBeGreaterThanOrEqual(28);
    expect(result.rgb[0]).toBeLessThanOrEqual(35);
    expect(result.rgb[1]).toBeGreaterThanOrEqual(43);
    expect(result.rgb[1]).toBeLessThanOrEqual(49);
    expect(result.rgb[2]).toBeGreaterThanOrEqual(93);
    expect(result.rgb[2]).toBeLessThanOrEqual(100);
    expect(result.sampleCount).toBeGreaterThan(0);
  });

  it("throws when selected region contains only transparent pixels", () => {
    const data = new Uint8ClampedArray(10 * 10 * 4); // all alpha = 0
    expect(() =>
      sampleRepresentativeColor({ data, width: 10, height: 10 }, { x: 0, y: 0, width: 1, height: 1 })
    ).toThrow(/opaque pixels/i);
  });
});
