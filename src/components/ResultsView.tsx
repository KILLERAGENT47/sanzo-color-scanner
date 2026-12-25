"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Bookmark, Check, Copy, Search } from "lucide-react";
import { PaletteDetailSheet } from "@/components/PaletteDetailSheet";
import { findNearestColorWithPaletteSize } from "@/lib/color-matcher";
import { getReadableTextColor } from "@/lib/color-space";
import { filterPalettesByColorsAndSize } from "@/lib/palette-index";
import type {
  AppMode,
  Palette,
  PaletteSize,
  SanzoColor,
  SlotAssignment,
} from "@/lib/types";

interface ResultsViewProps {
  baseColor: SanzoColor;
  pairColor: SanzoColor | null;
  size: PaletteSize;
  mode: AppMode;
  favoriteIds: readonly number[];
  onToggleFavorite: (id: number) => void;
  slotAssignments: Record<number, SlotAssignment>;
  onSaveSlotAssignment: (paletteId: number, next: SlotAssignment) => void;
  onChangeSize: (size: PaletteSize) => void;
  onSwitchBaseColor: (color: SanzoColor, size: PaletteSize) => void;
  onBack: () => void;
  onScanAnother: () => void;
  onOpenSearch: () => void;
}

const SIZES: PaletteSize[] = [2, 3, 4];

export function ResultsView({
  baseColor,
  pairColor,
  size,
  mode,
  favoriteIds,
  onToggleFavorite,
  slotAssignments,
  onSaveSlotAssignment,
  onChangeSize,
  onSwitchBaseColor,
  onBack,
  onScanAnother,
  onOpenSearch,
}: ResultsViewProps) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [activePalette, setActivePalette] = useState<Palette | null>(null);

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const activeHexes = useMemo(
    () => (pairColor ? [baseColor.hex, pairColor.hex] : [baseColor.hex]),
    [baseColor.hex, pairColor]
  );

  const palettes = filterPalettesByColorsAndSize(activeHexes, size);
  const fallback =
    palettes.length === 0
      ? findNearestColorWithPaletteSize(baseColor.hex, size, pairColor?.hex)
      : null;

  const copyHex = async (hex: string) => {
    const formatted = hex.toUpperCase();
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {
      const el = document.createElement("textarea");
      el.value = formatted;
      el.setAttribute("readonly", "");
      el.style.position = "absolute";
      el.style.left = "-9999px";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedHex(hex);
    window.setTimeout(() => {
      setCopiedHex((prev) => (prev === hex ? null : prev));
    }, 1500);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--paper)]">
      <header className="safe-top sticky top-0 z-20 border-b border-[var(--rule)] bg-[var(--surface)] px-4 pb-3">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to colour count"
              className="flex h-9 items-center gap-1 rounded-[6px] border border-[var(--rule)] px-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              Count
            </button>

            <div className="flex min-w-0 items-center gap-1.5">
              <span
                className="h-5 w-5 shrink-0 rounded-[2px] border border-black/15"
                style={{ backgroundColor: baseColor.hex }}
              />
              {pairColor && (
                <span
                  className="h-5 w-5 shrink-0 rounded-[2px] border border-black/15"
                  style={{ backgroundColor: pairColor.hex }}
                />
              )}
              <span className="truncate text-sm font-medium text-[var(--ink)]">
                {pairColor
                  ? `${baseColor.name} + ${pairColor.name}`
                  : baseColor.name}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search dictionary colours"
              className="flex h-9 w-9 items-center justify-center rounded-[6px] border border-[var(--rule)] text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
            >
              <Search className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <div
              className="inline-flex rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] p-0.5"
              role="group"
              aria-label="Distinct colour count"
            >
              {SIZES.map((s) => {
                const active = s === size;
                const count = filterPalettesByColorsAndSize(activeHexes, s).length;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChangeSize(s)}
                    aria-pressed={active}
                    className={`tabular rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[var(--ink)] text-[var(--paper)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {s} colours ({count})
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onScanAnother}
              className="text-xs font-medium text-[var(--ink)] underline underline-offset-4 hover:text-[var(--ink-secondary)]"
            >
              Scan another
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-5 pb-12">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-base font-medium text-[var(--ink)]">
            {palettes.length} original {size}-colour{" "}
            {palettes.length === 1 ? "combination" : "combinations"}
          </h1>
          <span className="text-xs text-[var(--ink-muted)]">
            From A Dictionary of Color Combinations
          </span>
        </div>

        {palettes.length === 0 ? (
          <div className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-6 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">
              No {size}-colour combinations contain{" "}
              {pairColor
                ? `${baseColor.name} and ${pairColor.name}`
                : baseColor.name}
              .
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              Try switching to another distinct colour count above or a nearby
              dictionary colour.
            </p>
            {fallback && (
              <button
                type="button"
                onClick={() => onSwitchBaseColor(fallback.color, size)}
                className="mt-4 inline-flex items-center gap-2 rounded-[6px] border border-[var(--ink)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                <span
                  className="h-3.5 w-3.5 rounded-[2px] border border-black/15"
                  style={{ backgroundColor: fallback.color.hex }}
                />
                Try {fallback.color.name} (ΔE {fallback.deltaE.toFixed(1)})
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {palettes.map((palette) => {
              const isFav = favSet.has(palette.id);
              return (
                <article
                  key={palette.id}
                  className="overflow-hidden rounded-[8px] border border-[var(--rule)] bg-[var(--surface)]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--rule)] px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="tabular text-sm font-semibold text-[var(--ink)]">
                        No. {palette.id}
                      </span>
                      <span className="tabular text-xs text-[var(--ink-muted)]">
                        {palette.size} colours
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(palette.id)}
                        aria-pressed={isFav}
                        aria-label={
                          isFav
                            ? `Remove Combination No. ${palette.id} from saved`
                            : `Save Combination No. ${palette.id}`
                        }
                        className={`flex h-7 w-7 items-center justify-center rounded-[4px] border transition-colors ${
                          isFav
                            ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                            : "border-[var(--rule)] text-[var(--ink-secondary)] hover:border-[var(--ink)]"
                        }`}
                      >
                        <Bookmark
                          className="h-3.5 w-3.5"
                          strokeWidth={1.7}
                          fill={isFav ? "currentColor" : "none"}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActivePalette(palette)}
                        className="text-xs font-medium text-[var(--ink-secondary)] underline underline-offset-4 transition-colors hover:text-[var(--ink)]"
                      >
                        View details
                      </button>
                    </div>
                  </div>

                  <div
                    className="grid h-24 w-full"
                    style={{
                      gridTemplateColumns: `repeat(${palette.colors.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {palette.colors.map((c) => {
                      const isBase = c.hex === baseColor.hex;
                      const isPair = !isBase && pairColor?.hex === c.hex;
                      const textColor = getReadableTextColor(c.hex);
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => void copyHex(c.hex)}
                          title={`Copy ${c.name} (${c.hex.toUpperCase()})`}
                          className={`relative flex h-full w-full flex-col justify-end p-2 text-left transition-opacity hover:opacity-90 ${
                            isBase || isPair ? "ring-2 ring-inset ring-black/60" : ""
                          }`}
                          style={{ backgroundColor: c.hex, color: textColor }}
                        >
                          {(isBase || isPair) && (
                            <span className="absolute left-1.5 top-1.5 rounded-[2px] bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">
                              {isBase ? "Base" : "2nd"}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <ul className="divide-y divide-[var(--rule)] px-3.5 py-1">
                    {palette.colors.map((c) => {
                      const isBase = c.hex === baseColor.hex;
                      const isPair = !isBase && pairColor?.hex === c.hex;
                      const copied = copiedHex === c.hex;
                      return (
                        <li
                          key={c.hex}
                          className="flex items-center justify-between gap-2 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`h-3 w-3 shrink-0 rounded-[2px] border ${
                                isBase || isPair
                                  ? "border-[var(--ink)]"
                                  : "border-black/15"
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                            <span
                              className={`truncate text-xs ${
                                isBase || isPair
                                  ? "font-semibold text-[var(--ink)]"
                                  : "text-[var(--ink-secondary)]"
                              }`}
                            >
                              {c.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void copyHex(c.hex)}
                            aria-label={`Copy ${c.name} hex code ${c.hex.toUpperCase()}`}
                            className="tabular inline-flex shrink-0 items-center gap-1 rounded-[4px] border border-[var(--rule)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                          >
                            {copied ? (
                              <>
                                <Check className="h-3 w-3" strokeWidth={2} />
                                Copied
                              </>
                            ) : (
                              <>
                                {c.hex.toUpperCase()}
                                <Copy className="h-3 w-3" strokeWidth={1.6} />
                              </>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {activePalette && (
        <PaletteDetailSheet
          palette={activePalette}
          mode={mode}
          baseColorHex={baseColor.hex}
          pairColorHex={pairColor?.hex}
          isFavorite={favSet.has(activePalette.id)}
          onToggleFavorite={onToggleFavorite}
          slotAssignment={slotAssignments[activePalette.id]}
          onSaveSlotAssignment={onSaveSlotAssignment}
          onClose={() => setActivePalette(null)}
          primaryActionLabel="Scan another item"
          onPrimaryAction={onScanAnother}
        />
      )}
    </div>
  );
}
