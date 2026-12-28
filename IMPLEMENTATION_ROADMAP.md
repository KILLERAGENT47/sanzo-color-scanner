# Implementation Roadmap

## Completed Phases (Spec v1.0)

- [x] **Phase 1 — Audit:** Full repository & PDF specification review (`IMPLEMENTATION_AUDIT.md`).
- [x] **Phase 2 — Mathematical Foundation:** sRGB linearization, linear luminance, XYZ D65, XYZ→Lab, HSL/HSV, LCh, tagged-Lab CIEDE2000 guards, circular hue distance, Gaussian harmony features (`color-space.ts`, `delta-e.ts`, `color-features.ts`).
- [x] **Phase 3 — Dictionary Retrieval & Provenance:** `palette-metadata.json`, `role-rules.json`, immutable `PaletteRecord` views, two-stage approximate retrieval (`palette-index.ts`, `color-matcher.ts`).
- [x] **Phase 4 — Outfit Assignment & 3/4/5-Piece Engine:** Minimum-cost partial one-to-one assignment (`outfit-assignment.ts`) and dynamic 3/4/5-piece generator (`outfit-generator.ts`) with `repeat_neutral` and `extend_generated` strategies.
- [x] **Phase 5 — Hybrid Recommendation & Feedback Engine:** Versioned weight config (`recommendation-config.ts`), component scoring + explainability + greedy diversity reranker (`palette-ranker.ts`), deterministic local feedback (`feedback.ts`), unified orchestrator (`recommendation-engine.ts`).
- [x] **Phase 6 — Camera Extraction & Qualitative Confidence:** Linear-RGB luminance in `image-processing.ts`, multi-frame stability & qualitative scan confidence in `confidence.ts`.
- [x] **Phase 7 — Frontend Integration:** `IntelligenceStudioPanel.tsx` mounted in `OutfitView.tsx` with 3/4/5-piece selector, strategy toggle, harmony profiles, locked colours, score breakdown, explanations, and like/dislike feedback.
- [x] **Phase 8 — Validation & Documentation:** Full test suite (`math-engine.test.ts`), docs, typecheck, lint, build, and Playwright E2E verification.

## Future Calibration Work

1. Collect repeated smartphone scans under daylight / warm indoor / mixed LEDs to calibrate `confidence.ts` thresholds empirically.
2. Add optional live multi-frame burst capture in `CameraView.tsx` feeding `evaluateMultiFrameStability` directly.
3. Run offline evaluation of user `like`/`dislike` feedback logs (grouped by `configVersion`) before tuning default weights in `recommendation-config.ts`.
