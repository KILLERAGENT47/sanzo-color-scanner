# Data Provenance & Licences

| Dataset | File | Source / Attribution | Licence | Mutability |
| :--- | :--- | :--- | :--- | :--- |
| **Sanzo Wada Dictionary** | `src/data/colors.json` | [mattdesl/dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) (159 colours, 348 palettes) | MIT (© 2020 Matt DesLauriers) | Strictly immutable |
| **Provenance Registry** | `src/data/palette-metadata.json` | Internal metadata defining `wada`, `generated`, and `user` source tags | Project MIT | Editable |
| **Garment Role Rules** | `src/data/role-rules.json` | Editable visual-area weights & default 3/4/5-piece blueprints | Project MIT | Editable |
| **Monk Skin Tone Scale** | `src/data/monk-scale.json` | Google / Ellis Monk (2019), `skintone.google` | CC BY 4.0 | Strictly immutable |
| **Skin Tone Guides** | `src/data/skin-tone-guides.json` | Colorimetry & styling research references (see `ATTRIBUTION.md`) | App-curated | Editable |
| **Modern 30 Lookbook** | `src/data/modern-lookbook.json` | Non-Sanzo curated menswear palettes (28 swatches, 30 combos) | App-curated | Separate from Wada |

**Core Authenticity Rule:** Generated extensions beyond an original 2-, 3-, or 4-colour Wada palette are **always** marked `source: "generated"` and labelled `"App-generated extension"` in the UI.
