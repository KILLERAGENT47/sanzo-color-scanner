# System Architecture

One Drip (Sanzo Color Scanner) is a **frontend-only, offline-first Next.js PWA** wrapped in a Capacitor Android APK.

## Layered Architecture

| Layer | Modules |
| :--- | :--- |
| **A. Camera & Image Processing** | `CameraView.tsx`, `RegionSelector.tsx`, `src/lib/camera.ts`, `src/lib/image-processing.ts` |
| **B. Color Extraction & Confidence** | `sampleRepresentativeColor` (linear-RGB luminance, coarse bucketing, median), `src/lib/confidence.ts` |
| **C. Color Science** | `src/lib/color-space.ts`, `src/lib/delta-e.ts`, `src/lib/color-features.ts`, `src/lib/color-grading.ts`, `src/lib/color-harmony.ts` |
| **D. Wada Dictionary & Data** | `src/data/colors.json`, `palette-metadata.json`, `role-rules.json`, `modern-lookbook.json`, `monk-scale.json`, `skin-tone-guides.json`, `src/lib/palette-index.ts` |
| **E. Palette Retrieval & Ranking** | `src/lib/color-matcher.ts`, `src/lib/palette-ranker.ts`, `src/lib/recommendation-config.ts` |
| **F. Outfit Assignment & Generation** | `src/lib/outfit-assignment.ts`, `src/lib/outfit-generator.ts`, `src/lib/outfits.ts`, `src/lib/combo-chooser.ts` |
| **G. Recommendation Orchestrator** | `src/lib/recommendation-engine.ts` |
| **H. User Feedback & Persistence** | `src/lib/feedback.ts`, `src/lib/storage.ts` (`localStorage` + JSON backup/restore) |
| **I. Presentation (Neo-Bauhaus UI)** | `SanzoApp.tsx`, `BottomNav.tsx`, `BrowseView.tsx`, `ModernLookbookSection.tsx`, `OutfitView.tsx`, `OutfitMannequin.tsx`, `IntelligenceStudioPanel.tsx`, `PaletteDetailSheet.tsx`, `SkinToneSheet.tsx`, `WardrobeView.tsx` |

All mathematical modules under `src/lib/` are pure, deterministic TypeScript functions with zero DOM/React dependencies and can run directly in Vitest without a browser or camera.
