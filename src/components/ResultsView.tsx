"use client";

import { useState } from "react";
import { ArrowLeft, Check, Copy, Search, X } from "lucide-react";
import { getReadableTextColor } from "@/lib/color-space";
import { filterPalettesByColorAndSize } from "@/lib/palette-index";
import type { Palette, PaletteSize, SanzoColor } from "@/lib/types";

interface ResultsViewProps {
  baseColor: SanzoColor;
  size: PaletteSize;
  onChangeSize: (size: PaletteSize) => void;
  onBack: () => void;
  onScanAnother: () => void;
  onOpenSearch: () => void;
}

const SIZES: PaletteSize[] = [2, 3, 4];

export function ResultsView({
  baseColor,
  size,
  onChangeSize,
  onBack,
  onScanAnother,
  onOpenSearch,
}: ResultsViewProps) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [activePalette, setActivePalette] = useState<Palette | null>(null);

  const palettes = filterPalettesByColorAndSize(baseColor.hex, size);

  const copyHex = async (hex: string) => {
    const formatted = hex.toUpperCase();
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {
      // Fallback for older webviews without async clipboard API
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

            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-5 w-5 shrink-0 rounded-[2px] border border-black/15"
                style={{ backgroundColor: baseColor.hex }}
              />
              <span className="truncate text-sm font-medium text-[var(--ink)]">
                {baseColor.name}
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
                const count = filterPalettesByColorAndSize(baseColor.hex, s).length;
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
              No {size}-colour combinations contain {baseColor.name}.
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              Try switching to another distinct colour count above or choosing a
              neighbouring dictionary colour.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {palettes.map((palette) => (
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
                  <button
                    type="button"
                    onClick={() => setActivePalette(palette)}
                    className="text-xs font-medium text-[var(--ink-secondary)] underline underline-offset-4 transition-colors hover:text-[var(--ink)]"
                  >
                    View details
                  </button>
                </div>

                <div
                  className="grid h-24 w-full"
                  style={{
                    gridTemplateColumns: `repeat(${palette.colors.length}, minmax(0, 1fr))`,
                  }}
                >
                  {palette.colors.map((c) => {
                    const isBase = c.hex === baseColor.hex;
                    const textColor = getReadableTextColor(c.hex);
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => void copyHex(c.hex)}
                        title={`Copy ${c.name} (${c.hex.toUpperCase()})`}
                        className={`relative flex h-full w-full flex-col justify-end p-2 text-left transition-opacity hover:opacity-90 ${
                          isBase ? "ring-2 ring-inset ring-black/60" : ""
                        }`}
                        style={{ backgroundColor: c.hex, color: textColor }}
                      >
                        {isBase && (
                          <span className="absolute left-1.5 top-1.5 rounded-[2px] bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            Base
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <ul className="divide-y divide-[var(--rule)] px-3.5 py-1">
                  {palette.colors.map((c) => {
                    const isBase = c.hex === baseColor.hex;
                    const copied = copiedHex === c.hex;
                    return (
                      <li
                        key={c.hex}
                        className="flex items-center justify-between gap-2 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`h-3 w-3 shrink-0 rounded-[2px] border ${
                              isBase ? "border-[var(--ink)]" : "border-black/15"
                            }`}
                            style={{ backgroundColor: c.hex }}
                          />
                          <span
                            className={`truncate text-xs ${
                              isBase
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
            ))}
          </div>
        )}
      </main>

      {activePalette && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="palette-detail-title"
          onClick={() => setActivePalette(null)}
        >
          <div
            className="animate-sheet-in safe-bottom max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[10px] border border-[var(--rule)] bg-[var(--surface)] sm:rounded-[10px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-[var(--rule)] bg-[var(--surface)] px-4 py-3.5">
              <div>
                <h2
                  id="palette-detail-title"
                  className="tabular text-base font-semibold text-[var(--ink)]"
                >
                  Combination No. {activePalette.id}
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  {activePalette.size} distinct colours in source palette
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePalette(null)}
                aria-label="Close palette details"
                className="flex h-9 w-9 items-center justify-center rounded-[6px] border border-[var(--rule)] text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            <div className="space-y-3 p-4">
              {activePalette.colors.map((c) => {
                const isBase = c.hex === baseColor.hex;
                const copied = copiedHex === c.hex;
                return (
                  <div
                    key={c.hex}
                    className={`flex gap-3.5 rounded-[8px] border p-3 ${
                      isBase ? "border-[var(--ink)]" : "border-[var(--rule)]"
                    }`}
                  >
                    <div
                      className="h-18 w-18 shrink-0 rounded-[4px] border border-black/10"
                      style={{ backgroundColor: c.hex }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-[var(--ink)]">
                          {c.name}
                        </span>
                        {isBase && (
                          <span className="shrink-0 rounded-[3px] bg-[var(--ink)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--paper)]">
                            Base
                          </span>
                        )}
                      </div>
                      <div className="tabular mt-1 space-y-0.5 text-xs text-[var(--ink-secondary)]">
                        <div>RGB {c.rgb.join(", ")}</div>
                        <div>CMYK {c.cmyk.join(", ")}</div>
                        <div>
                          Lab {c.labD50.map((v) => v.toFixed(1)).join(", ")} (D50)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyHex(c.hex)}
                        className="tabular mt-2 inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--rule)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink)]"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5" strokeWidth={2} />
                            Copied {c.hex.toUpperCase()}
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                            Copy {c.hex.toUpperCase()}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}

              <p className="rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] p-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Tip: Multiple garments can share any colour above. For example,
                wearing three garments across these {activePalette.size} colours
                keeps the outfit strictly inside Combination No.{" "}
                {activePalette.id}.
              </p>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActivePalette(null)}
                  className="h-11 flex-1 rounded-[6px] border border-[var(--rule)] text-sm font-medium text-[var(--ink)] hover:bg-[var(--paper)]"
                >
                  Select another
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivePalette(null);
                    onScanAnother();
                  }}
                  className="h-11 flex-1 rounded-[6px] bg-[var(--ink)] text-sm font-medium text-[var(--paper)] hover:bg-[#2a2a28]"
                >
                  Scan another item
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
