"use client";

import { ArrowLeft, ChevronRight, Plus, X } from "lucide-react";
import { findNearestColorWithPaletteSize } from "@/lib/color-matcher";
import { generateTheoryPalettesForSize } from "@/lib/color-theory-generator";
import { isUniversalNeutralHex } from "@/lib/modern-colors";
import { MODE_CONFIG } from "@/lib/modes";
import { filterPalettesByColorsAndSize } from "@/lib/palette-index";
import type { AppMode, PaletteSize, SanzoColor } from "@/lib/types";

interface SizeSelectorProps {
  baseColor: SanzoColor;
  baseTag?: string;
  pairColor: SanzoColor | null;
  mode: AppMode;
  onBack: () => void;
  onAddPairColor: () => void;
  onClearPairColor: () => void;
  onSwitchBaseColor: (color: SanzoColor, size: PaletteSize) => void;
  onSelectSize: (size: PaletteSize) => void;
}

const SIZE_OPTIONS: Array<{
  size: PaletteSize;
  label: string;
  hint: string;
  blocks: readonly number[];
}> = [
  {
    size: 2,
    label: "2 colours",
    hint: "Simple high-contrast pair (1 & 2).",
    blocks: [62, 38],
  },
  {
    size: 3,
    label: "3 colours",
    hint: "Balanced trio (1st, 2nd & 3rd).",
    blocks: [55, 30, 15],
  },
  {
    size: 4,
    label: "4 colours",
    hint: "Richer palette (1st through 4th).",
    blocks: [46, 26, 16, 12],
  },
];

export function SizeSelector({
  baseColor,
  baseTag,
  pairColor,
  mode,
  onBack,
  onAddPairColor,
  onClearPairColor,
  onSwitchBaseColor,
  onSelectSize,
}: SizeSelectorProps) {
  const config = MODE_CONFIG[mode];
  const activeHexes = pairColor
    ? [baseColor.hex, pairColor.hex]
    : [baseColor.hex];

  return (
    <div className="animate-view-in flex min-h-dvh flex-col bg-transparent">
      <header className="atelier-bar safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[var(--rule-strong)] px-4 pb-3 shadow-[0_2px_10px_rgba(30,27,24,0.04)]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to colour selection"
          className="flex h-9 items-center gap-1 rounded-full bg-[var(--surface)] px-3 text-sm font-medium text-[var(--ink)] shadow-[var(--shadow-card)] transition-opacity hover:opacity-80"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
          Back
        </button>
        <span className="text-sm font-medium text-[var(--ink)]">
          {config.headerCountLabel}
        </span>
        <div className="w-16" aria-hidden="true" />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-10 pt-3">
        {/* Compact active colour pills */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex max-w-full items-center gap-2.5 rounded-full bg-[var(--surface)] py-1.5 pl-1.5 pr-3.5 shadow-[var(--shadow-card)]">
            <span
              className="h-7 w-7 shrink-0 rounded-full border border-black/10"
              style={{ backgroundColor: baseColor.hex }}
            />
            <span className="truncate text-sm font-medium text-[var(--ink)]">
              {baseColor.name}
            </span>
            {baseTag && (
              <span className="rounded-full bg-[var(--paper-deep)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                {baseTag}
              </span>
            )}
          </div>

          {pairColor ? (
            <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-[var(--ink)] py-1.5 pl-1.5 pr-2 text-[#f6f4ef]">
              <span
                className="h-7 w-7 shrink-0 rounded-full border border-white/25"
                style={{ backgroundColor: pairColor.hex }}
              />
              <span className="truncate text-sm font-medium">
                {pairColor.name}
              </span>
              <button
                type="button"
                onClick={onClearPairColor}
                aria-label={`Remove paired colour ${pairColor.name}`}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.8} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onAddPairColor}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-dashed border-[var(--rule-strong)] bg-transparent px-3.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
              {config.pairPlaceholder}
            </button>
          )}
        </div>

        <h1 className="font-display mt-8 text-[32px] leading-[1.12] tracking-[-0.01em] text-[var(--ink)]">
          {config.sizeQuestion}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          {config.sizeExplanation}
        </p>

        <div className="mt-7 flex flex-col gap-3">
          {SIZE_OPTIONS.map(({ size, label, hint, blocks }) => {
            const count = filterPalettesByColorsAndSize(activeHexes, size).length;
            const isNeutral = isUniversalNeutralHex(baseColor.hex);
            const theoryCount = isNeutral
              ? generateTheoryPalettesForSize(
                  baseColor.hex,
                  size,
                  pairColor?.hex,
                  6
                ).length
              : 0;
            const disabled = count === 0 && theoryCount === 0;
            const fallback = disabled
              ? findNearestColorWithPaletteSize(
                  baseColor.hex,
                  size,
                  pairColor?.hex
                )
              : null;

            return (
              <div key={size} className="space-y-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectSize(size)}
                  className="card-surface flex w-full items-center gap-4 rounded-[16px] p-4 text-left transition-transform duration-150 hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {/* Visual mini proportion preview */}
                  <div
                    className="flex h-12 w-20 shrink-0 gap-[2px] overflow-hidden rounded-[8px] bg-[var(--paper-deep)] p-1"
                    aria-hidden="true"
                  >
                    {blocks.map((w, i) => (
                      <span
                        key={i}
                        className="h-full rounded-[3px]"
                        style={{
                          width: `${w}%`,
                          backgroundColor:
                            i === 0
                              ? baseColor.hex
                              : i === 1 && pairColor
                                ? pairColor.hex
                                : `rgba(24, 24, 22, ${0.22 - i * 0.05})`,
                        }}
                      />
                    ))}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[17px] font-medium text-[var(--ink)]">
                        {label}
                      </span>
                      <span className="tabular text-xs font-medium text-[var(--ink-muted)]">
                        {isNeutral && theoryCount > 0
                          ? count > 0
                            ? `${count} Sanzo · +${theoryCount} theory`
                            : `${theoryCount} theory`
                          : `${count} ${count === 1 ? "combo" : "combos"}`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {disabled
                        ? pairColor
                          ? `No ${size}-colour combination contains both colours.`
                          : `No ${size}-colour combination includes ${baseColor.name}.`
                        : count === 0 && theoryCount > 0
                          ? `Modern OKLCH colour-theory ${size}-colour combos for ${baseColor.name}.`
                          : hint}
                    </p>
                  </div>
                  {!disabled && (
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[var(--ink-muted)]"
                      strokeWidth={1.8}
                    />
                  )}
                </button>

                {fallback && (
                  <button
                    type="button"
                    onClick={() => onSwitchBaseColor(fallback.color, size)}
                    className="flex w-full items-center gap-2.5 rounded-[12px] bg-[var(--paper-deep)] px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-[#e5e1d7]"
                  >
                    <span
                      className="h-5 w-5 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: fallback.color.hex }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[var(--ink-secondary)]">
                      Try nearby{" "}
                      <strong className="font-medium text-[var(--ink)]">
                        {fallback.color.name}
                      </strong>
                    </span>
                    <span className="shrink-0 font-medium text-[var(--ink)]">
                      View
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
