"use client";

import { useMemo, useState } from "react";
import { Bookmark, Search, X } from "lucide-react";
import { BottomNav, type NavTab } from "@/components/BottomNav";
import { ModernLookbookSection } from "@/components/ModernLookbookSection";
import { PaletteDetailSheet } from "@/components/PaletteDetailSheet";
import { SWATCH_FAMILIES } from "@/lib/modes";
import { browsePalettes } from "@/lib/palette-index";
import {
  formatSkinProfileLabel,
  getDepthGroup,
  getMonkSwatch,
  getSkinStyleGuide,
  sortPalettesForSkin,
  type SkinPaletteFit,
} from "@/lib/skin-tone";
import type {
  AppMode,
  Palette,
  PaletteSize,
  SkinToneProfile,
  SlotAssignment,
} from "@/lib/types";

interface BrowseViewProps {
  mode: AppMode;
  initialFavoritesOnly?: boolean;
  initialForMySkin?: boolean;
  favoriteIds: readonly number[];
  ownedHexes?: ReadonlySet<string>;
  skinProfile?: SkinToneProfile | null;
  onOpenSkinTone?: () => void;
  onToggleFavorite: (id: number) => void;
  slotAssignments: Record<number, SlotAssignment>;
  onSaveSlotAssignment: (paletteId: number, next: SlotAssignment) => void;
  onBuildOutfit?: (palette: Palette) => void;
  onBack: () => void;
  onSwitchTab: (tab: NavTab) => void;
}

const SIZE_FILTERS: Array<PaletteSize | "all"> = ["all", 2, 3, 4];
const PAGE_STEP = 36;

export function BrowseView({
  mode,
  initialFavoritesOnly = false,
  initialForMySkin = false,
  favoriteIds,
  ownedHexes,
  skinProfile = null,
  onOpenSkinTone,
  onToggleFavorite,
  slotAssignments,
  onSaveSlotAssignment,
  onBuildOutfit,
  onBack,
  onSwitchTab,
}: BrowseViewProps) {
  const [size, setSize] = useState<PaletteSize | "all">("all");
  const [collection, setCollection] = useState<"sanzo" | "modern">("sanzo");
  const [swatch, setSwatch] = useState<number | "all">("all");
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(initialFavoritesOnly);
  const [forMySkin, setForMySkin] = useState(
    Boolean(initialForMySkin && skinProfile)
  );
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [activePalette, setActivePalette] = useState<Palette | null>(null);

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const skinActive = Boolean(forMySkin && skinProfile);

  const filtered = useMemo(
    () =>
      browsePalettes({
        size,
        swatch,
        query,
        favoritesOnly,
        favoriteIds: favSet,
      }),
    [size, swatch, query, favoritesOnly, favSet]
  );

  const rankedItems = useMemo<
    readonly { palette: Palette; fit: SkinPaletteFit | null }[]
  >(() => {
    if (skinActive && skinProfile) {
      return sortPalettesForSkin(filtered, skinProfile);
    }
    return filtered.map((palette) => ({ palette, fit: null }));
  }, [filtered, skinActive, skinProfile]);

  const skinGuide = useMemo(
    () =>
      skinProfile
        ? getSkinStyleGuide(getDepthGroup(skinProfile.mst), skinProfile.undertone)
        : null,
    [skinProfile]
  );

  const shown = rankedItems.slice(0, visibleCount);

  return (
    <div className="animate-view-in flex min-h-dvh flex-col bg-transparent">
      <header className="atelier-bar safe-top sticky top-0 z-20 border-b border-[var(--rule-strong)] px-4 pb-3 shadow-[0_2px_10px_rgba(30,27,24,0.04)]">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-editorial text-[34px] leading-none text-[var(--ink)]">
              {favoritesOnly ? "Saved combinations" : "Dictionary"}
            </span>
            <button
              type="button"
              onClick={() => {
                setFavoritesOnly((prev) => !prev);
                setCollection("sanzo");
                setVisibleCount(PAGE_STEP);
              }}
              aria-pressed={favoritesOnly}
              aria-label={`Filter saved combinations (${favoriteIds.length})`}
              className={`tabular flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
                favoritesOnly
                  ? "bg-[var(--ink)] text-[#f6f4ef]"
                  : "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)]"
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                strokeWidth={1.7}
                fill={favoritesOnly ? "currentColor" : "none"}
              />
              {favoriteIds.length}
            </button>
          </div>

          {!favoritesOnly && (
            <div
              role="group"
              aria-label="Lookbook collection"
              className="mt-2.5 grid grid-cols-2 gap-1 rounded-[12px] bg-[var(--paper-deep)] p-1"
            >
              <button
                type="button"
                onClick={() => setCollection("sanzo")}
                aria-pressed={collection === "sanzo"}
                className={`rounded-[9px] py-1.5 text-xs font-semibold transition-colors ${
                  collection === "sanzo"
                    ? "bg-[var(--ink)] text-white"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                Sanzo 348
              </button>
              <button
                type="button"
                onClick={() => setCollection("modern")}
                aria-pressed={collection === "modern"}
                className={`rounded-[9px] py-1.5 text-xs font-semibold transition-colors ${
                  collection === "modern"
                    ? "bg-[var(--ink)] text-white"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                Modern 30
              </button>
            </div>
          )}

          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              strokeWidth={1.6}
            />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_STEP);
              }}
              placeholder="Search No. 176, colour, or #HEX"
              className="h-10 w-full rounded-full bg-[var(--surface)] pl-10 pr-10 text-sm text-[var(--ink)] shadow-[var(--shadow-card)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--paper-deep)] hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.8} />
              </button>
            )}
          </div>

          {/* Single sleek horizontal filter strip */}
          <div className="no-scrollbar mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5">
            {skinProfile && (
              <button
                type="button"
                onClick={() => {
                  setForMySkin((prev) => !prev);
                  setVisibleCount(PAGE_STEP);
                }}
                aria-pressed={skinActive}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  skinActive
                    ? "bg-[var(--ink)] text-[#f6f4ef]"
                    : "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)] hover:bg-[var(--surface-subtle)]"
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: getMonkSwatch(skinProfile.mst).hex }}
                />
                For my skin
              </button>
            )}

            <div className="inline-flex shrink-0 rounded-full bg-[var(--paper-deep)] p-0.5">
              {SIZE_FILTERS.map((s) => {
                const active = size === s;
                return (
                  <button
                    key={String(s)}
                    type="button"
                    onClick={() => {
                      setSize(s);
                      setVisibleCount(PAGE_STEP);
                    }}
                    aria-pressed={active}
                    className={`tabular rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[var(--ink)] text-[#f6f4ef]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {s === "all" ? "All" : `${s}`}
                  </button>
                );
              })}
            </div>

            {SWATCH_FAMILIES.map((family) => {
              const active = swatch === family.id;
              return (
                <button
                  key={family.id}
                  type="button"
                  onClick={() => {
                    setSwatch(active ? "all" : family.id);
                    setVisibleCount(PAGE_STEP);
                  }}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--ink)] text-[#f6f4ef]"
                      : "bg-[var(--surface)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)] hover:text-[var(--ink)]"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: family.previewHex }}
                  />
                  {family.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="pb-tab-bar mx-auto w-full max-w-2xl flex-1 px-4 pt-4">
        {collection === "modern" && !favoritesOnly ? (
          <ModernLookbookSection query={query} sizeFilter={size} />
        ) : (
        <>
        {skinActive && skinProfile && skinGuide && (
          <div className="mb-3 flex items-start justify-between gap-3 rounded-[14px] bg-[var(--surface)] px-3.5 py-2.5 shadow-[var(--shadow-card)]">
            <div className="flex min-w-0 items-start gap-2.5">
              <span
                className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-black/15"
                style={{ backgroundColor: getMonkSwatch(skinProfile.mst).hex }}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--ink)]">
                  Best for {formatSkinProfileLabel(skinProfile)}
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                  Top picks near your face: {skinGuide.tops.slice(0, 4).join(", ")}.
                </p>
              </div>
            </div>
            {onOpenSkinTone && (
              <button
                type="button"
                onClick={onOpenSkinTone}
                className="shrink-0 text-[11px] font-medium text-[var(--ink)] underline underline-offset-2"
              >
                Edit
              </button>
            )}
          </div>
        )}

        <div className="mb-3 flex items-baseline justify-between px-0.5">
          <h1 className="tabular text-xs font-medium text-[var(--ink-secondary)]">
            {filtered.length}{" "}
            {filtered.length === 1 ? "combination" : "combinations"}
          </h1>
          <span className="text-xs text-[var(--ink-muted)]">
            Tap a plate for 1–4 slots
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="card-surface rounded-[18px] p-8 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">
              {favoritesOnly
                ? "No saved combinations yet"
                : "No palettes match your filters"}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {favoritesOnly
                ? "Bookmark any combination to keep it handy offline."
                : "Clear your search or try another colour family."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (favoritesOnly) {
                    setFavoritesOnly(false);
                    setQuery("");
                    setSize("all");
                    setSwatch("all");
                  } else {
                    setQuery("");
                    setSize("all");
                    setSwatch("all");
                  }
                  setVisibleCount(PAGE_STEP);
                }}
                className="h-10 rounded-full bg-[var(--ink)] px-5 text-xs font-medium text-[#f6f4ef] hover:opacity-90"
              >
                Show all 348 palettes
              </button>
              <button
                type="button"
                onClick={onBack}
                className="h-10 rounded-full bg-[var(--paper-deep)] px-4 text-xs font-medium text-[var(--ink)] hover:opacity-90"
              >
                Scan a colour
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Compact 2-column gallery grid on mobile — like flipping through the real pocket book */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {shown.map(({ palette, fit }) => {
                const isFav = favSet.has(palette.id);
                const ownedCount = ownedHexes
                  ? palette.colors.filter((c) => ownedHexes.has(c.hex)).length
                  : 0;
                return (
                  <article
                    key={palette.id}
                    className="btn-tactile card-surface flex flex-col overflow-hidden rounded-[16px] p-1"
                  >
                    <button
                      type="button"
                      onClick={() => setActivePalette(palette)}
                      className="block w-full text-left"
                    >
                      <div
                        className="swatch-weave relative grid h-24 w-full overflow-hidden rounded-[11px]"
                        style={{
                          gridTemplateColumns: `repeat(${palette.colors.length}, minmax(0, 1fr))`,
                        }}
                      >
                        {palette.colors.map((c) => (
                          <span
                            key={c.hex}
                            style={{ backgroundColor: c.hex }}
                            title={`${c.name} (${c.hex.toUpperCase()})`}
                          />
                        ))}
                        {ownedCount > 0 ? (
                          <span className="tabular absolute left-1.5 top-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white">
                            {ownedCount}/{palette.size} own
                          </span>
                        ) : fit?.label ? (
                          <span className="absolute left-1.5 top-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white">
                            {fit.label}
                          </span>
                        ) : null}
                      </div>
                    </button>

                    <div className="stitch-rule mx-1.5 mt-1.5 opacity-60" />
                    <div className="flex flex-1 flex-col justify-between gap-1 px-2 pb-1.5 pt-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setActivePalette(palette)}
                          className="font-editorial tabular text-[19px] leading-none text-[var(--ink)]"
                        >
                          No. {palette.id}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(palette.id)}
                          aria-pressed={isFav}
                          aria-label={
                            isFav
                              ? `Remove Combination No. ${palette.id} from saved`
                              : `Save Combination No. ${palette.id}`
                          }
                          className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                            isFav
                              ? "bg-[var(--ink)] text-[#f6f4ef]"
                              : "text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                          }`}
                        >
                          <Bookmark
                            className="h-3.5 w-3.5"
                            strokeWidth={1.7}
                            fill={isFav ? "currentColor" : "none"}
                          />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActivePalette(palette)}
                        className="truncate text-left text-[11px] text-[var(--ink-muted)]"
                      >
                        {palette.colors.map((c) => c.name).join(" · ")}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {visibleCount < filtered.length && (
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_STEP)}
                  className="tabular h-10 rounded-full bg-[var(--surface)] px-6 text-xs font-medium text-[var(--ink)] shadow-[var(--shadow-card)] transition-opacity hover:opacity-80"
                >
                  Show more ({filtered.length - visibleCount} left)
                </button>
              </div>
            )}
          </>
        )}
        </>
        )}
      </main>

      <BottomNav
        active={favoritesOnly ? "saved" : "browse"}
        savedCount={favoriteIds.length}
        onSelect={(tab) => {
          if (tab === "saved") {
            setFavoritesOnly(true);
            setVisibleCount(PAGE_STEP);
          } else if (tab === "browse") {
            setFavoritesOnly(false);
            setVisibleCount(PAGE_STEP);
          } else {
            onSwitchTab(tab);
          }
        }}
      />

      {activePalette && (
        <PaletteDetailSheet
          palette={activePalette}
          mode={mode}
          ownedHexes={ownedHexes}
          isFavorite={favSet.has(activePalette.id)}
          onToggleFavorite={onToggleFavorite}
          slotAssignment={slotAssignments[activePalette.id]}
          onSaveSlotAssignment={onSaveSlotAssignment}
          onBuildOutfit={onBuildOutfit}
          onClose={() => setActivePalette(null)}
        />
      )}
    </div>
  );
}
