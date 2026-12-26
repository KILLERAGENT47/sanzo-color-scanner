# Attribution & Licence

## Primary Colour Combination Dataset

Sanzo Color Scanner embeds `src/data/colors.json` from Matt DesLauriers'
open-source repository:

- Repository: https://github.com/mattdesl/dictionary-of-colour-combinations
- Reference web app: https://www.dictionaryofcolorcombinations.com/
- Original historical work: Sanzo Wada, *A Dictionary of Color Combinations* (*Haishoku Soukan*)

### Dataset Licence

The MIT License (MIT)
Copyright (c) 2020 Matt DesLauriers

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE
OR OTHER DEALINGS IN THE SOFTWARE.

## Notes

- This application does **not** scrape the reference website at runtime.
- All 159 colours and 348 combination IDs are indexed locally from the bundled
  `src/data/colors.json` file (58.8 KB).
- Combination IDs and colour names are preserved exactly as published in the
  source dataset.

## Skin Tone Scale & Research References

### Monk Skin Tone (MST) Scale (`src/data/monk-scale.json`)

- Source: https://skintone.google/get-started
- Citation: Monk, Ellis. "Monk Skin Tone Scale," 2019 (developed in partnership with Google).
- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0) —
  https://creativecommons.org/licenses/by/4.0/

### Colourimetry Formulas & Styling References

- Individual Typology Angle (ITA°): Chardon, A., Cretois, I., & Hourseau, C. (1991);
  Del Bino, S., & Bernerd, F. (2013) (CIE D65 `L*`, `b*`).
- 2D skin lightness & hue angle (`L*`, `h*`): Thong, W., Joniak, P., & Xiang, A. (2023),
  *Beyond Skin Tone: A Multidimensional Measure of Apparent Skin Color*, ICCV 2023
  (https://github.com/SonyResearch/apparent_skincolor, Apache-2.0).
- Perceptual clothing colour studies: Perrett, D. I., & Sprengelmeyer, R. (2021),
  *i-Perception* (PMC8597069, CC BY 4.0); Indian adult skin colorimetry clusters:
  *J. Indian Prosthodontic Society* (2024, PMC11614129).
- Styling guides in `src/data/skin-tone-guides.json` are separate everyday colour-science
  recommendations and never alter or fabricate Sanzo Wada's 348 authentic combinations.

