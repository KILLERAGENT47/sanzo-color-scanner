"use client";

import { useEffect, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Layers,
  X,
} from "lucide-react";
import { buildDefaultAssignment, SlotVisualizer } from "@/components/SlotVisualizer";
import { scorePaletteGrading } from "@/lib/color-grading";
import { analyzePaletteHarmony } from "@/lib/color-harmony";
import { exportPaletteCardPng } from "@/lib/export-card";
import { hapticTap } from "@/lib/haptics";
import { MODE_CONFIG } from "@/lib/modes";
import {
  exportPaletteAsCssVars,
  exportPaletteAsSvg,
  exportPaletteAsTailwindConfig,
} from "@/lib/palette-export";
import type { AppMode, Palette, SlotAssignment } from "@/lib/types";

interface PaletteDetailSheetProps {
  palette: Palette;
  mode: AppMode;
  baseColorHex?: string;
  pairColorHex?: string | null;
  ownedHexes?: ReadonlySet<string>;
  isFavorite: boolean;
  onToggleFavorite: (id: number) => void;
  slotAssignment?: SlotAssignment;
  onSaveSlotAssignment: (paletteId: number, next: SlotAssignment) => void;
  onBuildOutfit?: (palette: Palette) => void;
  onClose: () => void;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
}

export function PaletteDetailSheet({
  palette,
  mode,
  baseColorHex,
  pairColorHex,
  ownedHexes,
  isFavorite,
  onToggleFavorite,
  slotAssignment,
  onSaveSlotAssignment,
  onBuildOutfit,
  onClose,
  primaryActionLabel,
  onPrimaryAction,
}: PaletteDetailSheetProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showSpecs, setShowSpecs] = useState(false);
  const [exportState, setExportState] = useState<"idle" | "done" | "error">("idle");
  const config = MODE_CONFIG[mode];
  const currentAssignment = slotAssignment ?? buildDefaultAssignment(palette);
  const harmonyInfo = analyzePaletteHarmony(palette);
  const grading = scorePaletteGrading(palette.colors.map((c) => c.hex));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copyValue = async (key: string, value: string) => {
    void hapticTap("light");
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.createElement("textarea");
      el.value = value;
      el.setAttribute("readonly", "");
      el.style.position = "absolute";
      el.style.left = "-9999px";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  const handleExport = async () => {
    void hapticTap("medium");
    const ok = await exportPaletteCardPng(palette, currentAssignment);
    setExportState(ok ? "done" : "error");
    window.setTimeout(() => setExportState("idle"), 2000);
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
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[var(--rule-strong)]" />
        </div>

        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--rule)] bg-[var(--surface)] px-5 pb-3 pt-3.5">
          <div>
            <h2
              id="palette-detail-title"
              className="font-display tabular text-[26px] leading-none text-[var(--ink)]"
            >
              Combination No. {palette.id}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {palette.size} distinct colours
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void hapticTap("light");
                onToggleFavorite(palette.id);
              }}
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

          <section
            aria-label="Why this palette works"
            className="rounded-[14px] bg-[var(--paper)] px-3.5 py-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-semibold text-[var(--ink)]">
                Why it works
              </span>
              <span className="text-[11px] text-[var(--ink-secondary)]">
                {harmonyInfo.summary}
              </span>
            </div>
            <div
              className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full"
              aria-label="Suggested wearing proportion"
            >
              {harmonyInfo.proportions.map((part) => (
                <span
                  key={part.color.hex}
                  style={{
                    width: `${part.percent}%`,
                    backgroundColor: part.color.hex,
                  }}
                  title={`${part.role} ${part.percent}% — ${part.color.name}`}
                />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {harmonyInfo.proportions.map((part) => (
                <span
                  key={part.color.hex}
                  className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ink-muted)]"
                >
                  <span
                    className="h-2 w-2 rounded-full border border-black/15"
                    style={{ backgroundColor: part.color.hex }}
                  />
                  <span className="font-medium text-[var(--ink-secondary)]">
                    {part.percent}%
                  </span>
                  {part.role}
                </span>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--rule)] pt-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`tabular rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                    grading.warning
                      ? "bg-[var(--warn-bg)] text-[var(--warn-ink)]"
                      : "bg-[var(--surface)] text-[var(--ink)] border border-[var(--rule)]"
                  }`}
                >
                  Score {grading.score}
                </span>
                <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                  {grading.verdict}
                </span>
              </div>
              <span className="tabular text-[10.5px] text-[var(--ink-muted)]">
                ΔL {grading.deltaLSpan} · WCAG {grading.maxWcag}
              </span>
            </div>
            {grading.warning && (
              <p className="mt-1.5 text-[10.5px] leading-snug text-[var(--warn-ink)]">
                {grading.warning}
              </p>
            )}
          </section>

          <div className="divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
            {palette.colors.map((c) => {
              const isBase = baseColorHex !== undefined && c.hex === baseColorHex;
              const isPair =
                !isBase && pairColorHex != null && c.hex === pairColorHex;
              const isOwned = Boolean(ownedHexes?.has(c.hex));
              const hexValue = c.hex.toUpperCase();
              const rgbValue = `rgb(${c.rgb.join(", ")})`;
              const cmykValue = `cmyk(${c.cmyk.join("%, ")}%)`;
              const labValue = `lab(${c.labD50.map((v) => v.toFixed(1)).join(", ")})`;

              return (
                <div key={c.hex} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="h-9 w-9 shrink-0 rounded-[8px] border border-black/10"
                        style={{ backgroundColor: c.hex }}
                      />
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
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
                        {isOwned && (
                          <span className="shrink-0 rounded-full bg-[var(--paper-deep)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                            Owned
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyValue(`${c.hex}-hex`, hexValue)}
                      className="tabular inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--paper)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper-deep)]"
                    >
                      {copiedKey === `${c.hex}-hex` ? (
                        <>
                          <Check className="h-3 w-3" strokeWidth={2.2} />
                          Copied
                        </>
                      ) : (
                        <>
                          {hexValue}
                          <Copy
                            className="h-3 w-3 text-[var(--ink-muted)]"
                            strokeWidth={1.6}
                          />
                        </>
                      )}
                    </button>
                  </div>

                  {showSpecs && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 pl-12">
                      {[
                        { id: "rgb", label: `RGB ${c.rgb.join(", ")}`, value: rgbValue },
                        { id: "cmyk", label: `CMYK ${c.cmyk.join(", ")}`, value: cmykValue },
                        {
                          id: "lab",
                          label: `Lab ${c.labD50.map((v) => v.toFixed(1)).join(", ")}`,
                          value: labValue,
                        },
                      ].map((spec) => {
                        const key = `${c.hex}-${spec.id}`;
                        const copied = copiedKey === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => void copyValue(key, spec.value)}
                            className="tabular inline-flex items-center gap-1 rounded-full bg-[var(--paper)] px-2.5 py-1 text-[11px] text-[var(--ink-secondary)] hover:bg-[var(--paper-deep)] hover:text-[var(--ink)]"
                          >
                            {copied ? (
                              <>
                                <Check className="h-3 w-3" strokeWidth={2} />
                                Copied
                              </>
                            ) : (
                              <>
                                {spec.label}
                                <Copy className="h-2.5 w-2.5" strokeWidth={1.6} />
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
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
                Show & copy RGB / CMYK / Lab
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.7} />
              </>
            )}
          </button>

          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            {config.tipText(palette.size, palette.id)}
          </p>

          {onBuildOutfit && (
            <button
              type="button"
              onClick={() => {
                void hapticTap("light");
                onClose();
                onBuildOutfit(palette);
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--accent-soft)] text-sm font-medium text-[var(--ink)] transition-colors hover:opacity-85"
            >
              <Layers className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.8} />
              Try this palette in Outfit Builder
            </button>
          )}

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "export-css", label: "Copy CSS", run: () => exportPaletteAsCssVars(palette.colors, `plate-${palette.id}`) },
              { id: "export-tw", label: "Tailwind", run: () => exportPaletteAsTailwindConfig(palette.colors, `plate-${palette.id}`) },
              { id: "export-svg", label: "Copy SVG", run: () => exportPaletteAsSvg(palette.colors, `Combination No. ${palette.id}`) },
            ].map((item) => {
              const copied = copiedKey === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void copyValue(item.id, item.run())}
                  className="btn-tactile flex h-9 items-center justify-center gap-1 rounded-[10px] border border-[var(--rule-strong)] bg-[var(--paper)] text-[11px] font-medium text-[var(--ink)] hover:bg-[var(--paper-deep)]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3" strokeWidth={2} />
                      Copied
                    </>
                  ) : (
                    item.label
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleExport()}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[12px] bg-[var(--paper)] text-sm font-medium text-[var(--ink)] hover:bg-[var(--paper-deep)]"
            >
              {exportState === "done" ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2} />
                  Saved PNG
                </>
              ) : exportState === "error" ? (
                "Export failed"
              ) : (
                <>
                  <Download className="h-4 w-4" strokeWidth={1.7} />
                  Export PNG
                </>
              )}
            </button>
            {onPrimaryAction && primaryActionLabel ? (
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
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="h-12 flex-1 rounded-[12px] bg-[var(--ink)] text-sm font-medium text-[#f6f4ef] hover:opacity-90"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
