# Sanzo Color Scanner

A mobile-first, offline-capable PWA and Android APK for identifying clothing colours using your phone camera and finding authentic matching colour combinations from Sanzo Wada's *A Dictionary of Color Combinations*.

- **Zero backend / lightweight local database**: All 159 unique colours and 348 combinations are bundled locally in [`src/data/colors.json`](src/data/colors.json) (58.8 KB).
- **Privacy first**: All image sampling happens locally in the browser/device via the Canvas API. Captured photos are never uploaded or stored.
- **Perceptual colour matching**: Converts sampled sRGB pixels to **CIELAB (D50)** and ranks the top 3 nearest dictionary colours using **CIEDE2000 (ΔE 2000)** via Color.js.
- **Strict source fidelity**: Preserves original combination IDs, dictionary colour names, and exact palette sizes (2, 3, or 4 distinct colours).

## Project Structure

```
src/
  app/              Next.js App Router layout, page, and global CSS tokens
  components/       CameraView, RegionSelector, ColorMatchSheet, SizeSelector, ResultsView, ManualSearchSheet
  data/colors.json  Sanzo Wada dataset (159 colours, 348 combinations, 58.8 KB)
  lib/
    types.ts              Core TypeScript interfaces
    color-space.ts        sRGB -> CIELAB (D50), hex & WCAG contrast helpers
    delta-e.ts            CIEDE2000 perceptual colour difference
    image-processing.ts   Region-based dominant/median pixel sampling
    palette-index.ts      Reusable index over the 348 original combinations
    color-matcher.ts      Top-N nearest dictionary colour matching
    camera.ts             Error classification, torch detection, track cleanup
public/
  manifest.json     Web App Manifest
  sw.js             Offline-first service worker
  icons/            App icons
tests/
  unit/             Vitest unit tests (dataset, Lab/ΔE2000, sampling, camera)
  e2e/              Playwright mobile end-to-end tests
```

## Setup & Development

```bash
npm install
npm run dev
```

Open http://localhost:3000 (use HTTPS on mobile devices when testing live rear camera access).

## Testing & Verification

```bash
npm test              # Vitest unit tests
npm run typecheck     # TypeScript strict check
npm run lint          # ESLint
npm run build         # Static production export to out/
npm run test:e2e      # Playwright E2E tests (mobile viewport)
```

## Building the Android APK (Capacitor)

The app exports statically to `out/` and wraps directly into an Android APK with Capacitor:

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Attribution

See [ATTRIBUTION.md](ATTRIBUTION.md) for the MIT licence and source credits for `colors.json`.
