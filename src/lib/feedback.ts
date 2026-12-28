import type { FeedbackAction, OutfitPieceCount, UserFeedbackEvent } from "./types";

/**
 * Deterministic user feedback layer (Spec v1.0 §10).
 * Stores explicit events locally without premature ML.
 */

const FEEDBACK_KEY = "sanzo_feedback_v1";
const MAX_EVENTS = 300;

export function loadFeedbackEvents(): UserFeedbackEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FEEDBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UserFeedbackEvent[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedbackEvents(events: readonly UserFeedbackEvent[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      FEEDBACK_KEY,
      JSON.stringify(events.slice(0, MAX_EVENTS))
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function recordFeedbackEvent(
  current: readonly UserFeedbackEvent[],
  input: {
    action: FeedbackAction;
    paletteId: string;
    sourcePaletteId?: number;
    colorHex?: string;
    pieceCount?: OutfitPieceCount;
    configVersion: string;
  }
): UserFeedbackEvent[] {
  const event: UserFeedbackEvent = {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action: input.action,
    paletteId: input.paletteId,
    sourcePaletteId: input.sourcePaletteId,
    colorHex: input.colorHex?.toLowerCase(),
    pieceCount: input.pieceCount,
    configVersion: input.configVersion,
    timestamp: Date.now(),
  };
  const next = [event, ...current].slice(0, MAX_EVENTS);
  saveFeedbackEvents(next);
  return next;
}

/**
 * Computes a deterministic user preference score U in [0, 1] for a palette.
 * Neutral baseline = 0.5 when no feedback exists.
 */
export function computeUserPreferenceScore(
  paletteId: string,
  sourcePaletteId: number | undefined,
  paletteHexes: readonly string[],
  events: readonly UserFeedbackEvent[]
): { readonly score: number; readonly explicitDislike: boolean } {
  if (events.length === 0) return { score: 0.5, explicitDislike: false };

  let delta = 0;
  let explicitDislike = false;
  const hexSet = new Set(paletteHexes.map((h) => h.toLowerCase()));

  for (const e of events) {
    const matchesPalette =
      e.paletteId === paletteId ||
      (sourcePaletteId !== undefined && e.sourcePaletteId === sourcePaletteId);

    if (matchesPalette) {
      if (e.action === "like") delta += 0.22;
      else if (e.action === "save") delta += 0.28;
      else if (e.action === "select") delta += 0.14;
      else if (e.action === "dislike") {
        delta -= 0.4;
        explicitDislike = true;
      }
    }

    if (e.action === "reject_color" && e.colorHex && hexSet.has(e.colorHex)) {
      delta -= 0.18;
    }
  }

  return {
    score: Math.max(0, Math.min(1, 0.5 + delta)),
    explicitDislike,
  };
}
