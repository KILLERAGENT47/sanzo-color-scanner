"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Bookmark, Search } from "lucide-react";
import { PaletteDetailSheet } from "@/components/PaletteDetailSheet";
import { SWATCH_FAMILIES } from "@/lib/modes";
import { browsePalettes } from "@/lib/palette-index";
import type { AppMode, Palette, PaletteSize, SlotAssignment } from "@/lib/types";

interface BrowseViewProps {
  mode: AppMode;
  initialFavoritesOnly?: boolean;
  favoriteIds: readonly number[];
  onToggleFavorite: (id: number) => void;
  slotAssignments: Record<number, SlotAssignment>;
  onSaveSlotAssignment: (paletteId: number, next: SlotAssignment) => void;
  onBack: () => void;
}

const SIZE_FILTERS: Array<PaletteSize | "all"> = ["all", 2, 3, 4];
const PAGE_STEP = 36;

export function BrowseView({
  mode,
  initialFavoritesOnly = false,
  favoriteIds,
  onToggleFavorite,
  slotAssignments,
  onSaveSlotAssignment,
  onBack,
}: BrowseViewProps) {
  const [size, setSize] = useState<PaletteSize | "all">("all");
  const [swatch, setSwatch] = useState<number | "all">("all");
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(initialFavoritesOnly);
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [activePalette, setActivePalette] = useState<Palette | null>(null);

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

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

  const shown = filtered.slice(0, visibleCount);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--paper)]">
      <header className="safe-top sticky top-0 z-20 border-b border-[var(--rule)] bg-[var(--surface)] px-4 pb-3">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to home"
              className="flex h-9 items-center gap-1 rounded-[6px] border border-[var(--rule)] px-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
              Home
            </button>
            <span className="text-sm font-medium text-[var(--ink)]">
              {favoritesOnly ? "Saved combinations" : "Browse 348 palettes"}
            </span>
            <button
              type="button"
              onClick={() => {
                setFavoritesOnly((prev) => !prev);
                setVisibleCount(PAGE_STEP);
              }}
              aria-pressed={favoritesOnly}
              className={`tabular flex h-9 items-center gap-1 rounded-[6px] border px-2.5 text-xs font-medium transition-colors ${
                favoritesOnly
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                  : "border-[var(--rule)] text-[var(--ink)] hover:bg-[var(--paper)]"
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

          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              strokeWidth={1.6}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_STEP);
              }}
              placeholder="Search No. 176, colour name, or #HEX"
              className="h-10 w-full rounded-[6px] border border-[var(--rule-strong)] bg-[var(--paper)] pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus:outline-none"
            />
          </div>

          <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5">
            <div className="inline-flex shrink-0 rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] p-0.5">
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
                    className={`tabular rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[var(--ink)] text-[var(--paper)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {s === "all" ? "All" : `${s}`}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setSwatch("all");
                setVisibleCount(PAGE_STEP);
              }}
              aria-pressed={swatch === "all"}
              className={`shrink-0 rounded-[5px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                swatch === "all"
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                  : "border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)]"
              }`}
            >
              Any family
            </button>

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
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                      : "border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)]"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-[2px] border border-black/15"
                    style={{ backgroundColor: family.previewHex }}
                  />
                  {family.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-12">
        <div className="mb-3 flex items-baseline justify-between">
          <h1 className="tabular text-sm font-medium text-[var(--ink)]">
            {filtered.length} {filtered.length === 1 ? "combination" : "combinations"}
          </h1>
          <span className="text-xs text-[var(--ink-muted)]">
            Tap a card for 1–4 slots
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-6 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">
              {favoritesOnly
                ? "No saved combinations yet"
                : "No palettes match your filters"}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              {favoritesOnly
                ? "Tap the bookmark icon on any combination to keep it here for offline reference."
                : "Try clearing the search query or switching to another palette size or family."}
            </p>
            {(favoritesOnly || query || size !== "all" || swatch !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setFavoritesOnly(false);
                  setQuery("");
                  setSize("all");
                  setSwatch("all");
                  setVisibleCount(PAGE_STEP);
                }}
                className="mt-4 h-9 rounded-[6px] border border-[var(--ink)] px-4 text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                Show all 348 palettes
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {shown.map((palette) => {
                const isFav = favSet.has(palette.id);
                return (
                  <article
                    key={palette.id}
                    className="overflow-hidden rounded-[8px] border border-[var(--rule)] bg-[var(--surface)]"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--rule)] px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setActivePalette(palette)}
                        className="flex items-center gap-2 text-left"
                      >
                        <span className="tabular text-sm font-semibold text-[var(--ink)]">
                          No. {palette.id}
                        </span>
                        <span className="tabular text-xs text-[var(--ink-muted)]">
                          {palette.size} colours
                        </span>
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
                    </div>

                    <button
                      type="button"
                      onClick={() => setActivePalette(palette)}
                      className="block w-full text-left"
                    >
                      <div
                        className="grid h-16 w-full"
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
                      </div>
                      <div className="truncate px-3 py-2 text-[11px] text-[var(--ink-secondary)]">
                        {palette.colors.map((c) => c.name).join(" · ")}
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>

            {visibleCount < filtered.length && (
              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_STEP)}
                  className="tabular h-10 rounded-[6px] border border-[var(--rule-strong)] bg-[var(--surface)] px-5 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink)]"
                >
                  Show more ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {activePalette && (
        <PaletteDetailSheet
          palette={activePalette}
          mode={mode}
          isFavorite={favSet.has(activePalette.id)}
          onToggleFavorite={onToggleFavorite}
          slotAssignment={slotAssignments[activePalette.id]}
          onSaveSlotAssignment={onSaveSlotAssignment}
          onClose={() => setActivePalette(null)}
        />
      )}
    </div>
  );
}
