"use client";

import { useState } from "react";
import { Bookmark, Check, ChevronDown, ChevronUp, Copy, X } from "lucide-react";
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
  const [showSpecs, setShowSpecs] = useState(false);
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="palette-detail-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in safe-bottom max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[24px] bg-[var(--surface)] shadow-2xl sm:rounded-[20px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle drag handle on mobile */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[var(--rule-strong)]" />
        </div>

        <div className="sticky top-0 z-10 flex items-center justify-between bg-[var(--surface)]/95 px-5 pb-3 pt-3.5 backdrop-blur-sm">
          <div>
            <h2
              id="palette-detail-title"
              className="font-display tabular text-[26px] leading-none text-[var(--ink)]"
            >
              Combination No. {palette.id}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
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
              className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors ${
                isFavorite
                  ? "bg-[var(--ink)] text-[#f6f4ef]"
                  : "bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-deep)]"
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
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-deep)]"
            >
              <X className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>
        </div>

        <div className="space-y-5 px-5 pb-4 pt-1">
          <SlotVisualizer
            palette={palette}
            mode={mode}
            assignment={currentAssignment}
            onChange={(next) => onSaveSlotAssignment(palette.id, next)}
          />

          {/* Clean single-list colour reference with tap-to-copy HEX */}
          <div className="divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
            {palette.colors.map((c) => {
              const isBase = baseColorHex !== undefined && c.hex === baseColorHex;
              const isPair =
                !isBase && pairColorHex != null && c.hex === pairColorHex;
              const copied = copiedHex === c.hex;
              return (
                <div
                  key={c.hex}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-9 w-9 shrink-0 rounded-[8px] border border-black/10"
                      style={{ backgroundColor: c.hex }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-[var(--ink)]">
                          {c.name}
                        </span>
                        {isBase && (
                          <span className="shrink-0 rounded-full bg-[var(--ink)] px-1.5 py-0.5 text-[10px] font-medium text-[#f6f4ef]">
                            Base
                          </span>
                        )}
                        {isPair && (
                          <span className="shrink-0 rounded-full bg-[var(--paper-deep)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink)]">
                            2nd
                          </span>
                        )}
                      </div>
                      {showSpecs && (
                        <div className="tabular mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          RGB {c.rgb.join(", ")} · CMYK {c.cmyk.join(", ")} · Lab{" "}
                          {c.labD50.map((v) => v.toFixed(0)).join(", ")}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyHex(c.hex)}
                    className="tabular inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--paper)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper-deep)]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3" strokeWidth={2.2} />
                        Copied
                      </>
                    ) : (
                      <>
                        {c.hex.toUpperCase()}
                        <Copy className="h-3 w-3 text-[var(--ink-muted)]" strokeWidth={1.6} />
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowSpecs((v) => !v)}
            className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            {showSpecs ? (
              <>
                Hide RGB / CMYK / Lab
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.7} />
              </>
            ) : (
              <>
                Show RGB / CMYK / Lab values
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.7} />
              </>
            )}
          </button>

          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            {config.tipText(palette.size, palette.id)}
          </p>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-12 flex-1 rounded-[12px] bg-[var(--paper)] text-sm font-medium text-[var(--ink)] hover:bg-[var(--paper-deep)]"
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
                className="h-12 flex-1 rounded-[12px] bg-[var(--ink)] text-sm font-medium text-[#f6f4ef] hover:opacity-90"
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
