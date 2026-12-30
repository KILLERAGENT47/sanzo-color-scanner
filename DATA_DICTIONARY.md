# Data Dictionary & Provenance

Datasets are strictly separated by source and never silently mixed or mutated.

| File | Records | Illuminant | Purpose |
| --- | --- | --- | --- |
| `src/data/colors.json` | 159 colours, 348 palettes (sizes 2, 3, 4) | D50 (computed via `srgbToLabD50`) | Original *A Dictionary of Color Combinations* (Sanzo Wada, 1933–1934), imported from `mattdesl/dictionary-of-colour-combinations` |
| `src/data/modern-colors.json` | 66 colours | D50 & OKLCH | Post-1934 synthetic pigments & everyday clothing neutrals filling Sanzo's lightness gaps (`source: "modern"`) |
| `src/data/modern-lookbook.json` | 28 swatches, 30 palettes | D65 & OKLCH | Non-Sanzo contemporary menswear lookbook (`source: "lookbook"`) |
| `src/data/monk-scale.json` | 10 tones (`MST 1–10`) | D65 | Monk Skin Tone reference anchors |
| `src/data/skin-tone-guides.json` | Depth × undertone guides | — | Brightening & contrast colour recommendations |
| `src/data/palette-metadata.json` | Provenance metadata | — | Dataset attribution & version records |
| `src/data/role-rules.json` | 6 roles, 2/3/4/5 blueprints | — | Visual area weights, neutral-anchor preference, repeat order |

## Provenance rules
- Digital HEX values are approximations of historical printed swatches, not laboratory-grade pigment measurements.
- Generated extensions and theory palettes are always tagged `source: "generated"` or `source: "theory"`, never presented as original Wada plates.
- Cloud PostgreSQL migration DDL, OpenAPI 3.1 contract, and idempotent SQL seed generator live under `docs/v2/` (`0001_init.sql`, `openapi.yaml`, `seed_generator.mjs`, `seed.sql`).
