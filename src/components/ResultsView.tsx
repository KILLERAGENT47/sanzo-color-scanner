"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Bookmark, Check, Copy, Search } from "lucide-react";
import { PaletteDetailSheet } from "@/components/PaletteDetailSheet";
import { findNearestColorWithPaletteSize } from "@/lib/color-matcher";
import { getReadableTextColor } from "@/lib/color-space";
import { generateTheoryPalettesForSize } from "@/lib/color-theory-generator";
import { isUniversalNeutralHex } from "@/lib/modern-colors";
import { filterPalettesByColorsAndSize } from "@/lib/palette-index";
import {
  formatSkinProfileLabel,
  getMonkSwatch,
  sortPalettesForSkin,
  type SkinPaletteFit,
} from "@/lib/skin-tone";
import type {
  AppMode,
  Palette,
  PaletteSize,
  SanzoColor,
  SkinToneProfile,
  SlotAssignment,
} from "@/lib/types";

interface ResultsViewProps {
  baseColor: SanzoColor;
  pairColor: SanzoColor | null;
  size: PaletteSize;
  mode: AppMode;
  favoriteIds: readonly number[];
  ownedHexes?: ReadonlySet<string>;
  skinProfile?: SkinToneProfile | null;
  onOpenSkinTone?: () => void;
  onToggleFavorite: (id: number) => void;
  slotAssignments: Record<number, SlotAssignment>;
  onSaveSlotAssignment: (paletteId: number, next: SlotAssignment) => void;
  onChangeSize: (size: PaletteSize) => void;
  onSwitchBaseColor: (color: SanzoColor, size: PaletteSize) => void;
  onBuildOutfit?: (palette: Palette) => void;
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
  ownedHexes,
  skinProfile = null,
  onOpenSkinTone,
  onToggleFavorite,
  slotAssignments,
  onSaveSlotAssignment,
  onChangeSize,
  onSwitchBaseColor,
  onBuildOutfit,
  onBack,
  onScanAnother,
  onOpenSearch,
}: ResultsViewProps) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [activePalette, setActivePalette] = useState<Palette | null>(null);
  const [sortBySkin, setSortBySkin] = useState(Boolean(skinProfile));

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const activeHexes = useMemo(
    () => (pairColor ? [baseColor.hex, pairColor.hex] : [baseColor.hex]),
    [baseColor.hex, pairColor]
  );

  const sizeCounts = useMemo(
    () => ({
      2: filterPalettesByColorsAndSize(activeHexes, 2).length,
      3: filterPalettesByColorsAndSize(activeHexes, 3).length,
      4: filterPalettesByColorsAndSize(activeHexes, 4).length,
    }),
    [activeHexes]
  );

  const palettes = useMemo(
    () => filterPalettesByColorsAndSize(activeHexes, size),
    [activeHexes, size]
  );
  const isNeutralBase = isUniversalNeutralHex(baseColor.hex);
  const theoryPalettes = useMemo(
    () =>
      isNeutralBase
        ? generateTheoryPalettesForSize(baseColor.hex, size, pairColor?.hex, 6)
        : [],
    [isNeutralBase, baseColor.hex, size, pairColor?.hex]
  );
  const rankedPalettes = useMemo<
    readonly { palette: Palette; fit: SkinPaletteFit | null }[]
  >(() => {
    if (sortBySkin && skinProfile) {
      return sortPalettesForSkin(palettes, skinProfile);
    }
    return palettes.map((palette) => ({ palette, fit: null }));
  }, [palettes, sortBySkin, skinProfile]);
  const fallback = useMemo(
    () =>
      palettes.length === 0 && theoryPalettes.length === 0
        ? findNearestColorWithPaletteSize(baseColor.hex, size, pairColor?.hex)
        : null,
    [palettes.length, theoryPalettes.length, baseColor.hex, size, pairColor?.hex]
  );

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
    <div className="animate-view-in flex min-h-dvh flex-col bg-transparent">
      <header className="atelier-bar safe-top sticky top-0 z-20 border-b border-[var(--rule-strong)] px-4 pb-3 shadow-[0_2px_10px_rgba(30,27,24,0.04)]">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to colour count"
              className="flex h-9 items-center gap-1 rounded-full bg-[var(--surface)] px-3 text-sm font-medium text-[var(--ink)] shadow-[var(--shadow-card)] transition-opacity hover:opacity-80"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              Count
            </button>

            <div className="flex min-w-0 items-center gap-1.5 rounded-full bg-[var(--surface)] py-1 pl-1.5 pr-3 shadow-[var(--shadow-card)]">
              <span
                className="h-5 w-5 shrink-0 rounded-full border border-black/10"
                style={{ backgroundColor: baseColor.hex }}
              />
              {pairColor && (
                <span
                  className="-ml-2.5 h-5 w-5 shrink-0 rounded-full border border-white"
                  style={{ backgroundColor: pairColor.hex }}
                />
              )}
              <span className="truncate text-xs font-medium text-[var(--ink)]">
                {pairColor
                  ? `${baseColor.name} + ${pairColor.name}`
                  : baseColor.name}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search dictionary colours"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)] transition-opacity hover:opacity-80"
            >
              <Search className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex shrink-0 rounded-full bg-[var(--paper-deep)] p-0.5"
              role="group"
              aria-label="Distinct colour count"
            >
              {SIZES.map((s) => {
                const active = s === size;
                const count = sizeCounts[s];
                const label =
                  isNeutralBase && count === 0
                    ? `${s} col (+6)`
                    : isNeutralBase && count < 4
                      ? `${s} col (${count}+6)`
                      : `${s} col (${count})`;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChangeSize(s)}
                    aria-pressed={active}
                    className={`tabular whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[var(--ink)] text-[#f6f4ef]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5">
              {skinProfile ? (
                <button
                  type="button"
                  onClick={() => setSortBySkin((prev) => !prev)}
                  aria-pressed={sortBySkin}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    sortBySkin
                      ? "bg-[var(--ink)] text-[#f6f4ef]"
                      : "bg-[var(--surface)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)]"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: getMonkSwatch(skinProfile.mst).hex }}
                  />
                  {sortBySkin ? "For my skin" : formatSkinProfileLabel(skinProfile)}
                </button>
              ) : (
                onOpenSkinTone && (
                  <button
                    type="button"
                    onClick={onOpenSkinTone}
                    className="shrink-0 whitespace-nowrap text-[11px] font-medium text-[var(--ink-secondary)] underline underline-offset-4 hover:text-[var(--ink)]"
                  >
                    Match skin
                  </button>
                )
              )}

              <button
                type="button"
                onClick={onScanAnother}
                className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--ink-secondary)] underline underline-offset-4 hover:text-[var(--ink)]"
              >
                Scan again
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 px-0.5">
          <h1 className="font-display text-2xl text-[var(--ink)]">
            {palettes.length > 0
              ? `${palettes.length} original ${size}-colour ${palettes.length === 1 ? "combination" : "combinations"}`
              : `${theoryPalettes.length} colour-theory ${size}-colour combos`}
          </h1>
          <span className="text-xs text-[var(--ink-muted)]">
            Tap any swatch to copy HEX
          </span>
        </div>

        {palettes.length === 0 && theoryPalettes.length === 0 ? (
          <div className="card-surface rounded-[18px] p-7 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">
              No {size}-colour combinations contain{" "}
              {pairColor
                ? `${baseColor.name} and ${pairColor.name}`
                : baseColor.name}
              .
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Switch colour count above or try a similar shade.
            </p>
            {fallback && (
              <button
                type="button"
                onClick={() => onSwitchBaseColor(fallback.color, size)}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--ink)] px-4 py-2.5 text-xs font-medium text-[#f6f4ef] hover:opacity-90"
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-white/30"
                  style={{ backgroundColor: fallback.color.hex }}
                />
                Try {fallback.color.name}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {rankedPalettes.map(({ palette, fit }) => {
              const isFav = favSet.has(palette.id);
              return (
                <article
                  key={palette.id}
                  className="card-lifted overflow-hidden rounded-[18px] p-1.5"
                >
                  {/* Woven dyed-cloth swatch band */}
                  <div
                    className="swatch-weave grid h-32 w-full overflow-hidden rounded-[12px]"
                    style={{
                      gridTemplateColumns: `repeat(${palette.colors.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {palette.colors.map((c) => {
                      const isBase = c.hex === baseColor.hex;
                      const isPair = !isBase && pairColor?.hex === c.hex;
                      const copied = copiedHex === c.hex;
                      const textColor = getReadableTextColor(c.hex);
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => void copyHex(c.hex)}
                          title={`Copy ${c.name} (${c.hex.toUpperCase()})`}
                          className="relative flex h-full w-full flex-col justify-between p-2.5 text-left transition-opacity hover:opacity-92"
                          style={{ backgroundColor: c.hex, color: textColor }}
                        >
                          <div className="flex items-start justify-between">
                            {(isBase || isPair) ? (
                              <span className="rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white">
                                {isBase ? "Base" : "2nd"}
                              </span>
                            ) : (
                              <span />
                            )}
                          </div>
                          {copied && (
                            <span className="inline-flex items-center gap-1 self-start rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">
                              <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                              Copied
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Stitched swatch-card footer */}
                  <div className="stitch-rule mx-2 mt-2" />
                  <div className="flex items-center justify-between px-2.5 pb-2 pt-2.5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-editorial tabular text-[26px] leading-none text-[var(--ink)]">
                        No. {palette.id}
                      </span>
                      <span className="tabular text-xs text-[var(--ink-muted)]">
                        {ownedHexes &&
                        palette.colors.some((c) => ownedHexes.has(c.hex))
                          ? `${palette.colors.filter((c) => ownedHexes.has(c.hex)).length}/${palette.size} owned`
                          : `${palette.size} colours`}
                      </span>
                      {fit?.label && (
                        <span className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink)]">
                          {fit.label}
                        </span>
                      )}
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
                        className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                          isFav
                            ? "bg-[var(--ink)] text-[#f6f4ef]"
                            : "bg-[var(--paper)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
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
                        className="rounded-full bg-[var(--paper)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper-deep)]"
                      >
                        View details
                      </button>
                    </div>
                  </div>

                  {/* Quiet single-column pigment list */}
                  <ul className="divide-y divide-[var(--rule)] px-4 pb-2">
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
                              className="h-3 w-3 shrink-0 rounded-full border border-black/15"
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
                            className="tabular inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
                          >
                            {copied ? (
                              <>
                                <Check className="h-3 w-3 text-[var(--ink)]" strokeWidth={2.2} />
                                <span className="text-[var(--ink)]">Copied</span>
                              </>
                            ) : (
                              <>
                                {c.hex.toUpperCase()}
                                <Copy className="h-3 w-3" strokeWidth={1.5} />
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

        {theoryPalettes.length > 0 && (
          <section className="mt-6 space-y-3" aria-label="Modern colour-theory combinations">
            <div className="flex items-baseline justify-between px-0.5">
              <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                Color-theory combos
              </h2>
              <span className="text-[11px] text-[var(--ink-muted)]">
                Modern OKLCH · Non-Sanzo
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {theoryPalettes.map((theory) => (
                <article
                  key={theory.id}
                  className="card-surface overflow-hidden rounded-[18px]"
                >
                  <div
                    className="grid h-24 w-full"
                    style={{
                      gridTemplateColumns: `repeat(${theory.colors.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {theory.colors.map((c) => {
                      const isBase =
                        c.hex.toLowerCase() === baseColor.hex.toLowerCase();
                      const ink = getReadableTextColor(c.hex);
                      return (
                        <button
                          key={`${theory.id}-${c.hex}`}
                          type="button"
                          onClick={() => void copyHex(c.hex)}
                          aria-label={`Copy ${c.name} hex code ${c.hex.toUpperCase()}`}
                          className="relative flex h-full w-full items-end justify-start p-2 text-left transition-opacity hover:opacity-90"
                          style={{ backgroundColor: c.hex, color: ink }}
                        >
                          {isBase && (
                            <span className="rounded-full bg-black/15 px-1.5 py-0.5 text-[9px] font-semibold">
                              Base
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="space-y-2 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-[15px] font-bold leading-none text-[var(--ink)]">
                            {theory.title}
                          </span>
                          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9.5px] font-semibold text-[var(--accent)]">
                            {theory.harmonyType}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-[var(--ink-muted)]">
                          {theory.explanation}
                        </p>
                      </div>
                      <span
                        className={`tabular shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          theory.grading.warning
                            ? "bg-[var(--warn-bg)] text-[var(--warn-ink)]"
                            : "bg-[var(--ink)] text-white"
                        }`}
                      >
                        Score {theory.grading.score}
                      </span>
                    </div>
                    <ul className="divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
                      {theory.colors.map((c) => {
                        const copied = copiedHex === c.hex;
                        return (
                          <li
                            key={`${theory.id}-row-${c.hex}`}
                            className="flex items-center justify-between gap-2 py-1.5"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                                style={{ backgroundColor: c.hex }}
                              />
                              <span className="truncate text-xs text-[var(--ink-secondary)]">
                                {c.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => void copyHex(c.hex)}
                              className="tabular inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            >
                              {copied ? "Copied" : c.hex.toUpperCase()}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      {activePalette && (
        <PaletteDetailSheet
          palette={activePalette}
          mode={mode}
          baseColorHex={baseColor.hex}
          pairColorHex={pairColor?.hex}
          ownedHexes={ownedHexes}
          isFavorite={favSet.has(activePalette.id)}
          onToggleFavorite={onToggleFavorite}
          slotAssignment={slotAssignments[activePalette.id]}
          onSaveSlotAssignment={onSaveSlotAssignment}
          onBuildOutfit={onBuildOutfit}
          onClose={() => setActivePalette(null)}
          primaryActionLabel="Scan another item"
          onPrimaryAction={onScanAnother}
        />
      )}
    </div>
  );
}
