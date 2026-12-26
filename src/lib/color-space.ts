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
  // Relative luminance per WCAG 2.1
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
  return lum > 0.36 ? "#141414" : "#f8f7f4";
}
