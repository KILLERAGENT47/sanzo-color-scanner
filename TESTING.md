# Testing & Validation Guide

## Commands

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm test            # Vitest unit tests (11 suites)
npm run build       # Next.js static export (out/)
npm run test:e2e    # Playwright mobile Chromium tests (390×844)
```

## Unit Test Coverage (`tests/unit/`)

- `color-engine.test.ts` — Core dataset integrity (159 colours, 348 palettes), matching, filtering.
- `math-engine.test.ts` — Spec v1.0 sRGB linearization, linear luminance, XYZ D65, XYZ→Lab, HSL/HSV, LCh, **Sharma/Wu/Dalal (2005) CIEDE2000 reference pairs**, illuminant mismatch guard, circular hue distance, neutral guard, harmony profiles, two-stage retrieval, multi-garment assignment, 3/4/5-piece outfit generation (`repeat_neutral` vs `extend_generated`), hybrid ranking & dislike feedback, linear-luma shadow detection, qualitative confidence, and multi-frame stability.
- `modern-lookbook.test.ts` — 28 modern swatches, TAC% ≤ 300%, 30 palettes, OKLCH & Anti-Mud scoring.
- `color-harmony.test.ts`, `outfit.test.ts`, `combo-chooser.test.ts`, `skin-tone.test.ts`, `camera.test.ts`, `phase1.test.ts`, `phase2.test.ts`, `themes-entitlements.test.ts`.
