# Color Mathematics Engine

All deterministic colour science lives in `src/lib/` (zero React coupling, zero runtime randomness).

## Modules
- `src/lib/color-space.ts`: IEC 61966-2-1 sRGB linearization, linear relative luminance `Y`, sRGB → XYZ D65, XYZ → CIELAB (`D50` / `D65`), CIELAB → LCh, sRGB → HSL/HSV, WCAG foreground contrast.
- `src/lib/delta-e.ts`: Allocation-free pure-math Sharma/Wu/Dalal (2005) **CIEDE2000** (`deltaE2000`, `deltaE2000D65`, `deltaE2000Tagged` illuminant guard).
- `src/lib/color-distance.ts`: Side-by-side multi-space metrics (`rgbEuclideanDistance`, `hsvCircularDistance`, `deltaE76`, `srgbToOklab` / `oklabDistance`, and `classifyTemperature`).
- `src/lib/color-features.ts`: Circular hue distance `d_h(h1, h2) = min(|h1 − h2|, 360 − |h1 − h2|)`, neutral-chroma guard (`C* < 12`), Gaussian harmony scoring across **Balanced, Complementary, Analogous, Triadic, Tetradic, Split-Complementary, and Monochromatic** profiles.
- `src/lib/color-grading.ts`: OKLCH conversion, WCAG 2.1 contrast ratio, and CIE D65 Anti-Mud wearability score.

## Key equations
- **Linearization:** `c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055)^2.4`.
- **Relative luminance:** `Y = 0.2126729*R_lin + 0.7151522*G_lin + 0.072175*B_lin`.
- **Temperature:** Neutral when `C* < 12`; otherwise `w = 0.75*b* + 0.25*a*` (`w > 5` warm, `w < -5` cool).
- **Important distinction:** `CIEDE2000` and `OKLab` measure *perceptual difference*, not *fashion compatibility*. Outfit attractiveness is evaluated separately by lightness contrast, neutral anchoring, role area balance, and harmony rules.
