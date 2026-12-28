import modernColorsData from "@/data/modern-colors.json";
import { srgbToLabD50 } from "./color-space";
import { deltaE2000 } from "./delta-e";
import type { Lab, RGB } from "./types";

export interface ModernColorEntry {
  readonly id: string;
  readonly name: string;
  readonly hex: string;
  readonly rgb: RGB;
  readonly labD50: Lab;
  readonly oklch: readonly [number, number, number];
  readonly era: string;
  readonly family: string;
  readonly isUniversalNeutral: boolean;
  readonly commonGarments: readonly string[];
  readonly aliases: readonly string[];
  readonly source: "modern";
  readonly versatility: "high" | "medium" | "low";
}

export interface ModernColorMatch {
  readonly color: ModernColorEntry;
  readonly deltaE: number;
}

const COLORS: readonly ModernColorEntry[] =
  modernColorsData.colors as unknown as readonly ModernColorEntry[];

const BY_HEX = new Map<string, ModernColorEntry>(
  COLORS.map((c) => [c.hex.toLowerCase(), c])
);
const BY_ID = new Map<string, ModernColorEntry>(COLORS.map((c) => [c.id, c]));

export function getAllModernColors(): readonly ModernColorEntry[] {
  return COLORS;
}

export function getModernColorByHex(hex: string): ModernColorEntry | undefined {
  const norm = hex.trim().toLowerCase();
  return BY_HEX.get(norm.startsWith("#") ? norm : `#${norm}`);
}

export function getModernColorById(id: string): ModernColorEntry | undefined {
  return BY_ID.get(id);
}

export function getUniversalNeutrals(): readonly ModernColorEntry[] {
  return COLORS.filter((c) => c.isUniversalNeutral);
}

/**
 * Returns true if the given sRGB hex is pure white/black or very close
 * (CIEDE2000 <= 8) to a universal modern neutral (Optic White, Jet Black,
 * Washed Black, Charcoal, Heather Grey, etc.).
 */
export function isUniversalNeutralHex(hex: string): boolean {
  const norm = hex.trim().toLowerCase();
  const full = norm.startsWith("#") ? norm : `#${norm}`;
  if (full === "#ffffff" || full === "#000000" || full === "#111314") return true;
  const direct = BY_HEX.get(full);
  if (direct) return direct.isUniversalNeutral;
  if (!/^#[0-9a-f]{6}$/.test(full)) return false;
  const rgb: RGB = [
    parseInt(full.slice(1, 3), 16),
    parseInt(full.slice(3, 5), 16),
    parseInt(full.slice(5, 7), 16),
  ];
  const lab = srgbToLabD50(rgb);
  return getUniversalNeutrals().some((n) => deltaE2000(lab, n.labD50) <= 6.5);
}

/**
 * Searches the post-1934 modern colour database by name, hex, alias, era, or family.
 */
export function searchModernColors(query: string): readonly ModernColorEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return COLORS;
  return COLORS.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.hex.toLowerCase().includes(q) ||
      c.family.toLowerCase().includes(q) ||
      c.era.toLowerCase().includes(q) ||
      c.aliases.some((a) => a.toLowerCase().includes(q))
  );
}

/**
 * Finds the closest post-1934 modern clothing colours to a Lab D50 coordinate
 * using CIEDE2000. Kept strictly separate from Sanzo Wada's 159-colour dataset.
 */
export function findClosestModernColors(
  labD50: Lab,
  limit = 3
): ModernColorMatch[] {
  return COLORS.map((color) => ({
    color,
    deltaE: Number(deltaE2000(labD50, color.labD50).toFixed(2)),
  }))
    .sort((a, b) => a.deltaE - b.deltaE)
    .slice(0, Math.max(1, limit));
}

export function findClosestModernColorsFromRgb(
  rgb: RGB,
  limit = 3
): ModernColorMatch[] {
  return findClosestModernColors(srgbToLabD50(rgb), limit);
}
