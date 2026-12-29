import { getAllColors } from "./palette-index";
import type { SanzoColor } from "./types";

function getHueAndChroma(color: SanzoColor): { L: number; C: number; H: number } {
  const [L, a, b] = color.labD50;
  const C = Math.hypot(a, b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L, C, H };
}

function inHueRange(H: number, min: number, max: number): boolean {
  if (min <= max) return H >= min && H <= max;
  return H >= min || H <= max;
}

type ColorPredicate = (color: SanzoColor, L: number, C: number, H: number) => boolean;

const KEYWORD_RULES: Record<string, ColorPredicate> = {
  red: (c, L, C, H) =>
    c.name.toLowerCase().includes("red") ||
    c.name.toLowerCase().includes("carmine") ||
    c.name.toLowerCase().includes("scarlet") ||
    c.name.toLowerCase().includes("crimson") ||
    (C > 28 && L > 22 && L < 75 && inHueRange(H, 5, 42)),
  maroon: (c, L, C, H) =>
    c.name.toLowerCase().includes("maroon") ||
    c.name.toLowerCase().includes("madder") ||
    c.name.toLowerCase().includes("vandyke") ||
    (C > 18 && L < 45 && inHueRange(H, 345, 38)),
  burgundy: (c, L, C, H) => KEYWORD_RULES.maroon(c, L, C, H),
  pink: (c, L, C, H) =>
    c.name.toLowerCase().includes("pink") ||
    c.name.toLowerCase().includes("rose") ||
    (L >= 62 && C >= 12 && inHueRange(H, 330, 35)),
  orange: (c, L, C, H) =>
    c.name.toLowerCase().includes("orange") ||
    c.name.toLowerCase().includes("vermilion") ||
    c.name.toLowerCase().includes("salmon") ||
    (C > 32 && L > 45 && inHueRange(H, 38, 72)),
  peach: (c, L, C, H) =>
    c.name.toLowerCase().includes("peach") ||
    c.name.toLowerCase().includes("seashell") ||
    c.name.toLowerCase().includes("salmon") ||
    (L >= 70 && C >= 14 && inHueRange(H, 28, 72)),
  coral: (c, L, C, H) =>
    c.name.toLowerCase().includes("coral") ||
    c.name.toLowerCase().includes("grenadine") ||
    (L >= 55 && C >= 30 && inHueRange(H, 20, 50)),
  yellow: (c, L, C, H) =>
    c.name.toLowerCase().includes("yellow") ||
    c.name.toLowerCase().includes("lemon") ||
    c.name.toLowerCase().includes("gold") ||
    (C > 28 && L > 65 && inHueRange(H, 72, 112)),
  gold: (c, L, C, H) =>
    c.name.toLowerCase().includes("gold") ||
    c.name.toLowerCase().includes("ocher") ||
    c.name.toLowerCase().includes("ochre") ||
    c.name.toLowerCase().includes("yellow orange") ||
    (C > 28 && L >= 55 && L <= 85 && inHueRange(H, 60, 96)),
  mustard: (c, L, C, H) => KEYWORD_RULES.gold(c, L, C, H),
  brown: (c, L, C, H) =>
    c.name.toLowerCase().includes("brown") ||
    c.name.toLowerCase().includes("umber") ||
    c.name.toLowerCase().includes("sienna") ||
    c.name.toLowerCase().includes("sepia") ||
    c.name.toLowerCase().includes("cinnamon") ||
    (L >= 18 && L <= 58 && C >= 12 && inHueRange(H, 32, 85)),
  tan: (c, L, C, H) =>
    c.name.toLowerCase().includes("tan") ||
    c.name.toLowerCase().includes("buff") ||
    c.name.toLowerCase().includes("fawn") ||
    c.name.toLowerCase().includes("isabella") ||
    (L >= 55 && L <= 84 && C >= 10 && C <= 38 && inHueRange(H, 48, 92)),
  beige: (c, L, C, H) => KEYWORD_RULES.tan(c, L, C, H),
  khaki: (c, L, C, H) =>
    c.name.toLowerCase().includes("citrine") ||
    c.name.toLowerCase().includes("khaki") ||
    c.name.toLowerCase().includes("olive") ||
    (L >= 45 && L <= 78 && C >= 10 && C <= 34 && inHueRange(H, 75, 118)),
  cream: (c, L, C, H) =>
    c.name.toLowerCase().includes("ivory") ||
    c.name.toLowerCase().includes("cream") ||
    c.name.toLowerCase().includes("pale lemon") ||
    c.name.toLowerCase().includes("sulpher") ||
    (L >= 82 && C >= 6 && C <= 32 && inHueRange(H, 65, 110)),
  green: (c, L, C, H) =>
    c.name.toLowerCase().includes("green") ||
    (C >= 12 && inHueRange(H, 112, 185)),
  olive: (c, L, C, H) =>
    c.name.toLowerCase().includes("olive") ||
    c.name.toLowerCase().includes("citrine") ||
    c.name.toLowerCase().includes("krongbergs") ||
    (L >= 30 && L <= 65 && C >= 10 && C <= 36 && inHueRange(H, 92, 145)),
  mint: (c, L, C, H) =>
    c.name.toLowerCase().includes("glaucous green") ||
    c.name.toLowerCase().includes("turquoise green") ||
    c.name.toLowerCase().includes("sea green") ||
    (L >= 68 && C >= 8 && inHueRange(H, 138, 195)),
  sage: (c, L, C, H) => KEYWORD_RULES.mint(c, L, C, H),
  teal: (c, L, C, H) =>
    c.name.toLowerCase().includes("green blue") ||
    c.name.toLowerCase().includes("cerulian") ||
    c.name.toLowerCase().includes("benzol") ||
    c.name.toLowerCase().includes("calamine") ||
    (C >= 18 && inHueRange(H, 172, 222)),
  blue: (c, L, C, H) =>
    c.name.toLowerCase().includes("blue") ||
    c.name.toLowerCase().includes("indigo") ||
    c.name.toLowerCase().includes("slate") ||
    (C >= 10 && inHueRange(H, 200, 282)),
  navy: (c, L, C, H) =>
    c.name.toLowerCase().includes("indigo") ||
    c.name.toLowerCase().includes("deep lyons") ||
    c.name.toLowerCase().includes("dark tyrian") ||
    c.name.toLowerCase().includes("vandar poel") ||
    (L <= 38 && inHueRange(H, 210, 290)),
  indigo: (c, L, C, H) => KEYWORD_RULES.navy(c, L, C, H),
  purple: (c, L, C, H) =>
    c.name.toLowerCase().includes("purple") ||
    c.name.toLowerCase().includes("violet") ||
    c.name.toLowerCase().includes("mauve") ||
    c.name.toLowerCase().includes("lilac") ||
    (C >= 10 && inHueRange(H, 280, 345)),
  violet: (c, L, C, H) => KEYWORD_RULES.purple(c, L, C, H),
  lavender: (c, L, C, H) =>
    c.name.toLowerCase().includes("lavender") ||
    c.name.toLowerCase().includes("lilac") ||
    (L >= 62 && inHueRange(H, 275, 345)),
  white: (c, L, C) =>
    c.name.toLowerCase().includes("white") || (L >= 88 && C <= 12),
  black: (c, L) =>
    c.name.toLowerCase().includes("black") || L <= 18,
  grey: (c, L, C) =>
    c.name.toLowerCase().includes("gray") ||
    c.name.toLowerCase().includes("slate") ||
    c.name.toLowerCase().includes("neutral") ||
    (C <= 12 && L > 18 && L < 88),
  gray: (c, L, C, H) => KEYWORD_RULES.grey(c, L, C, H),
  charcoal: (c, L, C) =>
    c.name.toLowerCase().includes("slate") ||
    c.name.toLowerCase().includes("black") ||
    (L >= 12 && L <= 38 && C <= 14),
  slate: (c, L, C, H) =>
    c.name.toLowerCase().includes("slate") || KEYWORD_RULES.charcoal(c, L, C, H),
};

/**
 * Searches Sanzo Wada's 159 dictionary colours by:
 * 1. Exact/partial HEX code
 * 2. Exact/partial dictionary name
 * 3. Everyday plain colour words (e.g. "red", "navy", "olive", "cream", "beige", "grey")
 * Always returns authentic colours from src/data/colors.json.
 */
export function searchSanzoColorsSmart(query: string): readonly SanzoColor[] {
  const all = getAllColors();
  const q = query.trim().toLowerCase();
  if (!q) return all;

  const normalizedHex = q.startsWith("#") ? q : `#${q}`;
  const isHexLike = /^#?[0-9a-f]{3,6}$/i.test(q);
  if (isHexLike) {
    const hexMatches = all.filter(
      (c) => c.hex.includes(q) || c.hex === normalizedHex
    );
    if (hexMatches.length > 0) return hexMatches;
  }

  const rule = KEYWORD_RULES[q];
  const literalMatches = all.filter((c) => c.name.toLowerCase().includes(q));
  const seen = new Set(literalMatches.map((c) => c.hex));

  if (!rule) return literalMatches;

  const semanticMatches = all.filter((c) => {
    if (seen.has(c.hex)) return false;
    const { L, C, H } = getHueAndChroma(c);
    return rule(c, L, C, H);
  });

  // Sort literal name hits first, then semantic matches by combination count descending
  semanticMatches.sort((a, b) => b.combinations.length - a.combinations.length);
  return [...literalMatches, ...semanticMatches];
}

export const POPULAR_COLOR_WORDS = [
  "White",
  "Black",
  "Red",
  "Navy",
  "Blue",
  "Green",
  "Olive",
  "Cream",
  "Beige",
  "Brown",
  "Pink",
  "Yellow",
  "Grey",
] as const;
