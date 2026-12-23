"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { searchColors } from "@/lib/palette-index";
import type { SanzoColor } from "@/lib/types";

interface ManualSearchSheetProps {
  open: boolean;
  onClose: () => void;
  onSelectColor: (color: SanzoColor) => void;
}

export function ManualSearchSheet({
  open,
  onClose,
  onSelectColor,
}: ManualSearchSheetProps) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchColors(query), [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-search-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-[10px] border border-[var(--rule)] bg-[var(--surface)] sm:rounded-[10px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--rule)] px-4 py-3.5">
          <div>
            <h2
              id="manual-search-title"
              className="text-base font-semibold text-[var(--ink)]"
            >
              Search dictionary colours
            </h2>
            <p className="tabular text-xs text-[var(--ink-muted)]">
              159 original colours by name or HEX
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close colour search"
            className="flex h-9 w-9 items-center justify-center rounded-[6px] border border-[var(--rule)] text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="border-b border-[var(--rule)] px-4 py-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              strokeWidth={1.6}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or #HEX"
              autoFocus
              className="h-10 w-full rounded-[6px] border border-[var(--rule-strong)] bg-[var(--paper)] pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus:outline-none"
            />
          </div>
        </div>

        <div className="safe-bottom flex-1 overflow-y-auto px-2 py-2">
          {results.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-[var(--ink-muted)]">
              No dictionary colours match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--rule)]">
              {results.map((color) => (
                <li key={color.hex}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectColor(color);
                      onClose();
                    }}
                    className="flex w-full items-center gap-3 rounded-[6px] px-3 py-2.5 text-left transition-colors hover:bg-[var(--paper)]"
                  >
                    <span
                      className="h-10 w-10 shrink-0 rounded-[4px] border border-black/10"
                      style={{ backgroundColor: color.hex }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-[var(--ink)]">
                        {color.name}
                      </div>
                      <div className="tabular text-xs text-[var(--ink-secondary)]">
                        {color.hex.toUpperCase()} · {color.combinations.length}{" "}
                        combinations
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
