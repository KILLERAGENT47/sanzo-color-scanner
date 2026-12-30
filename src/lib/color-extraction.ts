import { rgbToHex, rgbToHsl, srgbToLabD50 } from "./color-space";
import { rgbEuclideanDistance } from "./color-distance";
import { clampSelectionRect, type ImageRegionInput } from "./image-processing";
import type { HSL, Lab, RGB, SelectionRect } from "./types";

/**
 * Deterministic multi-colour extraction engine (inspired by PaletteGen's
 * client-side k-means extraction, upgraded to eliminate Math.random() drift
 * and add median-cut quantization + perceptual readouts).
 */

export interface ExtractedSwatch {
  readonly rgb: RGB;
  readonly hex: string;
  readonly hsl: HSL;
  readonly labD50: Lab;
  /** Fraction of retained region pixels assigned to this cluster (0..1) */
  readonly share: number;
  readonly count: number;
}

export type ExtractionMethod = "kmeans++" | "median-cut";

function collectRegionPixels(
  image: ImageRegionInput,
  rect: SelectionRect,
  maxSamples = 2500
): RGB[] {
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

  const total = (endX - startX) * (endY - startY);
  const stride = total > maxSamples ? Math.ceil(Math.sqrt(total / maxSamples)) : 1;

  const pixels: RGB[] = [];
  for (let y = startY; y < endY; y += stride) {
    const row = y * image.width * 4;
    for (let x = startX; x < endX; x += stride) {
      const i = row + x * 4;
      if (image.data[i + 3] < 128) continue;
      pixels.push([image.data[i], image.data[i + 1], image.data[i + 2]]);
    }
  }
  return pixels;
}

function toSwatch(rgb: RGB, count: number, total: number): ExtractedSwatch {
  const rounded: RGB = [
    Math.max(0, Math.min(255, Math.round(rgb[0]))),
    Math.max(0, Math.min(255, Math.round(rgb[1]))),
    Math.max(0, Math.min(255, Math.round(rgb[2]))),
  ];
  return {
    rgb: rounded,
    hex: rgbToHex(rounded),
    hsl: rgbToHsl(rounded),
    labD50: srgbToLabD50(rounded),
    count,
    share: Number((count / Math.max(1, total)).toFixed(3)),
  };
}

/**
 * Deterministic farthest-point K-means++ clustering (zero Math.random).
 * Always produces identical swatches for identical input pixels.
 */
export function kMeansClusterColors(
  pixels: readonly RGB[],
  k: number,
  maxIterations = 12
): ExtractedSwatch[] {
  if (pixels.length === 0) return [];
  const targetK = Math.max(1, Math.min(k, pixels.length));

  // Seed 0: pixel closest to average colour for stable anchor
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const p of pixels) {
    sumR += p[0];
    sumG += p[1];
    sumB += p[2];
  }
  const mean: RGB = [sumR / pixels.length, sumG / pixels.length, sumB / pixels.length];
  let seed0 = pixels[0];
  let bestD = Infinity;
  for (const p of pixels) {
    const d = rgbEuclideanDistance(p, mean);
    if (d < bestD) {
      bestD = d;
      seed0 = p;
    }
  }

  const centroids: RGB[] = [[seed0[0], seed0[1], seed0[2]]];
  while (centroids.length < targetK) {
    let farthest = pixels[0];
    let maxMinDist = -1;
    for (const p of pixels) {
      let minDist = Infinity;
      for (const c of centroids) {
        const d = rgbEuclideanDistance(p, c);
        if (d < minDist) minDist = d;
      }
      if (minDist > maxMinDist) {
        maxMinDist = minDist;
        farthest = p;
      }
    }
    if (maxMinDist <= 0) break;
    centroids.push([farthest[0], farthest[1], farthest[2]]);
  }

  const assignments = new Int32Array(pixels.length);
  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = false;
    const accR = new Float64Array(centroids.length);
    const accG = new Float64Array(centroids.length);
    const accB = new Float64Array(centroids.length);
    const counts = new Int32Array(centroids.length);

    for (let i = 0; i < pixels.length; i++) {
      const p = pixels[i];
      let bestIdx = 0;
      let best = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = rgbEuclideanDistance(p, centroids[c]);
        if (d < best) {
          best = d;
          bestIdx = c;
        }
      }
      if (assignments[i] !== bestIdx) {
        assignments[i] = bestIdx;
        changed = true;
      }
      accR[bestIdx] += p[0];
      accG[bestIdx] += p[1];
      accB[bestIdx] += p[2];
      counts[bestIdx]++;
    }

    for (let c = 0; c < centroids.length; c++) {
      if (counts[c] > 0) {
        centroids[c] = [
          accR[c] / counts[c],
          accG[c] / counts[c],
          accB[c] / counts[c],
        ];
      }
    }
    if (!changed) break;
  }

  const finalCounts = new Int32Array(centroids.length);
  for (let i = 0; i < assignments.length; i++) {
    finalCounts[assignments[i]]++;
  }

  return centroids
    .map((c, idx) => toSwatch(c, finalCounts[idx], pixels.length))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);
}

/**
 * Median-cut colour quantization: splits the widest RGB channel box at the median.
 */
export function medianCutQuantize(
  pixels: readonly RGB[],
  k: number
): ExtractedSwatch[] {
  if (pixels.length === 0) return [];
  const targetK = Math.max(1, Math.min(k, pixels.length));
  const boxes: RGB[][] = [[...pixels]];

  while (boxes.length < targetK) {
    let splitIdx = -1;
    let bestRange = -1;
    let bestChannel = 0;

    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (box.length < 2) continue;
      for (let ch = 0; ch < 3; ch++) {
        let min = 255;
        let max = 0;
        for (const p of box) {
          if (p[ch] < min) min = p[ch];
          if (p[ch] > max) max = p[ch];
        }
        if (max - min > bestRange) {
          bestRange = max - min;
          splitIdx = i;
          bestChannel = ch;
        }
      }
    }
    if (splitIdx === -1 || bestRange === 0) break;

    const target = boxes.splice(splitIdx, 1)[0];
    target.sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = Math.floor(target.length / 2);
    boxes.push(target.slice(0, mid), target.slice(mid));
  }

  return boxes
    .map((box) => {
      let r = 0;
      let g = 0;
      let b = 0;
      for (const p of box) {
        r += p[0];
        g += p[1];
        b += p[2];
      }
      return toSwatch([r / box.length, g / box.length, b / box.length], box.length, pixels.length);
    })
    .sort((a, b) => b.count - a.count);
}

/**
 * Extracts multiple dominant clothing colours from a region using deterministic
 * K-means++ (default) or median-cut quantization.
 */
export function extractDominantPalette(
  image: ImageRegionInput,
  rect: SelectionRect,
  count = 4,
  method: ExtractionMethod = "kmeans++"
): ExtractedSwatch[] {
  const pixels = collectRegionPixels(image, rect);
  if (pixels.length === 0) return [];
  return method === "median-cut"
    ? medianCutQuantize(pixels, count)
    : kMeansClusterColors(pixels, count);
}
