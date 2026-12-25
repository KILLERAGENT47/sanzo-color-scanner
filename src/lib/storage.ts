import { getColorByHex, getPaletteById } from "./palette-index";
import type {
  AppMode,
  RecentScanEntry,
  SlotAssignment,
  WardrobeItem,
} from "./types";

const MODE_KEY = "sanzo_mode_v1";
const FAVORITES_KEY = "sanzo_favorites_v1";
const RECENTS_KEY = "sanzo_recent_scans_v1";
const SLOTS_KEY = "sanzo_slot_assignments_v1";
const WARDROBE_KEY = "sanzo_wardrobe_v1";

const MAX_RECENTS = 12;
const MAX_SLOT_RECORDS = 50;
const MAX_WARDROBE_ITEMS = 200;

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private browsing errors so app stays usable
  }
}

export function loadAppMode(): AppMode {
  const saved = readStorage<string>(MODE_KEY, "wardrobe");
  return saved === "home" ? "home" : "wardrobe";
}

export function saveAppMode(mode: AppMode): void {
  writeStorage(MODE_KEY, mode);
}

export function loadFavorites(): number[] {
  const saved = readStorage<unknown>(FAVORITES_KEY, []);
  if (!Array.isArray(saved)) return [];
  return Array.from(
    new Set(
      saved.filter(
        (id): id is number =>
          typeof id === "number" &&
          Number.isInteger(id) &&
          Boolean(getPaletteById(id))
      )
    )
  );
}

export function toggleFavoriteId(
  current: readonly number[],
  id: number
): number[] {
  if (!getPaletteById(id)) return [...current];
  const exists = current.includes(id);
  const next = exists ? current.filter((item) => item !== id) : [id, ...current];
  writeStorage(FAVORITES_KEY, next);
  return next;
}

export function loadRecentScans(): RecentScanEntry[] {
  const saved = readStorage<unknown>(RECENTS_KEY, []);
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((entry): entry is RecentScanEntry => {
      if (!entry || typeof entry !== "object") return false;
      const e = entry as Partial<RecentScanEntry>;
      return (
        typeof e.hex === "string" &&
        typeof e.name === "string" &&
        (e.mode === "wardrobe" || e.mode === "home") &&
        typeof e.timestamp === "number" &&
        Boolean(getColorByHex(e.hex))
      );
    })
    .slice(0, MAX_RECENTS);
}

export function addRecentScan(
  current: readonly RecentScanEntry[],
  entry: Omit<RecentScanEntry, "timestamp">,
  timestamp = Date.now()
): RecentScanEntry[] {
  const normalizedHex = entry.hex.toLowerCase();
  const deduped = current.filter(
    (item) =>
      !(item.hex.toLowerCase() === normalizedHex && item.mode === entry.mode)
  );
  const next: RecentScanEntry[] = [
    {
      hex: normalizedHex,
      name: entry.name,
      mode: entry.mode,
      tag: entry.tag,
      timestamp,
    },
    ...deduped,
  ].slice(0, MAX_RECENTS);
  writeStorage(RECENTS_KEY, next);
  return next;
}

export function clearRecentScans(): void {
  writeStorage(RECENTS_KEY, []);
}

export function loadSlotAssignments(): Record<number, SlotAssignment> {
  const saved = readStorage<unknown>(SLOTS_KEY, {});
  if (!saved || typeof saved !== "object") return {};
  return saved as Record<number, SlotAssignment>;
}

export function saveSlotAssignment(
  current: Record<number, SlotAssignment>,
  paletteId: number,
  assignment: SlotAssignment
): Record<number, SlotAssignment> {
  const next: Record<number, SlotAssignment> = {
    ...current,
    [paletteId]: assignment,
  };
  const keys = Object.keys(next);
  if (keys.length > MAX_SLOT_RECORDS) {
    delete next[Number(keys[0])];
  }
  writeStorage(SLOTS_KEY, next);
  return next;
}

export function loadWardrobeItems(): WardrobeItem[] {
  const saved = readStorage<unknown>(WARDROBE_KEY, []);
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((entry): entry is WardrobeItem => {
      if (!entry || typeof entry !== "object") return false;
      const e = entry as Partial<WardrobeItem>;
      return (
        typeof e.id === "string" &&
        typeof e.label === "string" &&
        typeof e.colorHex === "string" &&
        typeof e.colorName === "string" &&
        typeof e.createdAt === "number" &&
        Boolean(getColorByHex(e.colorHex))
      );
    })
    .slice(0, MAX_WARDROBE_ITEMS);
}

export function addWardrobeItem(
  current: readonly WardrobeItem[],
  item: { label: string; colorHex: string; tag?: string },
  createdAt = Date.now()
): WardrobeItem[] {
  const cleanLabel = item.label.trim().slice(0, 60);
  const color = getColorByHex(item.colorHex);
  if (!cleanLabel || !color) return [...current];

  const newEntry: WardrobeItem = {
    id: `${createdAt}-${Math.random().toString(36).slice(2, 7)}`,
    label: cleanLabel,
    colorHex: color.hex,
    colorName: color.name,
    tag: item.tag,
    createdAt,
  };
  const next = [newEntry, ...current].slice(0, MAX_WARDROBE_ITEMS);
  writeStorage(WARDROBE_KEY, next);
  return next;
}

export function removeWardrobeItem(
  current: readonly WardrobeItem[],
  id: string
): WardrobeItem[] {
  const next = current.filter((item) => item.id !== id);
  writeStorage(WARDROBE_KEY, next);
  return next;
}
