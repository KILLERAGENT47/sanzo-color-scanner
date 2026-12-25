export type ThemeId = "washi" | "indigo" | "celadon" | "terracotta";

export interface SanzoTheme {
  readonly id: ThemeId;
  readonly name: string;
  readonly plateHint: string;
  readonly paper: string;
  readonly paperDeep: string;
  readonly ink: string;
  readonly accent: string;
}

/**
 * Curated archival paper themes inspired by authentic Sanzo Wada palette harmonies.
 * All ink/paper combinations maintain >11:1 WCAG contrast for crisp daily readability.
 */
export const SANZO_THEMES: readonly SanzoTheme[] = [
  {
    id: "washi",
    name: "Washi & Sumi",
    plateHint: "No. 137 · Etruscan Red",
    paper: "#f6f4ef",
    paperDeep: "#edeae2",
    ink: "#181816",
    accent: "#c55347",
  },
  {
    id: "indigo",
    name: "Indigo & Cream",
    plateHint: "No. 126 · Deep Lyons Blue",
    paper: "#f5f2e9",
    paperDeep: "#e9e4d5",
    ink: "#142b47",
    accent: "#1c4286",
  },
  {
    id: "celadon",
    name: "Celadon & Ink",
    plateHint: "No. 137 · Pistachio Green",
    paper: "#f1f4ef",
    paperDeep: "#e3e9e0",
    ink: "#1c2b24",
    accent: "#4a705f",
  },
  {
    id: "terracotta",
    name: "Terracotta & Linen",
    plateHint: "No. 275 · Madder Brown",
    paper: "#f7f1ea",
    paperDeep: "#ece2d6",
    ink: "#2e1e1a",
    accent: "#a84a3b",
  },
];

const THEME_STORAGE_KEY = "sanzo_theme_v1";

export function isThemeId(value: unknown): value is ThemeId {
  return (
    value === "washi" ||
    value === "indigo" ||
    value === "celadon" ||
    value === "terracotta"
  );
}

export function getThemeById(id: ThemeId): SanzoTheme {
  return SANZO_THEMES.find((t) => t.id === id) ?? SANZO_THEMES[0];
}

export function loadSavedTheme(): ThemeId {
  if (typeof window === "undefined") return "washi";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(raw) ? raw : "washi";
  } catch {
    return "washi";
  }
}

export function applyTheme(themeId: ThemeId): void {
  if (typeof document === "undefined") return;
  const theme = getThemeById(themeId);
  document.documentElement.setAttribute("data-theme", theme.id);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme.paper);
  }
}

export function saveAndApplyTheme(themeId: ThemeId): void {
  applyTheme(themeId);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore private browsing / quota errors
  }
}
