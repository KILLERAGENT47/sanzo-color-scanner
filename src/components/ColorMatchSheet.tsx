"use client";

import { useState } from "react";
import { ArrowLeft, Check, Search } from "lucide-react";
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
  onBack: () => void;
  onConfirm: (color: SanzoColor, tag?: string) => void;
  onOpenSearch: () => void;
}

export function ColorMatchSheet({
  sampled,
  matches,
  mode,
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
    <div className="flex min-h-dvh flex-col bg-[var(--paper)]">
      <header className="safe-top flex items-center justify-between border-b border-[var(--rule)] bg-[var(--surface)] px-4 pb-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to region selection"
          className="flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--rule)] px-3 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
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
          className="flex h-9 w-9 items-center justify-center rounded-[6px] border border-[var(--rule)] text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
        >
          <Search className="h-4 w-4" strokeWidth={1.6} />
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-5">
        <section className="overflow-hidden rounded-[8px] border border-[var(--rule)] bg-[var(--surface)]">
          <div className="grid grid-cols-2">
            <div className="flex flex-col border-r border-[var(--rule)]">
              <div
                className="h-24 w-full"
                style={{ backgroundColor: sampled.hex }}
              />
              <div className="p-3">
                <div className="text-xs text-[var(--ink-muted)]">Sampled</div>
                <div className="tabular mt-0.5 text-sm font-medium text-[var(--ink)]">
                  {sampled.hex.toUpperCase()}
                </div>
              </div>
            </div>
            <div className="flex flex-col">
              <div
                className="h-24 w-full"
                style={{ backgroundColor: selectedColor?.hex ?? "#e0e0dc" }}
              />
              <div className="p-3">
                <div className="text-xs text-[var(--ink-muted)]">Selected</div>
                <div className="truncate text-sm font-medium text-[var(--ink)]">
                  {selectedColor?.name ?? "None"}
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="rounded-[6px] border border-[var(--warn-rule)] bg-[var(--warn-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--warn-ink)]">
          Camera lighting and white balance affect colour reading. Compare the
          swatch against your {config.itemNoun} in daylight and pick the closest
          match.
        </div>

        <section aria-label="Three closest dictionary matches">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium text-[var(--ink)]">
              Top 3 matches (CIEDE2000)
            </h2>
            <span className="tabular text-xs text-[var(--ink-muted)]">
              Lower ΔE = closer
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {matches.map((match) => {
              const isSelected = match.color.hex === selectedHex;
              return (
                <button
                  key={match.color.hex}
                  type="button"
                  onClick={() => setSelectedHex(match.color.hex)}
                  aria-pressed={isSelected}
                  className={`flex w-full items-center gap-3.5 rounded-[8px] border p-3 text-left transition-colors ${
                    isSelected
                      ? "border-[var(--ink)] bg-[var(--surface)]"
                      : "border-[var(--rule)] bg-[var(--surface)] hover:border-[var(--rule-strong)]"
                  }`}
                >
                  <span
                    className="h-14 w-14 shrink-0 rounded-[4px] border border-black/10"
                    style={{ backgroundColor: match.color.hex }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-[var(--ink)]">
                      {match.color.name}
                    </div>
                    <div className="tabular mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {match.color.hex.toUpperCase()} · ΔE {match.deltaE.toFixed(1)}
                    </div>
                    <div className="mt-1 text-xs text-[var(--ink-muted)]">
                      {match.confidenceLabel} · {match.color.combinations.length}{" "}
                      combinations
                    </div>
                  </div>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                      isSelected
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                        : "border-[var(--rule-strong)]"
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={2.2} />}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-label="Optional item label">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-xs font-medium text-[var(--ink-secondary)]">
              Label this {config.itemNoun} (optional)
            </h2>
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag(undefined)}
                className="text-[11px] text-[var(--ink-muted)] underline underline-offset-2"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {config.tags.map((tag) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(active ? undefined : tag)}
                  aria-pressed={active}
                  className={`rounded-[5px] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                      : "border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--rule-strong)]"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </section>

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-[6px] border border-[var(--rule)] bg-[var(--surface)] text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--rule-strong)] hover:text-[var(--ink)]"
        >
          <Search className="h-4 w-4" strokeWidth={1.6} />
          Choose a different colour manually
        </button>
      </main>

      <footer className="safe-bottom border-t border-[var(--rule)] bg-[var(--surface)] px-4 pt-4">
        <div className="mx-auto max-w-md">
          <button
            type="button"
            disabled={!selectedColor}
            onClick={() => selectedColor && onConfirm(selectedColor, selectedTag)}
            className="h-12 w-full rounded-[6px] bg-[var(--ink)] px-5 text-sm font-medium text-[var(--paper)] transition-colors hover:bg-[#2a2a28] disabled:opacity-40"
          >
            Confirm {selectedColor?.name ?? "colour"}
          </button>
        </div>
      </footer>
    </div>
  );
}
