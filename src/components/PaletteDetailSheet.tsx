"use client";

import { useState } from "react";
import { Bookmark, Check, Copy, X } from "lucide-react";
import { buildDefaultAssignment, SlotVisualizer } from "@/components/SlotVisualizer";
import { MODE_CONFIG } from "@/lib/modes";
import type { AppMode, Palette, SlotAssignment } from "@/lib/types";

interface PaletteDetailSheetProps {
  palette: Palette;
  mode: AppMode;
  baseColorHex?: string;
  pairColorHex?: string | null;
  isFavorite: boolean;
  onToggleFavorite: (id: number) => void;
  slotAssignment?: SlotAssignment;
  onSaveSlotAssignment: (paletteId: number, next: SlotAssignment) => void;
  onClose: () => void;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
}

export function PaletteDetailSheet({
  palette,
  mode,
  baseColorHex,
  pairColorHex,
  isFavorite,
  onToggleFavorite,
  slotAssignment,
  onSaveSlotAssignment,
  onClose,
  primaryActionLabel,
  onPrimaryAction,
}: PaletteDetailSheetProps) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const config = MODE_CONFIG[mode];
  const currentAssignment = slotAssignment ?? buildDefaultAssignment(palette);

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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="palette-detail-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in safe-bottom max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[10px] border border-[var(--rule)] bg-[var(--surface)] sm:rounded-[10px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--rule)] bg-[var(--surface)] px-4 py-3.5">
          <div>
            <h2
              id="palette-detail-title"
              className="tabular text-base font-semibold text-[var(--ink)]"
            >
              Combination No. {palette.id}
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              {palette.size} distinct colours · {config.label} mode
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(palette.id)}
              aria-pressed={isFavorite}
              aria-label={
                isFavorite
                  ? `Remove Combination No. ${palette.id} from saved`
                  : `Save Combination No. ${palette.id}`
              }
              className={`flex h-9 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition-colors ${
                isFavorite
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                  : "border-[var(--rule)] text-[var(--ink)] hover:bg-[var(--paper)]"
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                strokeWidth={1.7}
                fill={isFavorite ? "currentColor" : "none"}
              />
              {isFavorite ? "Saved" : "Save"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close palette details"
              className="flex h-9 w-9 items-center justify-center rounded-[6px] border border-[var(--rule)] text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-4">
          <SlotVisualizer
            palette={palette}
            mode={mode}
            assignment={currentAssignment}
            onChange={(next) => onSaveSlotAssignment(palette.id, next)}
          />

          <div className="space-y-2.5">
            {palette.colors.map((c) => {
              const isBase = baseColorHex !== undefined && c.hex === baseColorHex;
              const isPair =
                !isBase && pairColorHex != null && c.hex === pairColorHex;
              const copied = copiedHex === c.hex;
              return (
                <div
                  key={c.hex}
                  className={`flex gap-3.5 rounded-[8px] border p-3 ${
                    isBase || isPair
                      ? "border-[var(--ink)]"
                      : "border-[var(--rule)]"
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
                      {isPair && (
                        <span className="shrink-0 rounded-[3px] border border-[var(--ink)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink)]">
                          2nd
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
          </div>

          <p className="rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] p-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {config.tipText(palette.size, palette.id)}
          </p>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-11 flex-1 rounded-[6px] border border-[var(--rule)] text-sm font-medium text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              Close
            </button>
            {onPrimaryAction && primaryActionLabel && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPrimaryAction();
                }}
                className="h-11 flex-1 rounded-[6px] bg-[var(--ink)] text-sm font-medium text-[var(--paper)] hover:bg-[#2a2a28]"
              >
                {primaryActionLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
