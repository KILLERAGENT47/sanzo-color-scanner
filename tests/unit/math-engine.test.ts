import { describe, expect, it } from "vitest";
import {
  circularHueDistance,
  computePairwiseFeatures,
  HARMONY_PROFILES,
  scoreHarmonyFeatures,
} from "@/lib/color-features";
import { retrievePalettesForScannedLab } from "@/lib/color-matcher";
import {
  labToLch,
  linearToSrgbChannel,
  relativeLuminanceLinear,
  rgbToHsl,
  rgbToHsv,
  srgbChannelToLinear,
  srgbToLabD50,
  srgbToXyzD65,
  xyzToLab,
} from "@/lib/color-space";
import {
  estimateScanConfidence,
  evaluateMultiFrameStability,
} from "@/lib/confidence";
import { deltaE2000, deltaE2000Tagged } from "@/lib/delta-e";
import { computeUserPreferenceScore } from "@/lib/feedback";
import { sampleRepresentativeColor } from "@/lib/image-processing";
import { assignGarmentsToPalette } from "@/lib/outfit-assignment";
import {
  createDefaultOutfitPieces,
  generateOutfitForPalette,
} from "@/lib/outfit-generator";
import {
  getAllPaletteRecords,
  getPaletteRecordById,
} from "@/lib/palette-index";
import { generateRankedRecommendations } from "@/lib/recommendation-engine";
import { DEFAULT_RECOMMENDATION_CONFIG } from "@/lib/recommendation-config";

describe("Spec v1.0 — Colour conversions & linearization", () => {
  it("linearizes sRGB accurately across toe and power segments", () => {
    expect(srgbChannelToLinear(0)).toBe(0);
    expect(srgbChannelToLinear(1)).toBeCloseTo(1, 6);
    expect(srgbChannelToLinear(0.04045)).toBeCloseTo(0.04045 / 12.92, 6);
    expect(srgbChannelToLinear(0.5)).toBeCloseTo(0.214041, 5);
    expect(linearToSrgbChannel(srgbChannelToLinear(0.37))).toBeCloseTo(0.37, 5);
  });

  it("computes linear relative luminance for black, white, and mid-grey", () => {
    expect(relativeLuminanceLinear([0, 0, 0])).toBe(0);
    expect(relativeLuminanceLinear([255, 255, 255])).toBeCloseTo(1, 5);
    // Mid-grey sRGB 128 is ~0.2159 in linear light (NOT 0.5)
    expect(relativeLuminanceLinear([128, 128, 128])).toBeCloseTo(0.2159, 3);
  });

  it("converts sRGB white to XYZ D65 and CIELAB [100, 0, 0]", () => {
    const xyz = srgbToXyzD65([255, 255, 255]);
    const lab = xyzToLab(xyz, "D65");
    expect(lab[0]).toBeCloseTo(100, 2);
    expect(lab[1]).toBeCloseTo(0, 1);
    expect(lab[2]).toBeCloseTo(0, 1);
  });

  it("converts RGB to HSL/HSV including neutrals", () => {
    expect(rgbToHsl([0, 0, 0])).toEqual([0, 0, 0]);
    expect(rgbToHsl([255, 255, 255])).toEqual([0, 0, 100]);
    expect(rgbToHsv([128, 128, 128])[1]).toBe(0);
    expect(rgbToHsl([255, 0, 0])[0]).toBeCloseTo(0, 1);
    expect(rgbToHsv([0, 0, 255])[0]).toBeCloseTo(240, 1);
  });

  it("normalizes CIELAB LCh hue to [0, 360)", () => {
    const [L, C, h] = labToLch([50, -10, -10]);
    expect(L).toBe(50);
    expect(C).toBeCloseTo(Math.hypot(10, 10), 5);
    expect(h).toBeCloseTo(225, 4);
  });
});

describe("Spec v1.0 — CIEDE2000 reference pairs & guards", () => {
  it("matches published Sharma/Wu/Dalal (2005) CIEDE2000 test pairs", () => {
    // Pair 1 from Sharma et al. Table 1
    expect(
      deltaE2000([50.0, 2.6772, -79.7751], [50.0, 0.0, -82.7485])
    ).toBeCloseTo(2.0425, 3);
    // Pair 2
    expect(
      deltaE2000([50.0, 3.1571, -77.2803], [50.0, 0.0, -82.7485])
    ).toBeCloseTo(2.8615, 3);
    // Pair 17 from Sharma et al. Table 1
    expect(
      deltaE2000([50.0, 2.5, 0.0], [56.0, -27.0, -3.0])
    ).toBeCloseTo(31.9030, 3);
    // Pair 25 (near-neutral low-chroma test)
    expect(
      deltaE2000([50.0, 0.0, 0.0], [50.0, -1.0, 2.0])
    ).toBeCloseTo(2.3669, 3);
  });

  it("returns 0 for identical Lab values and rejects invalid/mismatched inputs", () => {
    expect(deltaE2000([55, 12, -18], [55, 12, -18])).toBe(0);
    expect(() => deltaE2000([NaN, 0, 0], [50, 0, 0])).toThrow();
    expect(() =>
      deltaE2000Tagged(
        { illuminant: "D50", lab: [50, 0, 0] },
        { illuminant: "D65", lab: [50, 0, 0] }
      )
    ).toThrow(/mismatched illuminants/i);
  });
});

describe("Spec v1.0 — Circular hue distance & harmony features", () => {
  it("wraps circular hue distance across 0/360°", () => {
    expect(circularHueDistance(359, 1)).toBeCloseTo(2, 5);
    expect(circularHueDistance(0, 180)).toBeCloseTo(180, 5);
    expect(circularHueDistance(20, 200)).toBeCloseTo(180, 5);
  });

  it("omits hue angle for near-neutral colours", () => {
    const f = computePairwiseFeatures([50, 1, -1], [80, 30, 20]);
    expect(f.isNeutralPair).toBe(true);
    expect(f.hueDistance).toBeNull();
  });

  it("scores harmony features in [0, 1]", () => {
    const h = scoreHarmonyFeatures(
      [
        srgbToLabD50([27, 38, 59]),
        srgbToLabD50([240, 238, 233]),
        srgbToLabD50([168, 93, 67]),
      ],
      HARMONY_PROFILES.balanced
    );
    expect(h.harmonyScore).toBeGreaterThanOrEqual(0);
    expect(h.harmonyScore).toBeLessThanOrEqual(1);
    expect(h.detectedPattern).toBeTruthy();
  });
});

describe("Spec v1.0 — Provenance, retrieval, assignment & 3/4/5-piece outfits", () => {
  it("preserves immutable Wada provenance on all 348 records", () => {
    const records = getAllPaletteRecords();
    expect(records).toHaveLength(348);
    expect(records.every((r) => r.source === "wada" && r.provenance.isOriginal)).toBe(true);
  });

  it("performs two-stage retrieval preferring exact confirmed matches", () => {
    const p176 = getPaletteRecordById(176)!;
    const base = p176.colors[0];
    const results = retrievePalettesForScannedLab(base.labD50, {
      topK: 5,
      exactConfirmedHex: base.hex,
    });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].isExactMatch).toBe(true);
    expect(results[0].baseMatch).toBeCloseTo(1, 2);
  });

  it("assigns multiple garments cleanly and leaves excess garments unmatched with penalty", () => {
    const p = getPaletteRecordById(1)!; // 2-colour palette
    const garments = [
      { id: "g1", hex: p.colors[0].hex, labD50: p.colors[0].labD50 },
      { id: "g2", hex: p.colors[1].hex, labD50: p.colors[1].labD50 },
      { id: "g3", hex: "#111111", labD50: srgbToLabD50([17, 17, 17]) },
    ];
    const res = assignGarmentsToPalette(garments, p.colors, {
      unmatchedPenalty: 28,
      maxAcceptableDeltaE: 20,
    });
    expect(res.unmatchedGarmentIds).toHaveLength(1);
    expect(res.unmatchedGarmentIds[0]).toBe("g3");
    expect(res.assignments.filter((a) => !a.unmatched)).toHaveLength(2);
  });

  it("supports 3-, 4-, and 5-piece outfits keeping garment count separate from unique colours", () => {
    const p4 = getPaletteRecordById(20)!; // check any 4-col or fallback to first 4-col
    const fourCol =
      getAllPaletteRecords().find((r) => r.originalSize === 4) ?? p4;

    const pieces3 = createDefaultOutfitPieces(3);
    const pieces4 = createDefaultOutfitPieces(4);
    const pieces5 = createDefaultOutfitPieces(5);
    expect(pieces3).toHaveLength(3);
    expect(pieces4).toHaveLength(4);
    expect(pieces5).toHaveLength(5);

    const repeated = generateOutfitForPalette(pieces5, fourCol, {
      strategy: "repeat_neutral",
    });
    expect(repeated.pieceCount).toBe(5);
    expect(repeated.uniqueColorCount).toBeLessThanOrEqual(4);
    expect(repeated.hasRepeatedColors).toBe(true);
    expect(repeated.isGeneratedExtension).toBe(false);
    expect(repeated.paletteRecord.source).toBe("wada");

    const extended = generateOutfitForPalette(pieces5, fourCol, {
      strategy: "extend_generated",
    });
    expect(extended.pieceCount).toBe(5);
    expect(extended.uniqueColorCount).toBe(5);
    expect(extended.isGeneratedExtension).toBe(true);
    expect(extended.paletteRecord.source).toBe("generated");
  });

  it("ranks hybrid recommendations deterministically and lowers disliked palettes", () => {
    const p = getAllPaletteRecords().find((r) => r.originalSize === 3)!;
    const pieces = createDefaultOutfitPieces(5);
    pieces[0] = { ...pieces[0], colorHex: p.colors[0].hex, locked: true };

    const baseline = generateRankedRecommendations({ pieces, limit: 5 });
    expect(baseline.length).toBeGreaterThan(0);
    expect(baseline[0].explanation.positives.length).toBeGreaterThan(0);

    const topId = baseline[0].candidate.paletteRecord.id;
    const feedback = [
      {
        id: "f1",
        action: "dislike" as const,
        paletteId: topId,
        configVersion: DEFAULT_RECOMMENDATION_CONFIG.version,
        timestamp: Date.now(),
      },
    ];
    const pref = computeUserPreferenceScore(
      topId,
      baseline[0].candidate.paletteRecord.sourcePaletteId,
      baseline[0].candidate.paletteRecord.colors.map((c) => c.hex),
      feedback
    );
    expect(pref.explicitDislike).toBe(true);
    expect(pref.score).toBeLessThan(0.5);
  });
});

describe("Spec v1.0 — Camera extraction linear luma & qualitative confidence", () => {
  it("flags shadow and overexposed regions using linear-RGB luminance", () => {
    const darkData = new Uint8ClampedArray(10 * 10 * 4);
    for (let i = 0; i < darkData.length; i += 4) {
      darkData[i] = 12;
      darkData[i + 1] = 12;
      darkData[i + 2] = 12;
      darkData[i + 3] = 255;
    }
    const darkSample = sampleRepresentativeColor(
      { data: darkData, width: 10, height: 10 },
      { x: 0, y: 0, width: 1, height: 1 }
    );
    expect(darkSample.quality?.warning).toBe("shadow");

    const conf = estimateScanConfidence({
      sampleSpreadDeltaE: 1,
      nearestGapDeltaE: 4,
      quality: darkSample.quality,
    });
    expect(conf.label).toBe("Poor lighting");
  });

  it("evaluates multi-frame stability in Lab D50", () => {
    const stable = evaluateMultiFrameStability([
      [50, 10, 5],
      [50.4, 9.8, 5.2],
      [49.8, 10.1, 4.9],
    ]);
    expect(stable.isStable).toBe(true);

    const drifting = evaluateMultiFrameStability([
      [50, 10, 5],
      [62, 14, -2],
      [42, 4, 14],
    ]);
    expect(drifting.isStable).toBe(false);
    expect(drifting.warning).toBeTruthy();
  });
});
