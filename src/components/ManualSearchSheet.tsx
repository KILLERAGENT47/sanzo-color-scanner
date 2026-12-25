"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { searchSanzoColorsSmart } from "@/lib/color-aliases";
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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const results = useMemo(() => searchSanzoColorsSmart(query), [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-search-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-[24px] bg-[var(--surface)] shadow-2xl sm:rounded-[20px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[var(--rule-strong)]" />
        </div>

        <div className="flex items-center justify-between px-5 pb-3 pt-3.5">
          <div>
            <h2
              id="manual-search-title"
              className="font-display text-2xl leading-none text-[var(--ink)]"
            >
              Search colours
            </h2>
            <p className="tabular mt-1 text-xs text-[var(--ink-muted)]">
              159 dictionary colours by name or HEX
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close colour search"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-deep)]"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>

        <div className="px-5 pb-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              strokeWidth={1.6}
            />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or #HEX"
              autoFocus
              className="h-11 w-full rounded-full bg-[var(--paper)] pl-10 pr-10 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--paper-deep)] hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.9} />
              </button>
            )}
          </div>
        </div>

        <div className="safe-bottom flex-1 overflow-y-auto px-3 pb-3">
          {results.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-[var(--ink-muted)]">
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
                    className="flex w-full items-center gap-3.5 rounded-[12px] px-2.5 py-2.5 text-left transition-colors hover:bg-[var(--paper)]"
                  >
                    <span
                      className="h-11 w-11 shrink-0 rounded-[10px] border border-black/10"
                      style={{ backgroundColor: color.hex }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-medium text-[var(--ink)]">
                        {color.name}
                      </div>
                      <div className="tabular text-xs text-[var(--ink-muted)]">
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
