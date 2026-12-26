import Color from "colorjs.io";
import { SLOT_PROPORTIONS } from "./modes";
import type { Palette, RGB, SanzoColor } from "./types";

export type HarmonyType =
  | "Monochromatic"
  | "Analogous"
  | "Complementary"
  | "Split-complementary"
  | "Triadic"
  | "Tetradic"
  | "Dynamic contrast"
  | "Neutral + accent"
  | "Tonal blend";

export interface PaletteProportion {
  readonly color: SanzoColor;
  readonly percent: number;
  readonly role: "Base" | "Secondary" | "Accent";
}

export interface PaletteHarmonyInfo {
  readonly harmony: HarmonyType;
  readonly contrast: "Low" | "Balanced" | "High";
  readonly lightnessSpan: number;
  readonly temperature: "Warm" | "Cool" | "Balanced";
  readonly summary: string;
  readonly proportions: readonly PaletteProportion[];
}

interface LchPoint {
  readonly color: SanzoColor;
  readonly L: number;
  readonly C: number;
  readonly H: number;
  readonly b: number;
  readonly a: number;
}

const NEUTRAL_CHROMA = 14;

function hueDelta(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function toLchPoint(color: SanzoColor): LchPoint {
  const rgb: RGB = color.rgb;
  const c = new Color("srgb", [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255]);
  const lab = c.to("lab");
  const L = lab.coords[0] ?? 0;
  const a = lab.coords[1] ?? 0;
  const b = lab.coords[2] ?? 0;
  const C = Math.hypot(a, b);
  const H = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  return { color, L, C, H, a, b };
}

function classifyHarmony(points: readonly LchPoint[]): HarmonyType {
  const chromatic = points.filter((p) => p.C >= NEUTRAL_CHROMA);
  if (chromatic.length === 0) return "Monochromatic";
  if (chromatic.length === 1 && points.length >= 2) return "Neutral + accent";

  const pairDeltas: number[] = [];
  for (let i = 0; i < chromatic.length; i++) {
    for (let j = i + 1; j < chromatic.length; j++) {
      pairDeltas.push(hueDelta(chromatic[i].H, chromatic[j].H));
    }
  }
  const maxD = Math.max(...pairDeltas);
  const minD = Math.min(...pairDeltas);

  if (maxD <= 22) return "Monochromatic";
  if (maxD <= 58) return "Analogous";

  if (chromatic.length === 2) {
    if (maxD >= 145) return "Complementary";
    return maxD >= 90 ? "Dynamic contrast" : "Tonal blend";
  }

  if (chromatic.length === 3) {
    const hasComplement = pairDeltas.some((d) => d >= 145);
    const hasClose = minD <= 58;
    if (hasComplement && hasClose) return "Split-complementary";
    if (pairDeltas.every((d) => d >= 80 && d <= 155)) return "Triadic";
    if (hasComplement) return "Complementary";
    return maxD >= 90 ? "Dynamic contrast" : "Tonal blend";
  }

  if (pairDeltas.filter((d) => d >= 145).length >= 2) return "Tetradic";
  if (pairDeltas.some((d) => d >= 145)) return "Complementary";
  return maxD >= 90 ? "Dynamic contrast" : "Tonal blend";
}

function buildProportions(
  palette: Palette,
  points: readonly LchPoint[]
): readonly PaletteProportion[] {
  // Lower chroma + grounded anchor becomes Base; highest chroma becomes Accent.
  const ordered = [...points].sort((x, y) => {
    const weightX = x.C * 1.1 + (x.L > 82 ? 12 : 0);
    const weightY = y.C * 1.1 + (y.L > 82 ? 12 : 0);
    return weightX - weightY;
  });

  const weights = SLOT_PROPORTIONS[palette.size];
  return ordered.map((point, idx) => ({
    color: point.color,
    percent: weights[idx] ?? Math.round(100 / ordered.length),
    role:
      idx === 0
        ? "Base"
        : idx === ordered.length - 1
          ? "Accent"
          : "Secondary",
  }));
}

const cache = new Map<number, PaletteHarmonyInfo>();

/**
 * Computes CIELCH colour-harmony classification, lightness contrast, temperature,
 * and 60-30-10 garment balance suggestions for any authentic Sanzo Wada palette.
 */
export function analyzePaletteHarmony(palette: Palette): PaletteHarmonyInfo {
  const hit = cache.get(palette.id);
  if (hit) return hit;

  const points = palette.colors.map(toLchPoint);
  const lightnessValues = points.map((p) => p.L);
  const lightnessSpan = Number(
    (Math.max(...lightnessValues) - Math.min(...lightnessValues)).toFixed(0)
  );
  const contrast: PaletteHarmonyInfo["contrast"] =
    lightnessSpan >= 45 ? "High" : lightnessSpan >= 22 ? "Balanced" : "Low";

  let warmWeight = 0;
  let coolWeight = 0;
  for (const p of points) {
    if (p.C < 8) continue;
    // Hue ~330°–115° leans warm; ~145°–305° leans cool
    if (p.H <= 115 || p.H >= 325) warmWeight += p.C;
    else if (p.H >= 145 && p.H <= 305) coolWeight += p.C;
  }
  const totalWeight = warmWeight + coolWeight;
  const temperature: PaletteHarmonyInfo["temperature"] =
    totalWeight === 0
      ? "Balanced"
      : warmWeight / totalWeight >= 0.68
        ? "Warm"
        : coolWeight / totalWeight >= 0.68
          ? "Cool"
          : "Balanced";

  const harmony = classifyHarmony(points);
  const tempLabel =
    temperature === "Balanced" ? "Warm & cool" : `${temperature} mood`;
  const info: PaletteHarmonyInfo = {
    harmony,
    contrast,
    lightnessSpan,
    temperature,
    summary: `${harmony} · ${contrast} contrast · ${tempLabel}`,
    proportions: buildProportions(palette, points),
  };

  cache.set(palette.id, info);
  return info;
}
