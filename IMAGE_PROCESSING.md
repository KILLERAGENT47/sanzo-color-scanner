# Image Processing & Color Extraction

## Modules
- `src/lib/image-processing.ts`:
  - Normalized rectangle sampling (`SelectionRect`), alpha transparency filtering (`alpha < 128`), adaptive stride subsampling (`maxSamples = 4096`).
  - Top/bottom 10% linear-luminance trimming to suppress specular glare and deep shadows.
  - Coarse 16-step RGB histogram mode + immediate neighbour median estimation.
  - Linear-light von Kries white-balance gains (`computeWhiteBalanceGains`, `applyWhiteBalance`).
  - Quality warnings: `mixed`, `shadow` (`Y < 0.018`), `overexposed` (`Y > 0.90`).
- `src/lib/color-extraction.ts`:
  - **Deterministic farthest-point K-means++ (`kMeansClusterColors`)**: Eliminates `Math.random()` drift (unlike `PaletteGen`), returning sorted clusters with `rgb`, `hex`, `hsl`, `labD50`, `count`, and pixel area `share`.
  - **Median-cut quantization (`medianCutQuantize`)**: Splits the widest RGB box at the channel median.
  - **`extractDominantPalette(image, rect, count, method)`**: Extracts multiple dominant clothing colours from any region client-side (zero server upload).
- `src/lib/confidence.ts`: Qualitative scan labels (`Stable scan`, `Moderate uncertainty`, `Poor lighting`, `Manual confirmation recommended`) — no fabricated confidence percentages.

## Hardware & privacy notes
- All processing runs locally on-device with no server calls or heavyweight CV models.
- Photos are never uploaded or stored by default; smartphone white balance and fabric sheen still affect readings, so manual confirmation and daylight comparison are surfaced in `ColorMatchSheet`.
