import Color from "colorjs.io";
import type { Lab } from "./types";

/**
 * Calculates perceptual colour difference using CIEDE2000 (Delta E 2000)
 * between two CIELAB (D50) coordinates.
 */
export function deltaE2000(a: Lab, b: Lab): number {
  const colorA = new Color("lab", [a[0], a[1], a[2]]);
  const colorB = new Color("lab", [b[0], b[1], b[2]]);
  return colorA.deltaE(colorB, "2000");
}

/**
 * Calculates CIEDE2000 between two CIE D65 Lab coordinates (used for skin tone matching).
 */
export function deltaE2000D65(a: Lab, b: Lab): number {
  const colorA = new Color("lab-d65", [a[0], a[1], a[2]]);
  const colorB = new Color("lab-d65", [b[0], b[1], b[2]]);
  return colorA.deltaE(colorB, "2000");
}

