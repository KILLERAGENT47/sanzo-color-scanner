import { describe, expect, it } from "vitest";
import {
  applyWhiteBalance,
  computeWhiteBalanceGains,
  sampleRepresentativeColor,
} from "@/lib/image-processing";
import { addWardrobeItem, removeWardrobeItem } from "@/lib/storage";
import type { WardrobeItem } from "@/lib/types";

function makeSolidImage(
  w: number,
  h: number,
  r: number,
  g: number,
  b: number
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return data;
}

describe("Phase 2 white balance and sample quality detection", () => {
  it("neutralizes warm yellow indoor colour casts via white-balance gains", () => {
    // White tag photographed under warm bulb looks yellowish (R high, B low)
    const gains = computeWhiteBalanceGains([240, 220, 170]);
    const correctedWhite = applyWhiteBalance([240, 220, 170], gains);
    expect(Math.abs(correctedWhite[0] - correctedWhite[2])).toBeLessThanOrEqual(4);
    expect(Math.abs(correctedWhite[0] - correctedWhite[1])).toBeLessThanOrEqual(4);
  });

  it("ignores near-black white-balance reference taps safely", () => {
    expect(computeWhiteBalanceGains([5, 4, 3])).toEqual([1, 1, 1]);
  });

  it("applies white balance inside sampleRepresentativeColor", () => {
    const data = makeSolidImage(10, 10, 200, 180, 140);
    const gains = computeWhiteBalanceGains([240, 220, 170]);
    const result = sampleRepresentativeColor(
      { data, width: 10, height: 10 },
      { x: 0, y: 0, width: 1, height: 1 },
      gains
    );
    expect(result.whiteBalanced).toBe(true);
    expect(result.rgb[2]).toBeGreaterThan(140);
    expect(result.rgb[0]).toBeLessThan(200);
  });

  it("flags striped/mixed patterned fabric with a mixed warning", () => {
    const w = 20;
    const h = 20;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const stripe = x % 2 === 0;
        data[idx] = stripe ? 20 : 230;
        data[idx + 1] = stripe ? 30 : 210;
        data[idx + 2] = stripe ? 40 : 40;
        data[idx + 3] = 255;
      }
    }
    const result = sampleRepresentativeColor(
      { data, width: w, height: h },
      { x: 0, y: 0, width: 1, height: 1 }
    );
    expect(result.quality?.warning).toBe("mixed");
  });

  it("flags deep shadows and bright glare, and stays silent on clean mid-tone fabric", () => {
    const dark = sampleRepresentativeColor(
      { data: makeSolidImage(10, 10, 12, 12, 14), width: 10, height: 10 },
      { x: 0, y: 0, width: 1, height: 1 }
    );
    expect(dark.quality?.warning).toBe("shadow");

    const bright = sampleRepresentativeColor(
      { data: makeSolidImage(10, 10, 250, 250, 250), width: 10, height: 10 },
      { x: 0, y: 0, width: 1, height: 1 }
    );
    expect(bright.quality?.warning).toBe("overexposed");

    const clean = sampleRepresentativeColor(
      { data: makeSolidImage(10, 10, 95, 130, 145), width: 10, height: 10 },
      { x: 0, y: 0, width: 1, height: 1 }
    );
    expect(clean.quality?.warning).toBeUndefined();
  });
});

describe("Phase 2 text-only wardrobe storage", () => {
  it("adds valid clothing items, rejects invalid hex/empty labels, and removes cleanly", () => {
    let list: WardrobeItem[] = [];
    // Invalid label or colour hex ignored
    expect(addWardrobeItem(list, { label: "   ", colorHex: "#f9c1ce" })).toEqual([]);
    expect(addWardrobeItem(list, { label: "Shirt", colorHex: "#123456" })).toEqual([]);

    list = addWardrobeItem(
      list,
      { label: "Linen shirt", colorHex: "#f9c1ce", tag: "Top" },
      1000
    );
    expect(list).toHaveLength(1);
    expect(list[0].label).toBe("Linen shirt");
    expect(list[0].colorName).toBe("Hermosa Pink");
    expect(list[0].tag).toBe("Top");

    const next = removeWardrobeItem(list, list[0].id);
    expect(next).toEqual([]);
  });
});
