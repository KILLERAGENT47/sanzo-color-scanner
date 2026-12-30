"use client";

import { useState } from "react";
import { ArrowLeft, Check, Search } from "lucide-react";
import { getReadableTextColor, rgbToHsl } from "@/lib/color-space";
import { estimateScanConfidence } from "@/lib/confidence";
import { MODE_CONFIG } from "@/lib/modes";
import type {
  AppMode,
  ColorMatch,
  SampledColorResult,
  SanzoColor,
} from "@/lib/types";

interface ColorMatchSheetProps {
  sampled: SampledColorResult;
  matches: ColorMatch[];
  mode: AppMode;
  hideTagPicker?: boolean;
  onBack: () => void;
  onConfirm: (color: SanzoColor, tag?: string) => void;
  onOpenSearch: () => void;
}

export function ColorMatchSheet({
  sampled,
  matches,
  mode,
  hideTagPicker = false,
  onBack,
  onConfirm,
  onOpenSearch,
}: ColorMatchSheetProps) {
  const [selectedHex, setSelectedHex] = useState<string>(
    matches[0]?.color.hex ?? ""
  );
  const [selectedTag, setSelectedTag] = useState<string | undefined>(undefined);
  const config = MODE_CONFIG[mode];

  const selectedColor =
    matches.find((m) => m.color.hex === selectedHex)?.color ?? matches[0]?.color;

  return (
    <div className="animate-view-in flex min-h-dvh flex-col bg-transparent">
      <header className="atelier-bar safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[var(--rule-strong)] px-4 pb-3 shadow-[0_2px_10px_rgba(30,27,24,0.04)]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to region selection"
          className="flex h-9 items-center gap-1 rounded-full bg-[var(--surface)] px-3 text-sm font-medium text-[var(--ink)] shadow-[var(--shadow-card)] transition-opacity hover:opacity-80"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
          Reselect
        </button>
        <span className="text-sm font-medium text-[var(--ink)]">
          Closest dictionary colours
        </span>
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search dictionary manually"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)] transition-opacity hover:opacity-80"
        >
          <Search className="h-4 w-4" strokeWidth={1.6} />
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pb-28 pt-2">
        {/* Touching split swatch plate so eye judges colour directly */}
        <section className="overflow-hidden rounded-[18px] shadow-[var(--shadow-card)]">
          <div className="grid h-44 grid-cols-2">
            <div
              className="swatch-weave flex flex-col justify-end p-4"
              style={{
                backgroundColor: sampled.hex,
                color: getReadableTextColor(sampled.hex),
              }}
            >
              <span className="text-[11px] opacity-80">Your photo</span>
              <span className="tabular mt-0.5 text-sm font-medium">
                {sampled.hex.toUpperCase()}
              </span>
            </div>
            <div
              className="swatch-weave flex flex-col justify-end p-4 transition-colors duration-200"
              style={{
                backgroundColor: selectedColor?.hex ?? "#edeae2",
                color: getReadableTextColor(selectedColor?.hex ?? "#edeae2"),
              }}
            >
              <span className="text-[11px] opacity-80">Sanzo match</span>
              <span className="mt-0.5 truncate text-sm font-medium">
                {selectedColor?.name ?? "None"}
              </span>
            </div>
          </div>
          <div className="stitch-rule flex flex-wrap items-center justify-between gap-2 bg-[var(--surface-raised)] px-4 py-2.5 text-xs text-[var(--ink-secondary)]">
            {(() => {
              const nearestGap =
                matches.length >= 2
                  ? Math.max(0, matches[1].deltaE - matches[0].deltaE)
                  : 5;
              const est = estimateScanConfidence({
                sampleSpreadDeltaE: sampled.quality
                  ? sampled.quality.stdDevLuma / 6
                  : 1.5,
                nearestGapDeltaE: nearestGap,
                quality: sampled.quality,
                referencePatchPresent: sampled.whiteBalanced,
              });
              const tone =
                est.label === "Stable scan"
                  ? "bg-[#e7f4ec] text-[#1f5c3a]"
                  : est.label === "Poor lighting"
                    ? "bg-[var(--err-bg)] text-[var(--err-ink)]"
                    : "bg-[var(--warn-bg)] text-[var(--warn-ink)]";
              return (
                <>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tone}`}>
                    {est.label}
                  </span>
                  <span className="min-w-0 flex-1 text-[11px] text-[var(--ink-secondary)]">
                    {est.reasons[0] ?? `Compare against your ${config.itemNoun} in daylight.`}
                  </span>
                </>
              );
            })()}
          </div>
          <div className="stitch-rule grid grid-cols-2 gap-x-3 gap-y-1.5 bg-[var(--surface-subtle)] px-4 py-2.5 text-[10.5px] text-[var(--ink-secondary)]">
            {(() => {
              const hsl = rgbToHsl(sampled.rgb);
              return (
                <>
                  <div className="tabular flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">HEX</span>
                    <span className="font-medium text-[var(--ink)]">{sampled.hex.toUpperCase()}</span>
                  </div>
                  <div className="tabular flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">RGB</span>
                    <span className="font-medium text-[var(--ink)]">{sampled.rgb.join(", ")}</span>
                  </div>
                  <div className="tabular flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">HSL</span>
                    <span className="font-medium text-[var(--ink)]">
                      {Math.round(hsl[0])}°, {Math.round(hsl[1])}%, {Math.round(hsl[2])}%
                    </span>
                  </div>
                  <div className="tabular flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)]">Lab</span>
                    <span className="font-medium text-[var(--ink)]">
                      {sampled.labD50.map((v) => Math.round(v)).join(", ")}
                    </span>
                  </div>
                </>
              );
            })()}
          </div>
        </section>

        <section aria-label="Three closest dictionary matches">
          <div className="mb-3 flex items-baseline justify-between px-1">
            <h2 className="text-sm font-medium text-[var(--ink)]">
              3 closest colours
            </h2>
            <span className="tabular text-xs text-[var(--ink-muted)]">
              Tap to choose
            </span>
          </div>

          <div className="card-surface divide-y divide-[var(--rule)] overflow-hidden rounded-[16px]">
            {matches.map((match) => {
              const isSelected = match.color.hex === selectedHex;
              return (
                <button
                  key={match.color.hex}
                  type="button"
                  onClick={() => setSelectedHex(match.color.hex)}
                  aria-pressed={isSelected}
                  className={`flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors ${
                    isSelected
                      ? "bg-[var(--surface-subtle)]"
                      : "bg-[var(--surface)] hover:bg-[var(--surface-subtle)]"
                  }`}
                >
                  <span
                    className="h-12 w-12 shrink-0 rounded-[10px] border border-black/10"
                    style={{ backgroundColor: match.color.hex }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium text-[var(--ink)]">
                      {match.color.name}
                    </div>
                    <div className="tabular mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {match.color.hex.toUpperCase()} · {match.confidenceLabel}
                    </div>
                    <div className="tabular mt-0.5 text-[11px] text-[var(--ink-muted)]">
                      {match.color.combinations.length}{" "}
                      {match.color.combinations.length === 1
                        ? "outfit combo"
                        : "outfit combos"}
                    </div>
                  </div>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                      isSelected
                        ? "bg-[var(--ink)] text-[#f6f4ef]"
                        : "border border-[var(--rule-strong)]"
                    }`}
                  >
                    {isSelected && (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {!hideTagPicker && (
          <section aria-label="Optional item label">
            <div className="mb-2.5 flex items-baseline justify-between px-1">
              <h2 className="text-xs font-medium text-[var(--ink-secondary)]">
                Label this {config.itemNoun} (optional)
              </h2>
              {selectedTag && (
                <button
                  type="button"
                  onClick={() => setSelectedTag(undefined)}
                  className="text-xs text-[var(--ink-muted)] underline underline-offset-2"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {config.tags.map((tag) => {
                const active = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(active ? undefined : tag)}
                    aria-pressed={active}
                    className={`rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[var(--ink)] text-[#f6f4ef]"
                        : "bg-[var(--surface)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--paper-deep)] text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink)]"
        >
          <Search className="h-3.5 w-3.5" strokeWidth={1.7} />
          Pick a different colour manually
        </button>
      </main>

      <footer className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-[var(--rule)] bg-[var(--surface)] px-4 pt-3">
        <div className="mx-auto max-w-md">
          <button
            type="button"
            disabled={!selectedColor}
            onClick={() => selectedColor && onConfirm(selectedColor, selectedTag)}
            className="h-12 w-full rounded-[12px] bg-[var(--ink)] px-5 text-sm font-medium text-[#f6f4ef] transition-transform duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-40"
          >
            Confirm {selectedColor?.name ?? "colour"}
          </button>
        </div>
      </footer>
    </div>
  );
}
