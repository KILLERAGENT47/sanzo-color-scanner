import { loadFeedbackEvents, saveFeedbackEvents } from "./feedback";
import { getColorByHex, getPaletteById } from "./palette-index";
import { isValidUndertone } from "./skin-tone";
import type {
  AppMode,
  RecentScanEntry,
  SavedOutfit,
  SkinToneProfile,
  SlotAssignment,
  UserFeedbackEvent,
  WardrobeItem,
} from "./types";

const MODE_KEY = "sanzo_mode_v1";
const FAVORITES_KEY = "sanzo_favorites_v1";
const RECENTS_KEY = "sanzo_recent_scans_v1";
const SLOTS_KEY = "sanzo_slot_assignments_v1";
const WARDROBE_KEY = "sanzo_wardrobe_v1";
const OUTFITS_KEY = "sanzo_saved_outfits_v1";
const SKIN_PROFILE_KEY = "sanzo_skin_profile_v1";

const MAX_RECENTS = 12;
const MAX_SLOT_RECORDS = 50;
const MAX_WARDROBE_ITEMS = 200;
const MAX_SAVED_OUTFITS = 100;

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

export function loadSavedOutfits(): SavedOutfit[] {
  const saved = readStorage<unknown>(OUTFITS_KEY, []);
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((entry): entry is SavedOutfit => {
      if (!entry || typeof entry !== "object") return false;
      const e = entry as Partial<SavedOutfit>;
      return (
        typeof e.id === "string" &&
        typeof e.paletteId === "number" &&
        Boolean(getPaletteById(e.paletteId)) &&
        Array.isArray(e.slots) &&
        e.slots.length >= 2 &&
        e.slots.every(
          (s) =>
            typeof s.pieceId === "string" &&
            typeof s.label === "string" &&
            typeof s.colorHex === "string" &&
            Boolean(getColorByHex(s.colorHex))
        ) &&
        typeof e.createdAt === "number"
      );
    })
    .slice(0, MAX_SAVED_OUTFITS);
}

export function saveOutfit(
  current: readonly SavedOutfit[],
  outfit: Omit<SavedOutfit, "id" | "createdAt">,
  createdAt = Date.now()
): SavedOutfit[] {
  if (!getPaletteById(outfit.paletteId) || outfit.slots.length < 2) {
    return [...current];
  }
  const allValid = outfit.slots.every((s) => Boolean(getColorByHex(s.colorHex)));
  if (!allValid) return [...current];

  const entry: SavedOutfit = {
    id: `${createdAt}-${Math.random().toString(36).slice(2, 7)}`,
    paletteId: outfit.paletteId,
    ...(outfit.name?.trim() ? { name: outfit.name.trim().slice(0, 48) } : {}),
    slots: outfit.slots.map((s) => ({
      ...s,
      colorHex: s.colorHex.toLowerCase(),
    })),
    createdAt,
  };
  const next = [entry, ...current].slice(0, MAX_SAVED_OUTFITS);
  writeStorage(OUTFITS_KEY, next);
  return next;
}

export function renameSavedOutfit(
  current: readonly SavedOutfit[],
  id: string,
  rawName: string
): SavedOutfit[] {
  const trimmed = rawName.trim().slice(0, 48);
  const next = current.map((item) => {
    if (item.id !== id) return item;
    if (!trimmed) {
      const rest = { ...item };
      delete (rest as { name?: string }).name;
      return rest;
    }
    return { ...item, name: trimmed };
  });
  writeStorage(OUTFITS_KEY, next);
  return next;
}

export function removeSavedOutfit(
  current: readonly SavedOutfit[],
  id: string
): SavedOutfit[] {
  const next = current.filter((item) => item.id !== id);
  writeStorage(OUTFITS_KEY, next);
  return next;
}

function isValidSkinProfile(value: unknown): value is SkinToneProfile {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<SkinToneProfile>;
  return (
    typeof p.mst === "number" &&
    Number.isInteger(p.mst) &&
    p.mst >= 1 &&
    p.mst <= 10 &&
    isValidUndertone(p.undertone) &&
    (p.source === "manual" || p.source === "photo") &&
    typeof p.updatedAt === "number" &&
    Number.isFinite(p.updatedAt) &&
    (p.ita === undefined || (typeof p.ita === "number" && Number.isFinite(p.ita))) &&
    (p.hueAngle === undefined ||
      (typeof p.hueAngle === "number" && Number.isFinite(p.hueAngle)))
  );
}

export function loadSkinProfile(): SkinToneProfile | null {
  const saved = readStorage<unknown>(SKIN_PROFILE_KEY, null);
  return isValidSkinProfile(saved) ? saved : null;
}

export function saveSkinProfile(profile: SkinToneProfile): void {
  if (!isValidSkinProfile(profile)) return;
  writeStorage(SKIN_PROFILE_KEY, profile);
}

export function clearSkinProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SKIN_PROFILE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export interface BackupPayload {
  readonly version: 1;
  readonly exportedAt: string;
  readonly favorites: readonly number[];
  readonly wardrobe: readonly WardrobeItem[];
  readonly outfits: readonly SavedOutfit[];
  readonly skinProfile?: SkinToneProfile | null;
  readonly feedback?: readonly UserFeedbackEvent[];
}

export function exportBackupJson(): string {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    favorites: loadFavorites(),
    wardrobe: loadWardrobeItems(),
    outfits: loadSavedOutfits(),
    skinProfile: loadSkinProfile(),
    feedback: loadFeedbackEvents(),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Validates and restores a local JSON backup into localStorage.
 * Every palette ID, colour HEX, optional skin profile, and feedback event is verified.
 */
export function importBackupJson(raw: string): {
  ok: boolean;
  error?: string;
  favorites?: number[];
  wardrobe?: WardrobeItem[];
  outfits?: SavedOutfit[];
  skinProfile?: SkinToneProfile | null;
  feedback?: UserFeedbackEvent[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Backup file format is invalid." };
  }
  const obj = parsed as Partial<BackupPayload>;
  if (
    !Array.isArray(obj.favorites) &&
    !Array.isArray(obj.wardrobe) &&
    !Array.isArray(obj.outfits) &&
    !isValidSkinProfile(obj.skinProfile) &&
    !Array.isArray(obj.feedback)
  ) {
    return { ok: false, error: "No Sanzo saved data found in this file." };
  }

  const nextFavorites = Array.isArray(obj.favorites)
    ? Array.from(
        new Set(
          obj.favorites.filter(
            (id): id is number =>
              typeof id === "number" &&
              Number.isInteger(id) &&
              Boolean(getPaletteById(id))
          )
        )
      )
    : loadFavorites();

  const nextWardrobe = Array.isArray(obj.wardrobe)
    ? obj.wardrobe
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
        .slice(0, MAX_WARDROBE_ITEMS)
    : loadWardrobeItems();

  const nextOutfits = Array.isArray(obj.outfits)
    ? obj.outfits
        .filter((entry): entry is SavedOutfit => {
          if (!entry || typeof entry !== "object") return false;
          const e = entry as Partial<SavedOutfit>;
          return (
            typeof e.id === "string" &&
            typeof e.paletteId === "number" &&
            Boolean(getPaletteById(e.paletteId)) &&
            Array.isArray(e.slots) &&
            e.slots.length >= 2 &&
            e.slots.every(
              (s) =>
                typeof s.pieceId === "string" &&
                typeof s.label === "string" &&
                typeof s.colorHex === "string" &&
                Boolean(getColorByHex(s.colorHex))
            ) &&
            typeof e.createdAt === "number"
          );
        })
        .slice(0, MAX_SAVED_OUTFITS)
    : loadSavedOutfits();

  const nextSkinProfile =
    obj.skinProfile === null
      ? null
      : isValidSkinProfile(obj.skinProfile)
        ? obj.skinProfile
        : loadSkinProfile();

  const nextFeedback = Array.isArray(obj.feedback)
    ? obj.feedback.filter((entry): entry is UserFeedbackEvent => {
        if (!entry || typeof entry !== "object") return false;
        const e = entry as Partial<UserFeedbackEvent>;
        return (
          typeof e.id === "string" &&
          typeof e.action === "string" &&
          typeof e.paletteId === "string" &&
          typeof e.configVersion === "string" &&
          typeof e.timestamp === "number"
        );
      })
    : loadFeedbackEvents();

  writeStorage(FAVORITES_KEY, nextFavorites);
  writeStorage(WARDROBE_KEY, nextWardrobe);
  writeStorage(OUTFITS_KEY, nextOutfits);
  if (nextSkinProfile) {
    writeStorage(SKIN_PROFILE_KEY, nextSkinProfile);
  } else if (obj.skinProfile === null) {
    clearSkinProfile();
  }
  if (Array.isArray(obj.feedback)) {
    saveFeedbackEvents(nextFeedback);
  }

  return {
    ok: true,
    favorites: nextFavorites,
    wardrobe: nextWardrobe,
    outfits: nextOutfits,
    skinProfile: nextSkinProfile,
    feedback: nextFeedback,
  };
}
