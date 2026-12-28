# Implementation Audit — Sanzo Color Scanner (One Drip)

**Date:** 2026-12-28
**Repository:** `KILLERAGENT47/sanzo-color-scanner` (`main`)
**Primary Specification:** `Sanzo Color Scanner – Mathematical & Algorithmic Implementation Specification` (v1.0)

---

## 1. Current Architecture

- **Framework:** Next.js 15.5.7 (App Router, static export `output: "export"`), React 19, TypeScript 5.7, Tailwind CSS 4.
- **Mobile Packaging:** Capacitor 9 Android wrapper (`one-drip.apk`) serving the GitHub Pages PWA (`https://killeragent47.github.io/sanzo-color-scanner/`) with offline Service Worker caching (`public/sw.js`, currently `v22`).
- **Testing:** Vitest 3 (`tests/unit/`, 64 passing tests) and Playwright (`tests/e2e/`, 13 passing mobile tests).
- **Color Library:** `colorjs.io` 0.5.2.
- **Backend / Database:** None (100% client-side, privacy-first; state persisted in `localStorage` with JSON backup/restore).

### Existing Key Modules (`src/lib/`)
| File | Current Responsibility |
| :--- | :--- |
| `color-space.ts` | `srgbToLabD50`, `srgbToLabD65` (via Color.js), `rgbToHex`, `hexToRgb`, `getReadableTextColor`. |
| `delta-e.ts` | `deltaE2000` (D50) and `deltaE2000D65` (D65) via Color.js. |
| `image-processing.ts` | Normalized `SelectionRect` sampling, alpha skip, 10% luma trim, coarse RGB bucketing (step 16), median RGB, linear-light von Kries white balance (`computeWhiteBalanceGains`), `SampleQuality` warnings. |
| `palette-index.ts` | Loads immutable `src/data/colors.json` (159 colours, 348 palettes), indexes by hex/name/ID, exact membership filtering (`filterPalettesByColorsAndSize`). |
| `color-matcher.ts` | Nearest dictionary colours via CIEDE2000 (`findClosestColors`), fallback `findNearestColorWithPaletteSize`. |
| `color-harmony.ts` | CIELCH harmony classification, temperature, lightness span, and wearing proportions. |
| `color-grading.ts` | Hue-linear OKLCH conversion, WCAG 2.1 contrast, CIELAB D65 lightness, Anti-Mud heuristic score. |
| `outfits.ts` | 18 garment categories, layering compatibility rules, quick templates, basic palette suggestions. |
| `combo-chooser.ts` | Multi-pin garment photo matching and missing-piece suggestions. |
| `skin-tone.ts` | Monk Skin Tone Scale (MST 1–10) & D65 skin-tone ranking. |
| `storage.ts` | `localStorage` persistence for mode, favorites, recents, slot assignments, wardrobe, saved outfits, skin profile. |
| `types.ts` | Core TypeScript types (`PaletteSize = 2 | 3 | 4`, `OutfitLayer = 1 | 2 | 3 | 4`, etc.). |

### Existing Datasets (`src/data/`)
- `colors.json` (60 KB): 159 unique Sanzo Wada colours, 348 combination IDs (2, 3, and 4 colours). MIT licence (`mattdesl/dictionary-of-colour-combinations`).
- `monk-scale.json` (0.7 KB): Monk Skin Tone Scale MST 1–10 (CC BY 4.0).
- `skin-tone-guides.json` (7.7 KB): 16 undertone/depth style guides.
- `modern-lookbook.json` (16 KB): 28 modern menswear swatches and 30 non-Sanzo curated palettes (kept strictly separate from Sanzo).

---

## 2. Existing Capabilities (Keep Intact)

- On-device rear/front camera capture, flash toggle (when supported), flip camera, gallery fallback.
- Tap/drag region selection with optional neutral-patch white-balance calibration.
- Accurate Color.js `sRGB → Lab D50` and `CIEDE2000` pipeline.
- Local index preserving all 159 Sanzo colours and 348 original combination IDs.
- Neo-Bauhaus UI with pinned 5-tab navigation (`Scan`, `Browse`, `Outfit`, `Saved`, `Closet`), **Modern 30** lookbook toggle, and **Men/Women + Monk skin-tone** dressed mannequin.

---

## 3. Technical Shortcomings Identified

1. **Gamma-encoded luminance in `image-processing.ts`:** Lines 168 & 225 compute `0.2126 * r + 0.7152 * g + 0.0722 * b` on raw gamma-encoded bytes `[0..255]` instead of **linearized sRGB**.
2. **Missing illuminant safety guards in `delta-e.ts`:** No `NaN`/`Infinity` validation or explicit tagged Lab illuminant guard to prevent comparing D50 and D65 values accidentally.
3. **Missing reusable color-science utilities:** No standalone `srgbChannelToLinear`, `srgbToXyzD65`, `xyzToLab`, `rgbToHsl`, `rgbToHsv`, `labToLch`, or `circularHueDistance` functions with neutral-chroma guards.
4. **No published CIEDE2000 reference pair test suite:** Existing tests check identity and symmetry, not standard Sharma/Wu/Dalal (2005) reference pairs.
5. **No multi-frame stability or calibrated qualitative confidence:** `confidenceLabel` in `color-matcher.ts` maps `ΔE` thresholds directly without incorporating `sample_spread`, `nearest_gap`, lighting warnings, or white-balance patch status.
6. **No two-stage approximate palette retrieval:** `palette-index.ts` only performs exact membership lookup; approximate retrieval with explicit `base_distance`, `base_match = exp(-base_distance / τ)`, and provenance tagging is missing.
7. **No multi-garment minimum-cost assignment:** No Hungarian / optimal cost-matrix assignment (`D[i,j] = ΔE00(C_i, P_j)`) handling repeated garment colours, unused palette swatches, or explicit unmatched penalties.
8. **Four-piece coupling in outfit types:** `PaletteSize` (`2 | 3 | 4`) and `OutfitLayer` (`1 | 2 | 3 | 4`) conflate garment count with distinct swatch count. There is no `OutfitPieceCount = 3 | 4 | 5` generator with explicit `wada` vs `generated` vs `user` provenance.
9. **No centralized hybrid recommendation & diversity engine:** No versioned weight config (`recommendation-config.ts`), component-level score breakdown (`S = w1*W + w2*C + w3*H + w4*V + w5*R + w6*U - w7*P`), greedy diversity reranking, or deterministic user-feedback loop.
10. **Missing structured provenance & role-rules metadata files:** `src/data/palette-metadata.json` and `src/data/role-rules.json` do not yet exist.

---

## 4. Proposed Incremental Changes (Zero Breaking Changes)

1. **Color Science Foundation (Phase 2):**
   - Extend `src/lib/color-space.ts` with sRGB linearization, linear luminance, XYZ (D65), XYZ→CIELAB, HSV/HSL, and LCh conversions.
   - Add validation and tagged-Lab illuminant guards in `src/lib/delta-e.ts`.
   - Create `src/lib/color-features.ts` (circular hue distance, neutral guard, harmony feature vectors, contrast/balance scores).
2. **Dataset Provenance & Retrieval (Phase 3):**
   - Create `src/data/palette-metadata.json` and `src/data/role-rules.json`.
   - Extend `src/lib/palette-index.ts` with `PaletteRecord` views preserving `source: "wada"`, original order, ID, and attribution.
   - Extend `src/lib/color-matcher.ts` with two-stage top-K retrieval and `base_match = exp(-base_distance / τ)`.
3. **Outfit Assignment & 3/4/5-Piece Engine (Phase 4):**
   - Add dynamic types (`OutfitPieceCount`, `GarmentRole`, `OutfitPiece`, `PaletteRecord`, `ScoreBreakdown`, `UserFeedbackEvent`) in `src/lib/types.ts` without breaking existing types.
   - Create `src/lib/outfit-assignment.ts` (optimal cost-matrix assignment with unmatched penalties and repeated swatch support).
   - Create `src/lib/outfit-generator.ts` (dynamic 3/4/5-piece generation, repeat-a-neutral strategy, clearly marked `generated` extensions when a 5th distinct colour is requested).
4. **Hybrid Recommendation & Feedback Layer (Phase 5):**
   - Create `src/lib/recommendation-config.ts` (versioned configurable weights).
   - Create `src/lib/palette-ranker.ts` (component scoring + greedy diversity reranker).
   - Create `src/lib/feedback.ts` and storage helpers in `src/lib/storage.ts`.
   - Create `src/lib/recommendation-engine.ts` (unified pipeline + plain-language explanations).
5. **Camera Sampling & Confidence (Phase 6):**
   - Fix linear-RGB luminance calculation in `src/lib/image-processing.ts`.
   - Add multi-frame stability check (`evaluateMultiFrameStability`).
   - Create `src/lib/confidence.ts` (qualitative scan-quality estimates — no fabricated percentages).
6. **Frontend & Documentation (Phases 7–8):**
   - Add a **Color Intelligence Lab** (`3 / 4 / 5 pieces`, live recommendation explanations, score breakdowns, like/dislike feedback, and lock/replace workflow) accessible from `OutfitView` and `PaletteDetailSheet` while keeping all existing screens intact.
   - Write `MATHEMATICAL_ENGINE.md`, `ARCHITECTURE.md`, `RECOMMENDATION_ALGORITHM.md`, `DATA_PROVENANCE.md`, `TESTING.md`, and `IMPLEMENTATION_ROADMAP.md`.

---

## 5. Potential Breaking Changes & Mitigation

- **None expected for existing callers.** All existing exports (`srgbToLabD50`, `deltaE2000`, `sampleRepresentativeColor`, `filterPalettesByColorsAndSize`, `PaletteSize = 2 | 3 | 4`, etc.) remain unchanged in signature and behavior.
- **Luminance fix note:** Fixing `luma` in `image-processing.ts` to use linear RGB shifts internal shadow/overexposed thresholds slightly on mid-tones; thresholds will be calibrated in linear `[0, 1]` space and covered by unit tests covering black, white, mid-grey, shadow, glare, and mixed regions.

---

## 6. Migration Strategy

1. Keep existing `src/lib/*.ts` file locations to avoid churn across 25+ React components and tests.
2. Add pure, zero-DOM mathematical modules directly under `src/lib/` (matching the PDF's recommended module list).
3. Add comprehensive Vitest tests for every new module before integrating UI changes.
4. Wire the new engine cleanly into UI components with memoization so mobile performance stays snappy.
5. Verify with `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run test:e2e`.
