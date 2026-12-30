import type { Lab, TaggedLab } from "./types";

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const POW25_7 = 6103515625; // 25^7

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

function ciede2000(a: Lab, b: Lab): number {
  const [L1, a1, b1] = a;
  const [L2, a2, b2] = b;

  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const CBar = (C1 + C2) / 2;
  const CBar7 = Math.pow(CBar, 7);
  const G = 0.5 * (1 - Math.sqrt(CBar7 / (CBar7 + POW25_7)));

  const a1Prime = a1 * (1 + G);
  const a2Prime = a2 * (1 + G);

  const C1Prime = Math.hypot(a1Prime, b1);
  const C2Prime = Math.hypot(a2Prime, b2);

  let h1Prime = Math.atan2(b1, a1Prime) * RAD2DEG;
  if (h1Prime < 0) h1Prime += 360;
  let h2Prime = Math.atan2(b2, a2Prime) * RAD2DEG;
  if (h2Prime < 0) h2Prime += 360;

  const deltaLPrime = L2 - L1;
  const deltaCPrime = C2Prime - C1Prime;

  let deltahPrime = 0;
  if (C1Prime * C2Prime !== 0) {
    const diff = h2Prime - h1Prime;
    if (Math.abs(diff) <= 180) deltahPrime = diff;
    else if (diff > 180) deltahPrime = diff - 360;
    else deltahPrime = diff + 360;
  }

  const deltaHPrime =
    2 * Math.sqrt(C1Prime * C2Prime) * Math.sin((deltahPrime / 2) * DEG2RAD);

  const LBarPrime = (L1 + L2) / 2;
  const CBarPrime = (C1Prime + C2Prime) / 2;

  let hBarPrime = h1Prime + h2Prime;
  if (C1Prime * C2Prime !== 0) {
    if (Math.abs(h1Prime - h2Prime) <= 180) {
      hBarPrime = (h1Prime + h2Prime) / 2;
    } else if (h1Prime + h2Prime < 360) {
      hBarPrime = (h1Prime + h2Prime + 360) / 2;
    } else {
      hBarPrime = (h1Prime + h2Prime - 360) / 2;
    }
  }

  const T =
    1 -
    0.17 * Math.cos((hBarPrime - 30) * DEG2RAD) +
    0.24 * Math.cos(2 * hBarPrime * DEG2RAD) +
    0.32 * Math.cos((3 * hBarPrime + 6) * DEG2RAD) -
    0.2 * Math.cos((4 * hBarPrime - 63) * DEG2RAD);

  const deltaTheta = 30 * Math.exp(-Math.pow((hBarPrime - 275) / 25, 2));
  const CBarPrime7 = Math.pow(CBarPrime, 7);
  const RC = 2 * Math.sqrt(CBarPrime7 / (CBarPrime7 + POW25_7));

  const Lm50Sq = (LBarPrime - 50) * (LBarPrime - 50);
  const SL = 1 + (0.015 * Lm50Sq) / Math.sqrt(20 + Lm50Sq);
  const SC = 1 + 0.045 * CBarPrime;
  const SH = 1 + 0.015 * CBarPrime * T;
  const RT = -Math.sin(2 * deltaTheta * DEG2RAD) * RC;

  const dL = deltaLPrime / SL;
  const dC = deltaCPrime / SC;
  const dH = deltaHPrime / SH;

  return Math.sqrt(dL * dL + dC * dC + dH * dH + RT * dC * dH);
}

/**
 * Calculates perceptual colour difference using CIEDE2000 (Delta E 2000)
 * between two CIELAB (D50) coordinates.
 * Note: CIEDE2000 measures perceptual difference, NOT aesthetic harmony.
 */
export function deltaE2000(a: Lab, b: Lab): number {
  assertValidLab(a, "a");
  assertValidLab(b, "b");
  return ciede2000(a, b);
}

/**
 * Calculates CIEDE2000 between two CIE D65 Lab coordinates (used for skin tone matching).
 */
export function deltaE2000D65(a: Lab, b: Lab): number {
  assertValidLab(a, "a");
  assertValidLab(b, "b");
  return ciede2000(a, b);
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


