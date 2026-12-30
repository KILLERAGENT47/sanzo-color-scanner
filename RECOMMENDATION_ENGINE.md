# Recommendation Engine & Reference Repo Mapping

## Core modules
- `src/lib/recommendation-engine.ts`: Orchestrates two-stage exact + approximate Wada retrieval, multi-garment minimum-cost assignment (`outfit-assignment.ts`), dynamic **2 / 3 / 4 / 5-piece** outfit generation (`outfit-generator.ts`), hybrid scoring (`palette-ranker.ts`), and greedy diversity reranking.
- `src/lib/outfit-compatibility.ts`: Deterministic standalone evaluator returning a `0..100` score, verdict (`Monochrome cohesive`, `Well-balanced`, `Bold contrast`, `Pattern conflict`), `avgDeltaE` (CIEDE2000), `lightnessSpan`, warm/cool balance, pattern-conflict check, and plain-English reasons.
- `src/lib/color-theory-generator.ts`: 6-stage OKLCH theory generator for modern neutral-bridged outfits (`White`, `Black`, etc.) strictly separated from original Wada records (`source: "theory"`).
- `src/lib/palette-export.ts`: Pure CSS custom properties, Tailwind config, and SVG swatch-strip exporters.
- `src/lib/recommendation-config.ts`: Centralized versioned weights (`v1.0.0`):
  `S = 0.28*W + 0.16*C + 0.10*H + 0.16*V + 0.12*R + 0.18*U - 0.24*P`.

## Phase 1 — Verified Reference Repository Mapping

| Repo | Source inspected | Adopted idea in this codebase | What we intentionally did NOT copy |
| --- | --- | --- | --- |
| `pedromussi1/PaletteGen` | `index.html` (k-means & harmony modes) | Multi-colour k-means extraction (upgraded to deterministic K-means++), **Tetradic** harmony, CSS/Tailwind/SVG exporters (`palette-export.ts`) | Random centroid init (`Math.random()`), standalone HTML shell |
| `Afsheen21/StyleSence` | `App.py` | Quick monochrome / balanced / bold outfit verdict & multi-piece preview (`outfit-compatibility.ts`) | Raw Euclidean RGB distance scoring, Streamlit server runtime |
| `hanzel1698/dress-inventory` | `Matching.kt` | Neutral-first anchoring, tone-on-tone lightness separation (`ΔL* >= 18`), pattern collision guard, plain-English pairing reasons | Kotlin/Android-only database layer |
| `acorn266/Aurora` | `src/lib/colorTheory.ts`, `faceAnalysis.ts` | Pure deterministic warm/cool/contrast rationale & editorial tone | MediaPipe CDN face-landmark dependency (heavyweight for offline APK) |
| `iamgrevis/wardrobe-matcher` | `colorAnalyzer.js`, `outfitMatcher.js` | Neutral shoe/accessory fallback & category-based matching | `opencv4nodejs` native server dependency |
| `daniel-mehta/FitCheck.AI` | Repo structure (`Closet/`, VLM notes) | Cloud v2 architecture inspiration (auto-tagging & embeddings queued async in `docs/v2/`) | Heavy CLIP/Qwen/LangChain/MongoDB stack in client PWA |
| `NeousAxis/color-palette-generator` | `src/lib/colorUtils.ts` | Clean harmony-step structure & contrast foreground helper | Random-only palette generation |
