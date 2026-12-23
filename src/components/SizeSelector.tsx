"use client";

import { ArrowLeft, ChevronRight } from "lucide-react";
import { filterPalettesByColorAndSize } from "@/lib/palette-index";
import type { PaletteSize, SanzoColor } from "@/lib/types";

interface SizeSelectorProps {
  baseColor: SanzoColor;
  onBack: () => void;
  onSelectSize: (size: PaletteSize) => void;
}

const SIZE_OPTIONS: Array<{ size: PaletteSize; label: string; hint: string }> = [
  {
    size: 2,
    label: "2 colours",
    hint: "High-clarity pair from the original dictionary.",
  },
  {
    size: 3,
    label: "3 colours",
    hint: "Balanced trio for base, layer, and accent.",
  },
  {
    size: 4,
    label: "4 colours",
    hint: "Four distinct pigments for fuller layering.",
  },
];

export function SizeSelector({
  baseColor,
  onBack,
  onSelectSize,
}: SizeSelectorProps) {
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
          Outfit colours
        </span>
        <div className="w-16" aria-hidden="true" />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-6">
        <div className="flex items-center gap-3.5 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-3.5">
          <span
            className="h-12 w-12 shrink-0 rounded-[4px] border border-black/10"
            style={{ backgroundColor: baseColor.hex }}
          />
          <div className="min-w-0">
            <div className="text-xs text-[var(--ink-muted)]">
              Confirmed base colour
            </div>
            <div className="truncate text-sm font-medium text-[var(--ink)]">
              {baseColor.name}
            </div>
            <div className="tabular text-xs text-[var(--ink-secondary)]">
              {baseColor.hex.toUpperCase()}
            </div>
          </div>
        </div>

        <h1 className="mt-8 text-2xl font-medium leading-tight tracking-tight text-[var(--ink)]">
          How many different colours do you want in your outfit?
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          Count distinct colours, not individual garments. Wearing two pieces in
          the same colour (such as matching trousers and a jacket) still counts as
          one colour.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          {SIZE_OPTIONS.map(({ size, label, hint }) => {
            const count = filterPalettesByColorAndSize(baseColor.hex, size).length;
            const disabled = count === 0;
            return (
              <button
                key={size}
                type="button"
                disabled={disabled}
                onClick={() => onSelectSize(size)}
                className="flex w-full items-center justify-between rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-4 text-left transition-colors hover:border-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-[var(--rule)]"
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
                      ? `No ${size}-colour combination in the book includes ${baseColor.name}.`
                      : hint}
                  </p>
                </div>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-[var(--ink-muted)]"
                  strokeWidth={1.6}
                />
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
