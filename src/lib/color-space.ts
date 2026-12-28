import Color from "colorjs.io";
import type { Lab, RGB } from "./types";

function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(255, Math.round(value)));
}

/**
 * Converts 8-bit sRGB [0..255] into CIELAB using Color.js's canonical D50 white point.
 * Color.js defines the "lab" colour space with a D50 reference illuminant.
 */
export function srgbToLabD50(rgb: RGB): Lab {
  const color = new Color("srgb", [
    clampByte(rgb[0]) / 255,
    clampByte(rgb[1]) / 255,
    clampByte(rgb[2]) / 255,
  ]);
  const lab = color.to("lab");
  return [lab.coords[0] ?? 0, lab.coords[1] ?? 0, lab.coords[2] ?? 0];
}

/**
 * Converts 8-bit sRGB [0..255] into CIELAB under CIE D65 (daylight),
 * matching skin colorimetry standards (ITA°, Sony AI L* and h*).
 */
export function srgbToLabD65(rgb: RGB): Lab {
  const color = new Color("srgb", [
    clampByte(rgb[0]) / 255,
    clampByte(rgb[1]) / 255,
    clampByte(rgb[2]) / 255,
  ]);
  const lab = color.to("lab-d65");
  return [lab.coords[0] ?? 0, lab.coords[1] ?? 0, lab.coords[2] ?? 0];
}


export function rgbToHex(rgb: RGB): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, "0");
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`.toLowerCase();
}

export function hexToRgb(hex: string): RGB | null {
  const cleaned = hex.trim().replace(/^#/, "");
  let full = cleaned;
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    full = cleaned
      .split("")
      .map((ch) => ch + ch)
      .join("");
  }
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return null;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return [r, g, b];
}

export function getReadableTextColor(hex: string): "#141414" | "#f8f7f4" {
  const rgb = hexToRgb(hex);
  if (!rgb) return "#141414";
  const lum = relativeLuminanceLinear(rgb);
  return lum > 0.36 ? "#141414" : "#f8f7f4";
}

/* -------------------------------------------------------------------------- */
/*  Spec v1.0 pure colour-conversion helpers (no premature rounding)          */
/* -------------------------------------------------------------------------- */

const EPSILON = Math.pow(6 / 29, 3); // δ^3 ≈ 0.008856451679
const DELTA = 6 / 29;
const D65_WHITE: readonly [number, number, number] = [0.95047, 1.0, 1.08883];
const D50_WHITE: readonly [number, number, number] = [0.96422, 1.0, 0.82521];

/** IEC 61966-2-1 sRGB linearization for normalized channel c in [0, 1]. */
export function srgbChannelToLinear(cSrgb: number): number {
  const c = Math.max(0, Math.min(1, Number.isFinite(cSrgb) ? cSrgb : 0));
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Inverse IEC 61966-2-1 transfer function for linear channel in [0, 1]. */
export function linearToSrgbChannel(cLinear: number): number {
  const c = Math.max(0, Math.min(1, Number.isFinite(cLinear) ? cLinear : 0));
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/**
 * Physical relative luminance Y in [0, 1] computed from **linearized** sRGB.
 * Never compute luminance directly from gamma-encoded [0..255] bytes.
 */
export function relativeLuminanceLinear(rgb: RGB): number {
  const r = srgbChannelToLinear(rgb[0] / 255);
  const g = srgbChannelToLinear(rgb[1] / 255);
  const b = srgbChannelToLinear(rgb[2] / 255);
  return 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
}

/**
 * Converts 8-bit sRGB [0..255] into CIE XYZ under the D65 illuminant using
 * the exact sRGB transformation matrix from Spec v1.0 §2.2.
 */
export function srgbToXyzD65(rgb: RGB): readonly [number, number, number] {
  const r = srgbChannelToLinear(rgb[0] / 255);
  const g = srgbChannelToLinear(rgb[1] / 255);
  const b = srgbChannelToLinear(rgb[2] / 255);
  return [
    0.4124564 * r + 0.3575761 * g + 0.1804375 * b,
    0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    0.0193339 * r + 0.119192 * g + 0.9503041 * b,
  ];
}

function labF(t: number): number {
  return t > EPSILON ? Math.cbrt(t) : t / (3 * DELTA * DELTA) + 4 / 29;
}

/**
 * Converts CIE XYZ into CIELAB for the given reference white (Xn, Yn, Zn).
 * Spec v1.0 §2.3: callers must match XYZ and reference white illuminants.
 */
export function xyzToLab(
  xyz: readonly [number, number, number],
  illuminant: "D50" | "D65" = "D65"
): Lab {
  const white = illuminant === "D50" ? D50_WHITE : D65_WHITE;
  const fx = labF(xyz[0] / white[0]);
  const fy = labF(xyz[1] / white[1]);
  const fz = labF(xyz[2] / white[2]);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Converts CIELAB [L*, a*, b*] to cylindrical CIELAB LCh [L*, C*, h°].
 * Hue is wrapped to [0, 360). Guard hue comparisons at low chroma.
 */
export function labToLch(lab: Lab): readonly [number, number, number] {
  const L = lab[0];
  const a = lab[1];
  const b = lab[2];
  const C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  if (h >= 360) h -= 360;
  return [L, C, h];
}

/** Converts 8-bit sRGB [0..255] to HSL [h 0..360, s 0..100, l 0..100]. */
export function rgbToHsl(rgb: RGB): readonly [number, number, number] {
  const r = clampByte(rgb[0]) / 255;
  const g = clampByte(rgb[1]) / 255;
  const b = clampByte(rgb[2]) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) return [0, 0, l * 100];

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;

  return [h * 360, s * 100, l * 100];
}

/** Converts 8-bit sRGB [0..255] to HSV [h 0..360, s 0..100, v 0..100]. */
export function rgbToHsv(rgb: RGB): readonly [number, number, number] {
  const r = clampByte(rgb[0]) / 255;
  const g = clampByte(rgb[1]) / 255;
  const b = clampByte(rgb[2]) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  if (max === 0) return [0, 0, 0];
  const s = d / max;
  if (d === 0) return [0, 0, max * 100];

  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;

  return [h * 360, s * 100, max * 100];
}

