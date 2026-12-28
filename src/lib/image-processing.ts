import {
  relativeLuminanceLinear,
  rgbToHex,
  srgbChannelToLinear,
  srgbToLabD50,
} from "./color-space";
import type {
  RGB,
  SampledColorResult,
  SampleQuality,
  SelectionRect,
  WhiteBalanceGains,
} from "./types";

export interface ImageRegionInput {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function clampGain(g: number): number {
  if (!Number.isFinite(g) || g <= 0) return 1;
  return Math.max(0.55, Math.min(1.85, g));
}

function srgbToLinear(channel: number): number {
  return srgbChannelToLinear(clampByte(channel) / 255);
}

function linearToSrgbByte(linear: number): number {
  const c = Math.max(0, Math.min(1, linear));
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return clampByte(s * 255);
}

/**
 * Computes conservative per-channel white-balance gains in linear sRGB from a
 * neutral/white reference patch (von Kries-style scaling per IEC 61966-2-1).
 * Operating in linear light avoids hue/saturation shifts under warm tungsten bulbs.
 */
export function computeWhiteBalanceGains(refRgb: RGB): WhiteBalanceGains {
  const [r, g, b] = refRgb;
  if ((r + g + b) / 3 < 20) return [1, 1, 1];
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const mean = (lr + lg + lb) / 3;
  if (mean <= 0.001) return [1, 1, 1];
  return [
    clampGain(mean / Math.max(0.001, lr)),
    clampGain(mean / Math.max(0.001, lg)),
    clampGain(mean / Math.max(0.001, lb)),
  ];
}

export function applyWhiteBalance(
  rgb: RGB,
  gains?: WhiteBalanceGains | null
): RGB {
  if (!gains) return rgb;
  return [
    linearToSrgbByte(srgbToLinear(rgb[0]) * gains[0]),
    linearToSrgbByte(srgbToLinear(rgb[1]) * gains[1]),
    linearToSrgbByte(srgbToLinear(rgb[2]) * gains[2]),
  ];
}

export function clampSelectionRect(rect: SelectionRect): SelectionRect {
  const x = Math.max(0, Math.min(0.98, rect.x));
  const y = Math.max(0, Math.min(0.98, rect.y));
  const width = Math.max(0.02, Math.min(1 - x, rect.width));
  const height = Math.max(0.02, Math.min(1 - y, rect.height));
  return { x, y, width, height };
}

function assessQuality(
  rawPixels: Array<{ r: number; g: number; b: number; luma: number }>,
  dominantCount: number,
  medianLinearLuma: number
): SampleQuality {
  const n = rawPixels.length;
  const meanLuma = rawPixels.reduce((sum, p) => sum + p.luma, 0) / n;
  const variance =
    rawPixels.reduce((sum, p) => sum + (p.luma - meanLuma) ** 2, 0) / n;
  const stdDevLuma = Number((Math.sqrt(variance) * 255).toFixed(1));
  const dominantShare = Number((dominantCount / n).toFixed(2));

  if (stdDevLuma > 38 || (n >= 16 && dominantShare < 0.28)) {
    return {
      stdDevLuma,
      dominantShare,
      warning: "mixed",
      message: "Mixed colours or pattern detected — drag a tighter box onto one solid area.",
    };
  }
  // Linear-light thresholds: Y < 0.018 (~sRGB 36/255), Y > 0.90 (~sRGB 244/255)
  if (medianLinearLuma < 0.018) {
    return {
      stdDevLuma,
      dominantShare,
      warning: "shadow",
      message: "Deep shadow — move into brighter natural light for a truer reading.",
    };
  }
  if (medianLinearLuma > 0.90) {
    return {
      stdDevLuma,
      dominantShare,
      warning: "overexposed",
      message: "Very bright glare — tilt the fabric slightly to avoid direct reflection.",
    };
  }
  return { stdDevLuma, dominantShare };
}

/**
 * Extracts a robust representative RGB colour from a selected rectangular region.
 * 1. Reads only pixels inside the normalized SelectionRect.
 * 2. Skips transparent pixels (alpha < 128).
 * 3. Subsamples large regions evenly to keep mobile processing fast.
 * 4. Finds the dominant coarse RGB bucket (step 16) to ignore stray background pixels.
 * 5. Computes the channel-wise median across the dominant bucket and its immediate neighbours,
 *    trimmed by luminance to avoid specular highlights and deep shadows.
 * 6. Optionally applies white-balance channel gains and reports mixed/shadow/glare quality.
 */
export function sampleRepresentativeColor(
  image: ImageRegionInput,
  rect: SelectionRect,
  wbGains?: WhiteBalanceGains | null
): SampledColorResult {
  const safe = clampSelectionRect(rect);
  const startX = Math.floor(safe.x * image.width);
  const startY = Math.floor(safe.y * image.height);
  const endX = Math.max(
    startX + 1,
    Math.min(image.width, Math.ceil((safe.x + safe.width) * image.width))
  );
  const endY = Math.max(
    startY + 1,
    Math.min(image.height, Math.ceil((safe.y + safe.height) * image.height))
  );

  const regionW = endX - startX;
  const regionH = endY - startY;
  const totalPixels = regionW * regionH;
  const maxSamples = 4096;
  const stride =
    totalPixels > maxSamples ? Math.ceil(Math.sqrt(totalPixels / maxSamples)) : 1;

  const pixels: Array<{ r: number; g: number; b: number; luma: number }> = [];
  for (let y = startY; y < endY; y += stride) {
    const rowOffset = y * image.width * 4;
    for (let x = startX; x < endX; x += stride) {
      const idx = rowOffset + x * 4;
      const a = image.data[idx + 3];
      if (a < 128) continue;
      const r = image.data[idx];
      const g = image.data[idx + 1];
      const b = image.data[idx + 2];
      const luma = relativeLuminanceLinear([r, g, b]);
      pixels.push({ r, g, b, luma });
    }
  }

  if (pixels.length === 0) {
    throw new Error("No opaque pixels found in the selected region.");
  }

  // Trim top/bottom 10% luminance outliers when we have enough samples
  let working = pixels;
  if (pixels.length >= 20) {
    const sortedByLuma = [...pixels].sort((a, b) => a.luma - b.luma);
    const trim = Math.floor(sortedByLuma.length * 0.1);
    working = sortedByLuma.slice(trim, sortedByLuma.length - trim);
  }

  // Dominant coarse RGB bucket (quantized to 16-value steps)
  const buckets = new Map<
    string,
    { br: number; bg: number; bb: number; count: number }
  >();
  for (const p of working) {
    const br = p.r >> 4;
    const bg = p.g >> 4;
    const bb = p.b >> 4;
    const key = `${br},${bg},${bb}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      buckets.set(key, { br, bg, bb, count: 1 });
    }
  }

  let dominant = { br: 0, bg: 0, bb: 0, count: -1 };
  for (const bucket of buckets.values()) {
    if (bucket.count > dominant.count) {
      dominant = bucket;
    }
  }

  // Gather pixels within the dominant bucket and its immediate neighbours (±1)
  const cluster = working.filter(
    (p) =>
      Math.abs((p.r >> 4) - dominant.br) <= 1 &&
      Math.abs((p.g >> 4) - dominant.bg) <= 1 &&
      Math.abs((p.b >> 4) - dominant.bb) <= 1
  );

  const finalSet = cluster.length >= 3 ? cluster : working;
  const rawRgb: RGB = [
    Math.round(median(finalSet.map((p) => p.r))),
    Math.round(median(finalSet.map((p) => p.g))),
    Math.round(median(finalSet.map((p) => p.b))),
  ];
  const rgb = applyWhiteBalance(rawRgb, wbGains);
  const medianLuma = relativeLuminanceLinear(rawRgb);
  const quality = assessQuality(pixels, cluster.length, medianLuma);

  return {
    rgb,
    hex: rgbToHex(rgb),
    labD50: srgbToLabD50(rgb),
    sampleCount: finalSet.length,
    quality,
    whiteBalanced: Boolean(wbGains),
  };
}
