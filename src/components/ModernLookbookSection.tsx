"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Copy, X } from "lucide-react";
import modernData from "@/data/modern-lookbook.json";
import { hapticTap } from "@/lib/haptics";

export interface ModernSwatch {
  name: string;
  hex: string;
  rgb: number[];
  cmyk: number[];
  tac: number;
  oklch: number[];
  labD65: number[];
  role: string;
}

export interface ModernPalette {
  id: string;
  size: number;
  colors: string[];
  category: string;
  ratio: string;
  blueprint: string;
  deltaLSpan: number;
  maxWcag: number;
  minDeltaL: number;
  score: number;
  watchOut?: string;
}

const SWATCH_MAP = new Map<string, ModernSwatch>(
  (modernData.swatches as ModernSwatch[]).map((s) => [s.name, s])
);

const CATEGORIES = [
  "All",
  "Shorts",
  "Pants & Trousers",
  "Overcoats & Outerwear",
  "Shirts & Knitwear",
  "Suits & Blazers",
] as const;

export function ModernLookbookSection({
  query,
  sizeFilter,
}: {
  query: string;
  sizeFilter: "all" | 2 | 3 | 4;
}) {
  const [category, setCategory] = useState<string>("All");
  const [selected, setSelected] = useState<ModernPalette | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (modernData.palettes as ModernPalette[]).filter((p) => {
      if (sizeFilter !== "all" && p.size !== sizeFilter) return false;
      if (category !== "All" && p.category !== category) return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.blueprint.toLowerCase().includes(q) ||
        p.colors.some((name) => {
          const s = SWATCH_MAP.get(name);
          return (
            name.toLowerCase().includes(q) ||
            (s && s.hex.toLowerCase().includes(q))
          );
        })
      );
    });
  }, [query, sizeFilter, category]);

  const handleCopy = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      void hapticTap("light");
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(null), 1400);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="space-y-3">
      {/* Category filter strip */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                void hapticTap("light");
                setCategory(cat);
              }}
              aria-pressed={active}
              className={`btn-tactile shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-medium transition-colors ${
                active
                  ? "bg-[var(--ink)] text-white"
                  : "border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)]"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <div className="flex items-baseline justify-between px-0.5 text-xs text-[var(--ink-muted)]">
        <span className="tabular font-medium">
          {filtered.length} modern {filtered.length === 1 ? "combo" : "combos"}
        </span>
        <span className="text-[11px]">Non-Sanzo · Anti-mud scored</span>
      </div>

      {filtered.length === 0 ? (
        <div className="card-surface rounded-[18px] p-8 text-center">
          <p className="text-sm font-semibold text-[var(--ink)]">
            No modern combos match
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Try clearing your search or switching category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((palette) => {
            const swatches = palette.colors
              .map((n) => SWATCH_MAP.get(n))
              .filter((s): s is ModernSwatch => Boolean(s));
            const lowContrast = palette.minDeltaL < 4 || palette.maxWcag < 2.5;
            return (
              <button
                key={palette.id}
                type="button"
                onClick={() => {
                  void hapticTap("light");
                  setSelected(palette);
                }}
                className="btn-tactile card-surface group block overflow-hidden rounded-[18px] text-left"
              >
                <div
                  className="grid h-24 w-full"
                  style={{
                    gridTemplateColumns: `repeat(${swatches.length}, minmax(0, 1fr))`,
                  }}
                >
                  {swatches.map((sw) => (
                    <span
                      key={sw.name}
                      className="h-full w-full"
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
                <div className="space-y-1.5 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-display tabular text-[15px] font-bold text-[var(--ink)]">
                        {palette.id}
                      </span>
                      <span className="rounded-full bg-[var(--paper-deep)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                        {palette.ratio}
                      </span>
                    </div>
                    <span
                      className={`tabular inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        lowContrast
                          ? "bg-[var(--warn-bg)] text-[var(--warn-ink)]"
                          : "bg-[var(--paper)] text-[var(--ink)]"
                      }`}
                    >
                      {lowContrast && <AlertTriangle className="h-2.5 w-2.5" />}
                      Score {palette.score}
                    </span>
                  </div>
                  <p className="truncate text-xs font-medium text-[var(--ink)]">
                    {palette.colors.join(" · ")}
                  </p>
                  <p className="line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
                    {palette.blueprint}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Detail Modal Sheet */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modern-detail-title"
            className="animate-sheet-in safe-bottom flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] bg-[var(--surface)] shadow-2xl sm:rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--rule)] px-5 py-3.5">
              <div>
                <h2
                  id="modern-detail-title"
                  className="font-display text-xl font-bold text-[var(--ink)]"
                >
                  {selected.id} · {selected.category}
                </h2>
                <p className="text-[11.5px] text-[var(--ink-muted)]">
                  Ratio {selected.ratio} · Modern non-Sanzo lookbook
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close modern palette details"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-4 space-y-4">
              {/* Swatch bar */}
              <div
                className="grid h-24 w-full overflow-hidden rounded-[16px] border border-[var(--rule)]"
                style={{
                  gridTemplateColumns: `repeat(${selected.colors.length}, minmax(0, 1fr))`,
                }}
              >
                {selected.colors.map((name) => {
                  const sw = SWATCH_MAP.get(name);
                  return (
                    <div
                      key={name}
                      style={{ backgroundColor: sw?.hex ?? "#ccc" }}
                    />
                  );
                })}
              </div>

              {/* Quantitative Grading Strip */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-[12px] bg-[var(--paper)] p-2">
                  <div className="tabular font-display text-base font-bold text-[var(--ink)]">
                    {selected.score}
                  </div>
                  <div className="text-[9.5px] font-medium text-[var(--ink-muted)]">
                    Score
                  </div>
                </div>
                <div className="rounded-[12px] bg-[var(--paper)] p-2">
                  <div className="tabular font-display text-base font-bold text-[var(--ink)]">
                    {selected.deltaLSpan}
                  </div>
                  <div className="text-[9.5px] font-medium text-[var(--ink-muted)]">
                    ΔL Span
                  </div>
                </div>
                <div className="rounded-[12px] bg-[var(--paper)] p-2">
                  <div className="tabular font-display text-base font-bold text-[var(--ink)]">
                    {selected.maxWcag}
                  </div>
                  <div className="text-[9.5px] font-medium text-[var(--ink-muted)]">
                    WCAG
                  </div>
                </div>
                <div className="rounded-[12px] bg-[var(--paper)] p-2">
                  <div className="tabular font-display text-base font-bold text-[var(--ink)]">
                    {selected.minDeltaL}
                  </div>
                  <div className="text-[9.5px] font-medium text-[var(--ink-muted)]">
                    Min ΔL
                  </div>
                </div>
              </div>

              <div className="rounded-[12px] bg-[var(--paper)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                <span className="font-semibold text-[var(--ink)]">Outfit blueprint: </span>
                {selected.blueprint}
              </div>

              {selected.watchOut && (
                <div className="flex items-start gap-2 rounded-[12px] bg-[var(--warn-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--warn-ink)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{selected.watchOut}</span>
                </div>
              )}

              {/* Swatch list with HEX copy, OKLCH, CMYK & role */}
              <div className="space-y-2">
                {selected.colors.map((name) => {
                  const sw = SWATCH_MAP.get(name);
                  if (!sw) return null;
                  const copied = copiedHex === sw.hex;
                  return (
                    <div
                      key={sw.name}
                      className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--rule)] bg-[var(--surface)] px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="h-9 w-9 shrink-0 rounded-[10px] border border-black/15"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[var(--ink)]">
                            {sw.name}
                          </div>
                          <div className="truncate text-[10.5px] text-[var(--ink-muted)]">
                            {sw.role}
                          </div>
                          <div className="tabular text-[10px] text-[var(--ink-secondary)]">
                            OKLCH {sw.oklch[0]}, {sw.oklch[1]}, {sw.oklch[2]}° · TAC {sw.tac}%
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy(sw.hex)}
                        className="btn-tactile flex shrink-0 items-center gap-1 rounded-[10px] bg-[var(--paper)] px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-[var(--ink)]"
                      >
                        {copied ? (
                          <Check className="h-3 w-3 text-[#2c5e41]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {sw.hex}
                      </button>
                    </div>
                  );
                })}
              </div>

              <p className="text-center text-[10.5px] leading-relaxed text-[var(--ink-muted)]">
                Check outfits in indirect daylight &amp; mix matte with smooth fabrics for close values.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
