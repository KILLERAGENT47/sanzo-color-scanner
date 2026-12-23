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
