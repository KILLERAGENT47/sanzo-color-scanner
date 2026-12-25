"use client";

import { ArrowLeft, ChevronRight, Plus, X } from "lucide-react";
import { findNearestColorWithPaletteSize } from "@/lib/color-matcher";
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

const SIZE_OPTIONS: Array<{ size: PaletteSize; label: string; hint: string }> = [
  {
    size: 2,
    label: "2 colours",
    hint: "High-clarity pair (1 and 2) from the original dictionary.",
  },
  {
    size: 3,
    label: "3 colours",
    hint: "Balanced trio (1st, 2nd, 3rd) for base, main, and accent.",
  },
  {
    size: 4,
    label: "4 colours",
    hint: "Four distinct pigments (1st–4th) for fuller layering.",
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
    <div className="flex min-h-dvh flex-col bg-[var(--paper)]">
      <header className="safe-top flex items-center justify-between border-b border-[var(--rule)] bg-[var(--surface)] px-4 pb-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to colour selection"
          className="flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--rule)] px-3 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
          Back
        </button>
        <span className="text-sm font-medium text-[var(--ink)]">
          {config.headerCountLabel}
        </span>
        <div className="w-16" aria-hidden="true" />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3.5 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-3.5">
            <span
              className="h-12 w-12 shrink-0 rounded-[4px] border border-black/10"
              style={{ backgroundColor: baseColor.hex }}
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs text-[var(--ink-muted)]">
                Confirmed base colour{baseTag ? ` · ${baseTag}` : ""}
              </div>
              <div className="truncate text-sm font-medium text-[var(--ink)]">
                {baseColor.name}
              </div>
              <div className="tabular text-xs text-[var(--ink-secondary)]">
                {baseColor.hex.toUpperCase()}
              </div>
            </div>
          </div>

          {pairColor ? (
            <div className="flex items-center gap-3.5 rounded-[8px] border border-[var(--ink)] bg-[var(--surface)] p-3">
              <span
                className="h-10 w-10 shrink-0 rounded-[4px] border border-black/10"
                style={{ backgroundColor: pairColor.hex }}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-[var(--ink-muted)]">
                  Paired 2nd colour
                </div>
                <div className="truncate text-sm font-medium text-[var(--ink)]">
                  {pairColor.name}
                </div>
              </div>
              <button
                type="button"
                onClick={onClearPairColor}
                aria-label={`Remove paired colour ${pairColor.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[var(--rule)] text-[var(--ink-secondary)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onAddPairColor}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[6px] border border-dashed border-[var(--rule-strong)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
              {config.pairPlaceholder} (match 2 colours at once)
            </button>
          )}
        </div>

        <h1 className="mt-7 text-2xl font-medium leading-tight tracking-tight text-[var(--ink)]">
          {config.sizeQuestion}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          {config.sizeExplanation}
        </p>

        <div className="mt-6 flex flex-col gap-3">
          {SIZE_OPTIONS.map(({ size, label, hint }) => {
            const count = filterPalettesByColorsAndSize(activeHexes, size).length;
            const disabled = count === 0;
            const fallback = disabled
              ? findNearestColorWithPaletteSize(
                  baseColor.hex,
                  size,
                  pairColor?.hex
                )
              : null;

            return (
              <div key={size} className="space-y-1.5">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectSize(size)}
                  className="flex w-full items-center justify-between rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-4 text-left transition-colors hover:border-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:border-[var(--rule)]"
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-lg font-medium text-[var(--ink)]">
                        {label}
                      </span>
                      <span className="tabular text-xs text-[var(--ink-muted)]">
                        {count} {count === 1 ? "combination" : "combinations"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                      {disabled
                        ? pairColor
                          ? `No ${size}-colour combination contains both ${baseColor.name} and ${pairColor.name}.`
                          : `No ${size}-colour combination in the book includes ${baseColor.name}.`
                        : hint}
                    </p>
                  </div>
                  <ChevronRight
                    className="h-5 w-5 shrink-0 text-[var(--ink-muted)]"
                    strokeWidth={1.6}
                  />
                </button>

                {fallback && (
                  <button
                    type="button"
                    onClick={() => onSwitchBaseColor(fallback.color, size)}
                    className="flex w-full items-center gap-2.5 rounded-[6px] border border-[var(--rule)] bg-[var(--surface)] px-3 py-2 text-left text-xs transition-colors hover:border-[var(--ink)]"
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-[2px] border border-black/15"
                      style={{ backgroundColor: fallback.color.hex }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[var(--ink-secondary)]">
                      Try nearby{" "}
                      <strong className="font-medium text-[var(--ink)]">
                        {fallback.color.name}
                      </strong>{" "}
                      <span className="tabular text-[var(--ink-muted)]">
                        (ΔE {fallback.deltaE.toFixed(1)})
                      </span>
                    </span>
                    <span className="shrink-0 font-medium text-[var(--ink)] underline underline-offset-2">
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
