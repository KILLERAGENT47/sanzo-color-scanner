# Recommendation Algorithm & Outfit Intelligence

## 1. Hybrid Scoring Model (`src/lib/palette-ranker.ts`)

Every candidate outfit recommendation is scored on a normalized `[0, 1]` scale using versioned weights stored in `src/lib/recommendation-config.ts` (`RECOMMENDATION_CONFIG_VERSION = "1.0.0"`):

```
S = w1·W + w2·C + w3·H + w4·V + w5·R + w6·U - w7·P
```

| Term | Field | Default Weight | Meaning |
| :--- | :--- | :--- | :--- |
| `W` | `paletteMatch` | `0.28` | Perceptual closeness to an original Wada palette (`exp(-d/τ)` or multi-garment assignment match) |
| `C` | `harmonyFeatures` | `0.16` | Overall Gaussian harmony score |
| `H` | `hueCompatibility` | `0.10` | Circular hue distance fit (neutral-guarded) |
| `V` | `lightnessChromaBalance` | `0.16` | Lightness and chroma separation balance |
| `R` | `roleAreaBalance` | `0.12` | Calm anchors on large-area roles (`outerwear`, `trousers`) |
| `U` | `userPreference` | `0.18` | Deterministic local feedback score (baseline `0.5`) |
| `P` | `mismatchPenalties` | `-0.24` | Penalty for unmatched garments, generated extensions, or explicit dislikes |

## 2. Two-Stage Retrieval (`src/lib/color-matcher.ts`)

1. **Stage A:** Retrieve top-K nearest Wada dictionary colours by CIEDE2000 (Lab D50), keeping exact confirmed choice when available.
2. **Stage B:** Fetch all original Wada palettes containing each candidate and score with `base_match = exp(-base_distance / τ)`.

## 3. Multi-Garment Assignment (`src/lib/outfit-assignment.ts`)

Constructs cost matrix `D[i, j] = CIEDE2000(garment_i, palette_j)` and computes an exact minimum-cost one-to-one partial assignment:
- Leaves garments unmatched with explicit penalty when `n > m` or `D[i, j] > maxAcceptableDeltaE`.
- Surfaces unused palette swatches as missing-piece suggestions.

## 4. Dynamic 3-, 4-, and 5-Piece Generation (`src/lib/outfit-generator.ts`)

Separates **garment count** (`3 | 4 | 5`) from **unique colour count** (`2 | 3 | 4 | generated 5`):
- **`repeat_neutral` (default):** Reuses a grounded low-chroma Wada swatch across supporting roles (e.g., footwear + bag) while keeping `source: "wada"`.
- **`extend_generated`:** Appends 1 neutral bridge swatch marked `source: "generated"` (`"App-generated extension"`), never claiming it is an original Wada palette.

## 5. Diversity Reranking & Feedback

- **Greedy Diversity Reranker (`diversityRerank`)** balances score quality against average pairwise CIEDE2000 distance across selected top results (`diversityWeight = 0.22`, `minQualityThreshold = 0.35`).
- **Feedback (`src/lib/feedback.ts`)** records `like`, `dislike`, `save`, `select`, and `reject_color` locally with `configVersion` — no premature ML.
