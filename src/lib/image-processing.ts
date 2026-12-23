import { rgbToHex, srgbToLabD50 } from "./color-space";
import type { RGB, SampledColorResult, SelectionRect } from "./types";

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

export function clampSelectionRect(rect: SelectionRect): SelectionRect {
  const x = Math.max(0, Math.min(0.98, rect.x));
  const y = Math.max(0, Math.min(0.98, rect.y));
  const width = Math.max(0.02, Math.min(1 - x, rect.width));
  const height = Math.max(0.02, Math.min(1 - y, rect.height));
  return { x, y, width, height };
}

/**
 * Extracts a robust representative RGB colour from a selected rectangular region.
 * 1. Reads only pixels inside the normalized SelectionRect.
 * 2. Skips transparent pixels (alpha < 128).
 * 3. Subsamples large regions evenly to keep mobile processing fast.
 * 4. Finds the dominant coarse RGB bucket (step 16) to ignore stray background pixels.
 * 5. Computes the channel-wise median across the dominant bucket and its immediate neighbours,
 *    trimmed by luminance to avoid specular highlights and deep shadows.
 */
export function sampleRepresentativeColor(
  image: ImageRegionInput,
  rect: SelectionRect
): SampledColorResult {
  const safe = clampSelectionRect(rect);
  const startX = Math.floor(safe.x * image.width);
  const startY = Math.floor(safe.y * image.height);
  const endX = Math.max(startX + 1, Math.min(image.width, Math.ceil((safe.x + safe.width) * image.width)));
  const endY = Math.max(startY + 1, Math.min(image.height, Math.ceil((safe.y + safe.height) * image.height)));

  const regionW = endX - startX;
  const regionH = endY - startY;
  const totalPixels = regionW * regionH;
  const maxSamples = 4096;
  const stride = totalPixels > maxSamples ? Math.ceil(Math.sqrt(totalPixels / maxSamples)) : 1;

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
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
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
  const buckets = new Map<string, { br: number; bg: number; bb: number; count: number }>();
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
  const r = Math.round(median(finalSet.map((p) => p.r)));
  const g = Math.round(median(finalSet.map((p) => p.g)));
  const b = Math.round(median(finalSet.map((p) => p.b)));
  const rgb: RGB = [r, g, b];

  return {
    rgb,
    hex: rgbToHex(rgb),
    labD50: srgbToLabD50(rgb),
    sampleCount: finalSet.length,
  };
}
