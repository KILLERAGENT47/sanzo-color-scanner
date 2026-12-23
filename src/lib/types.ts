export type RGB = readonly [number, number, number];
export type CMYK = readonly [number, number, number, number];
export type Lab = readonly [number, number, number];

export type PaletteSize = 2 | 3 | 4;

export interface SanzoColor {
  readonly name: string;
  readonly hex: string;
  readonly rgb: RGB;
  readonly cmyk: CMYK;
  readonly lab: Lab;
  readonly labD50: Lab;
  readonly swatch: number;
  readonly combinations: readonly number[];
}

export interface RawSanzoColor {
  name: string;
  hex: string;
  rgb: [number, number, number];
  cmyk: [number, number, number, number];
  lab: [number, number, number];
  swatch: number;
  combinations: number[];
}

export interface Palette {
  readonly id: number;
  readonly size: PaletteSize;
  readonly colors: readonly SanzoColor[];
}

export interface ColorMatch {
  readonly color: SanzoColor;
  readonly deltaE: number;
  readonly confidenceLabel: "Very close" | "Close" | "Approximate";
}

export interface SelectionRect {
  /** Normalized coordinates in [0, 1] relative to image dimensions */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SampledColorResult {
  readonly rgb: RGB;
  readonly hex: string;
  readonly labD50: Lab;
  readonly sampleCount: number;
}
