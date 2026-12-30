"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Lock,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Unlock,
} from "lucide-react";
import { HARMONY_PROFILES, type HarmonyProfileConfig } from "@/lib/color-features";
import { getReadableTextColor } from "@/lib/color-space";
import {
  loadFeedbackEvents,
  recordFeedbackEvent,
} from "@/lib/feedback";
import { hapticTap } from "@/lib/haptics";
import {
  createDefaultOutfitPieces,
  type FivePieceStrategy,
} from "@/lib/outfit-generator";
import { getAllColors } from "@/lib/palette-index";
import { DEFAULT_RECOMMENDATION_CONFIG } from "@/lib/recommendation-config";
import { generateRankedRecommendations } from "@/lib/recommendation-engine";
import type {
  OutfitPiece,
  OutfitPieceCount,
  UserFeedbackEvent,
} from "@/lib/types";

const PIECE_COUNTS: readonly OutfitPieceCount[] = [2, 3, 4, 5];
const PROFILE_IDS: readonly HarmonyProfileConfig["id"][] = [
  "balanced",
  "complementary",
  "analogous",
  "triadic",
  "monochromatic",
];

const ALL_COLORS = getAllColors();

export function IntelligenceStudioPanel() {
  const [open, setOpen] = useState(false);
  const [pieceCount, setPieceCount] = useState<OutfitPieceCount>(5);
  const [strategy, setStrategy] = useState<FivePieceStrategy>("repeat_neutral");
  const [profileId, setProfileId] = useState<HarmonyProfileConfig["id"]>("balanced");
  const [pieces, setPieces] = useState<OutfitPiece[]>(() => {
    const initial = createDefaultOutfitPieces(5);
    // Pre-seed top with a classic deep indigo swatch so recommendations show immediately
    const seed = ALL_COLORS.find((c) => c.name.toLowerCase().includes("indigo")) ?? ALL_COLORS[0];
    if (initial[0] && seed) {
      initial[0] = { ...initial[0], colorHex: seed.hex, locked: true };
    }
    return initial;
  });
  const [feedbackEvents, setFeedbackEvents] = useState<UserFeedbackEvent[]>(() =>
    loadFeedbackEvents()
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleCountChange = (nextCount: OutfitPieceCount) => {
    void hapticTap("light");
    setPieceCount(nextCount);
    const base = createDefaultOutfitPieces(nextCount);
    // Carry over existing locked top color if present
    const locked = pieces.find((p) => p.colorHex);
    if (locked && base[0]) {
      base[0] = { ...base[0], colorHex: locked.colorHex, locked: true };
    }
    setPieces(base);
  };

  const handleCycleColor = (pieceId: string) => {
    void hapticTap("light");
    setPieces((prev) =>
      prev.map((p) => {
        if (p.id !== pieceId) return p;
        const idx = ALL_COLORS.findIndex((c) => c.hex === p.colorHex);
        const next = ALL_COLORS[(idx + 7) % ALL_COLORS.length];
        return { ...p, colorHex: next.hex, locked: true };
      })
    );
  };

  const handleToggleLock = (pieceId: string) => {
    void hapticTap("light");
    setPieces((prev) =>
      prev.map((p) =>
        p.id === pieceId ? { ...p, locked: !p.locked } : p
      )
    );
  };

  const handleFeedback = (
    paletteId: string,
    sourcePaletteId: number | undefined,
    action: "like" | "dislike"
  ) => {
    void hapticTap("light");
    setFeedbackEvents((prev) =>
      recordFeedbackEvent(prev, {
        action,
        paletteId,
        sourcePaletteId,
        pieceCount,
        configVersion: DEFAULT_RECOMMENDATION_CONFIG.version,
      })
    );
  };

  const recommendations = useMemo(() => {
    if (!open) return [];
    return generateRankedRecommendations({
      pieces,
      harmonyProfileId: profileId,
      fivePieceStrategy: strategy,
      feedbackEvents,
      limit: 5,
    });
  }, [open, pieces, profileId, strategy, feedbackEvents]);

  return (
    <section
      aria-label="3, 4, and 5-piece outfit intelligence engine"
      className="card-surface overflow-hidden rounded-[20px]"
    >
      <button
        type="button"
        onClick={() => {
          void hapticTap("light");
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        className="btn-tactile flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--ink)] text-white">
            <Sparkles className="h-4 w-4" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[15px] font-bold leading-tight text-[var(--ink)]">
              3 / 4 / 5-Piece Outfit Lab
            </div>
            <div className="truncate text-[11px] text-[var(--ink-muted)]">
              Ranked by Wada match, harmony, role balance &amp; taste
            </div>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
        )}
      </button>

      {open && (
        <div className="space-y-4 border-t border-[var(--rule)] px-4 py-4">
          {/* Piece count selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--ink)]">
              Outfit pieces
            </span>
            <div className="inline-flex rounded-full bg-[var(--paper-deep)] p-0.5">
              {PIECE_COUNTS.map((count) => {
                const active = pieceCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => handleCountChange(count)}
                    aria-pressed={active}
                    className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                      active
                        ? "bg-[var(--ink)] text-white"
                        : "text-[var(--ink-secondary)]"
                    }`}
                  >
                    {count} pieces
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5-piece strategy */}
          {pieceCount === 5 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink)]">
                5-piece rule
              </span>
              <div className="inline-flex rounded-full bg-[var(--paper-deep)] p-0.5">
                <button
                  type="button"
                  onClick={() => setStrategy("repeat_neutral")}
                  aria-pressed={strategy === "repeat_neutral"}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    strategy === "repeat_neutral"
                      ? "bg-[var(--ink)] text-white"
                      : "text-[var(--ink-secondary)]"
                  }`}
                >
                  Repeat neutral
                </button>
                <button
                  type="button"
                  onClick={() => setStrategy("extend_generated")}
                  aria-pressed={strategy === "extend_generated"}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    strategy === "extend_generated"
                      ? "bg-[var(--ink)] text-white"
                      : "text-[var(--ink-secondary)]"
                  }`}
                >
                  +1 generated
                </button>
              </div>
            </div>
          )}

          {/* Harmony profile selector */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {PROFILE_IDS.map((id) => {
              const active = profileId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setProfileId(id)}
                  aria-pressed={active}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium capitalize ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {HARMONY_PROFILES[id].id.replace("_", " ")}
                </button>
              );
            })}
          </div>

          {/* Interactive locked garment slots */}
          <div className="space-y-1.5">
            {pieces.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--rule)] bg-[var(--paper)] px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCycleColor(p.id)}
                    aria-label={`Change colour for ${p.label ?? p.role}`}
                    className="h-6 w-6 shrink-0 rounded-[7px] border border-black/15"
                    style={{
                      backgroundColor: p.colorHex ?? "#d9dce2",
                    }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[var(--ink)]">
                      {p.label ?? p.role}
                    </div>
                    <div className="truncate text-[10px] text-[var(--ink-muted)]">
                      {p.colorHex ? p.colorHex.toUpperCase() : "Tap swatch to pin"}
                    </div>
                  </div>
                </div>
                {p.colorHex && (
                  <button
                    type="button"
                    onClick={() => handleToggleLock(p.id)}
                    aria-label={p.locked ? `Unlock ${p.label}` : `Lock ${p.label}`}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--ink)]"
                  >
                    {p.locked ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Ranked Recommendations */}
          <div className="space-y-2.5 pt-1">
            {recommendations.map((rec) => {
              const pid = rec.candidate.paletteRecord.id;
              const isExpanded = expandedId === pid;
              const sb = rec.scoreBreakdown;
              return (
                <article
                  key={pid}
                  className="overflow-hidden rounded-[15px] border border-[var(--rule)] bg-[var(--surface)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display tabular text-[15px] font-bold text-[var(--ink)]">
                          No. {rec.candidate.paletteRecord.sourcePaletteId}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                            rec.candidate.isGeneratedExtension
                              ? "bg-[var(--warn-bg)] text-[var(--warn-ink)]"
                              : "bg-[var(--paper)] text-[var(--ink-secondary)]"
                          }`}
                        >
                          {rec.candidate.isGeneratedExtension
                            ? "App-generated extension"
                            : "Original Wada"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        {rec.explanation.headline}
                      </p>
                    </div>
                    <span className="tabular shrink-0 rounded-[9px] bg-[var(--ink)] px-2 py-1 text-[11px] font-bold text-white">
                      {Math.round(sb.totalScore * 100)}
                    </span>
                  </div>

                  {/* Assigned pieces strip */}
                  <div className="mt-2.5 grid grid-cols-5 gap-1">
                    {rec.candidate.pieces.map((p) => {
                      const hex = p.assignedPaletteColorHex ?? "#ccc";
                      const textInk = getReadableTextColor(hex);
                      return (
                        <div
                          key={p.id}
                          className="flex flex-col items-center justify-center rounded-[8px] px-1 py-2 text-center"
                          style={{ backgroundColor: hex, color: textInk }}
                          title={`${p.label ?? p.role}: ${hex}`}
                        >
                          <span className="w-full truncate text-[9px] font-semibold leading-tight">
                            {p.label ?? p.role}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Feedback & explain toggle */}
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : pid)}
                      className="text-[11px] font-semibold text-[var(--ink)] underline underline-offset-2"
                    >
                      {isExpanded ? "Hide math" : "Why this rank?"}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleFeedback(
                            pid,
                            rec.candidate.paletteRecord.sourcePaletteId,
                            "like"
                          )
                        }
                        aria-label={`Like recommendation No. ${rec.candidate.paletteRecord.sourcePaletteId}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-deep)]"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleFeedback(
                            pid,
                            rec.candidate.paletteRecord.sourcePaletteId,
                            "dislike"
                          )
                        }
                        aria-label={`Dislike recommendation No. ${rec.candidate.paletteRecord.sourcePaletteId}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-deep)]"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-2.5 space-y-2 border-t border-[var(--rule)] pt-2.5 text-[10.5px]">
                      <div className="grid grid-cols-4 gap-1.5 text-center tabular">
                        <div className="rounded bg-[var(--paper)] py-1">
                          <div className="font-bold text-[var(--ink)]">
                            {sb.paletteMatch.toFixed(2)}
                          </div>
                          <div className="text-[9px] text-[var(--ink-muted)]">W Match</div>
                        </div>
                        <div className="rounded bg-[var(--paper)] py-1">
                          <div className="font-bold text-[var(--ink)]">
                            {sb.harmonyFeatures.toFixed(2)}
                          </div>
                          <div className="text-[9px] text-[var(--ink-muted)]">C Harm</div>
                        </div>
                        <div className="rounded bg-[var(--paper)] py-1">
                          <div className="font-bold text-[var(--ink)]">
                            {sb.lightnessChromaBalance.toFixed(2)}
                          </div>
                          <div className="text-[9px] text-[var(--ink-muted)]">V Bal</div>
                        </div>
                        <div className="rounded bg-[var(--paper)] py-1">
                          <div className="font-bold text-[var(--ink)]">
                            {sb.roleAreaBalance.toFixed(2)}
                          </div>
                          <div className="text-[9px] text-[var(--ink-muted)]">R Role</div>
                        </div>
                      </div>
                      <ul className="space-y-0.5 text-[var(--ink-secondary)]">
                        {rec.explanation.positives.map((line) => (
                          <li key={line}>+ {line}</li>
                        ))}
                        {rec.explanation.negatives.map((line) => (
                          <li key={line} className="flex items-start gap-1 text-[var(--warn-ink)]">
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="text-[9.5px] text-[var(--ink-muted)]">
                        Config v{rec.configVersion} · ΔE {rec.baseDistance}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
