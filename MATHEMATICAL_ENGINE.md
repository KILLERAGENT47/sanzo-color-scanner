# Mathematical Engine Specification

This document describes the pure, deterministic colour-science modules implemented in `src/lib/` based on `Sanzo Color Scanner – Mathematical & Algorithmic Implementation Specification (v1.0)`.

## 1. Colour Representation Pipeline (`src/lib/color-space.ts`)

1. **sRGB Linearization (IEC 61966-2-1)**
   - For normalized `c ∈ [0, 1]`:
     - `C_linear = c / 12.92` if `c <= 0.04045`
     - `C_linear = ((c + 0.055) / 1.055)^2.4` otherwise
   - Exposed as `srgbChannelToLinear(c)` and `linearToSrgbChannel(c)`.
2. **Physical Relative Luminance**
   - `relativeLuminanceLinear(rgb) = 0.2126729 * R_lin + 0.7151522 * G_lin + 0.0721750 * B_lin`.
   - Used in `image-processing.ts` so luminance trimming, shadow, and glare diagnostics reflect physical light rather than gamma-encoded bytes.
3. **Linear sRGB → XYZ (D65)** via `srgbToXyzD65(rgb)` and **XYZ → CIELAB** via `xyzToLab(xyz, "D50" | "D65")`.
4. **HSL / HSV** (`rgbToHsl`, `rgbToHsv`) for interpretable non-uniform descriptors.
5. **CIELAB LCh** (`labToLch`) with hue wrapped to `[0, 360)`.

**Illuminant Convention:** Dictionary colour matching strictly uses **CIELAB D50** (`srgbToLabD50`, `deltaE2000`). Skin colorimetry strictly uses **CIELAB D65** (`srgbToLabD65`, `deltaE2000D65`). `deltaE2000Tagged` throws if mismatched illuminants are compared.

## 2. Perceptual Colour Difference (`src/lib/delta-e.ts`)

- Delegates CIEDE2000 (`ΔE00`) to `colorjs.io` (`0.5.2`).
- Rejects non-finite or malformed Lab coordinates.
- Verified against published Sharma/Wu/Dalal (2005) reference pairs (`tests/unit/math-engine.test.ts`).
- **Important:** `ΔE00` measures perceptual similarity, *not* aesthetic harmony.

## 3. Harmony Features (`src/lib/color-features.ts`)

- **Circular Hue Distance:** `d_h(h1, h2) = min(|h1 - h2|, 360 - |h1 - h2|)`.
- **Neutral Guard:** When chroma `C* < 12`, hue distance is omitted (`null`) so unstable near-neutral hues never distort scores.
- **Pairwise Vector:** `[d_h, ΔL*, ΔC*, ΔE00]`.
- **Gaussian Harmony Profiles:** `exp(-((d_h - target_angle) / sigma)^2)` across selectable profiles (`balanced`, `complementary`, `analogous`, `triadic`, `split_complementary`, `monochromatic`).

## 4. Camera Confidence & Stability (`src/lib/confidence.ts`)

- `computeSampleSpread(samples, median)` — median `ΔE00` dispersion inside the sampled patch.
- `evaluateMultiFrameStability(frames)` — detects auto-exposure/AWB drift across repeated captures.
- `estimateScanConfidence(input)` — qualitative labels only (`"Stable scan"`, `"Moderate uncertainty"`, `"Poor lighting"`, `"Manual confirmation recommended"`). No fabricated probability percentages are displayed.

## 5. Known Limitations

- Smartphone cameras do not measure fabric reflectance under controlled D50/D65 lighting.
- Channel-wise linear white balance (`computeWhiteBalanceGains`) is a practical approximation, not full camera characterization.
- Print-to-screen ICC drift (`colors.json`) and textile sheen/metamerism can affect real-world appearance.
