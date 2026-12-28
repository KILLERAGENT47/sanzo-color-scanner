import Color from "colorjs.io";
import type { Lab, TaggedLab } from "./types";

function assertValidLab(lab: Lab, label: string): void {
  if (
    !Array.isArray(lab) ||
    lab.length !== 3 ||
    !Number.isFinite(lab[0]) ||
    !Number.isFinite(lab[1]) ||
    !Number.isFinite(lab[2])
  ) {
    throw new Error(`Invalid CIELAB coordinate for ${label}.`);
  }
}

/**
 * Calculates perceptual colour difference using CIEDE2000 (Delta E 2000)
 * between two CIELAB (D50) coordinates.
 * Note: CIEDE2000 measures perceptual difference, NOT aesthetic harmony.
 */
export function deltaE2000(a: Lab, b: Lab): number {
  assertValidLab(a, "a");
  assertValidLab(b, "b");
  const colorA = new Color("lab", [a[0], a[1], a[2]]);
  const colorB = new Color("lab", [b[0], b[1], b[2]]);
  return colorA.deltaE(colorB, "2000");
}

/**
 * Calculates CIEDE2000 between two CIE D65 Lab coordinates (used for skin tone matching).
 */
export function deltaE2000D65(a: Lab, b: Lab): number {
  assertValidLab(a, "a");
  assertValidLab(b, "b");
  const colorA = new Color("lab-d65", [a[0], a[1], a[2]]);
  const colorB = new Color("lab-d65", [b[0], b[1], b[2]]);
  return colorA.deltaE(colorB, "2000");
}

/**
 * Safe illuminant-checked CIEDE2000: refuses to compare D50 against D65.
 */
export function deltaE2000Tagged(a: TaggedLab, b: TaggedLab): number {
  if (a.illuminant !== b.illuminant) {
    throw new Error(
      `Cannot compute CIEDE2000 across mismatched illuminants (${a.illuminant} vs ${b.illuminant}).`
    );
  }
  return a.illuminant === "D50"
    ? deltaE2000(a.lab, b.lab)
    : deltaE2000D65(a.lab, b.lab);
}


