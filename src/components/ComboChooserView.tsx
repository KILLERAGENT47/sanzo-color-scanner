"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Check,
  ImagePlus,
  Trash2,
} from "lucide-react";
import {
  OutfitSilhouetteRow,
  type SilhouetteItem,
} from "@/components/OutfitSilhouette";
import { findClosestColors } from "@/lib/color-matcher";
import { getReadableTextColor } from "@/lib/color-space";
import {
  findCombosFromPins,
  guessDefaultPieceForTap,
  MAX_COMBO_PINS,
  type ComboRecommendation,
  type PinnedGarment,
} from "@/lib/combo-chooser";
import { hapticTap } from "@/lib/haptics";
import { sampleRepresentativeColor } from "@/lib/image-processing";
import { getCategoryById, OUTFIT_CATEGORIES } from "@/lib/outfits";
import type { OutfitPieceSlot, SavedOutfit } from "@/lib/types";

interface ComboChooserViewProps {
  imageSrc: string;
  retakeLabel: string;
  onRetake: () => void;
  onUploadReplace: () => void;
  onSaveOutfit: (outfit: Omit<SavedOutfit, "id" | "createdAt">) => void;
  onOpenInOutfitBuilder: (slots: OutfitPieceSlot[]) => void;
}

function clamp01(v: number): number {
  return Math.max(0.02, Math.min(0.98, v));
}

export function ComboChooserView({
  imageSrc,
  retakeLabel,
  onRetake,
  onUploadReplace,
  onSaveOutfit,
  onOpenInOutfitBuilder,
}: ComboChooserViewProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgDataRef = useRef<{
    data: Uint8ClampedArray;
    width: number;
    height: number;
  } | null>(null);
  const nextPinNumRef = useRef(1);
  const draggingPinIdRef = useRef<string | null>(null);

  const [imgReady, setImgReady] = useState(false);
  const [imgBox, setImgBox] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const [pins, setPins] = useState<PinnedGarment[]>([]);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [activeComboId, setActiveComboId] = useState<string | null>(null);
  const [savedComboId, setSavedComboId] = useState<string | null>(null);
  const [pinLimitNotice, setPinLimitNotice] = useState<string | null>(null);

  const updateImgBox = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    const parent = img.parentElement;
    if (!parent) return;
    const pr = parent.getBoundingClientRect();
    const ir = img.getBoundingClientRect();
    if (ir.width > 0 && ir.height > 0) {
      setImgBox({
        left: ir.left - pr.left,
        top: ir.top - pr.top,
        width: ir.width,
        height: ir.height,
      });
    }
  }, []);

  const prevImageSrcRef = useRef<string>(imageSrc);

  const handleImageLoad = useCallback(() => {
    const img = imgRef.current;
    if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) return;

    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = canvasRef.current ?? document.createElement("canvas");
    canvasRef.current = canvas;
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      imgDataRef.current = {
        data: imgData.data,
        width: canvas.width,
        height: canvas.height,
      };
    }
    setImgReady(true);
    requestAnimationFrame(updateImgBox);
  }, [updateImgBox]);

  useEffect(() => {
    if (prevImageSrcRef.current === imageSrc) {
      if (imgRef.current?.complete && imgRef.current.naturalWidth > 0 && !imgDataRef.current) {
        handleImageLoad();
      }
      return;
    }
    prevImageSrcRef.current = imageSrc;
    setPins([]);
    setSelectedPinId(null);
    setActiveComboId(null);
    setPinLimitNotice(null);
    setImgReady(false);
    nextPinNumRef.current = 1;
    imgDataRef.current = null;
  }, [imageSrc, handleImageLoad]);

  useEffect(() => {
    if (!imgReady) return;
    updateImgBox();
    window.addEventListener("resize", updateImgBox);
    return () => window.removeEventListener("resize", updateImgBox);
  }, [imgReady, updateImgBox]);

  const sampleAtNormalizedPoint = useCallback((nx: number, ny: number) => {
    const buf = imgDataRef.current;
    if (!buf) return null;
    const boxSize = 0.045;
    const sampled = sampleRepresentativeColor(buf, {
      x: Math.max(0, Math.min(1 - boxSize, nx - boxSize / 2)),
      y: Math.max(0, Math.min(1 - boxSize, ny - boxSize / 2)),
      width: boxSize,
      height: boxSize,
    });
    const best = findClosestColors(sampled.rgb, 1)[0];
    if (!best) return null;
    return {
      sampledHex: sampled.hex.toLowerCase(),
      color: best.color,
      deltaE: best.deltaE,
    };
  }, []);

  const combos = useMemo(() => findCombosFromPins(pins, 12), [pins]);

  const activeCombo: ComboRecommendation | null = useMemo(() => {
    if (combos.length === 0) return null;
    return combos.find((c) => c.id === activeComboId) ?? combos[0];
  }, [combos, activeComboId]);

  const activePinIds = useMemo(() => {
    if (!activeCombo) return null;
    return new Set(activeCombo.pins.map((p) => p.id));
  }, [activeCombo]);

  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) ?? pins[pins.length - 1] ?? null,
    [pins, selectedPinId]
  );

  const clientToNormalized = (clientX: number, clientY: number) => {
    const img = imgRef.current;
    if (!img) return null;
    const rect = img.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    return {
      x: clamp01((clientX - rect.left) / rect.width),
      y: clamp01((clientY - rect.top) / rect.height),
    };
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingPinIdRef.current) return;
    if (!imgReady || !imgDataRef.current) return;
    // Ignore clicks on existing pins
    if ((e.target as HTMLElement).closest("[data-combo-pin]")) return;

    const pt = clientToNormalized(e.clientX, e.clientY);
    if (!pt) return;

    if (pins.length >= MAX_COMBO_PINS) {
      setPinLimitNotice(`Max ${MAX_COMBO_PINS} items per photo. Remove one to add another.`);
      void hapticTap("medium");
      return;
    }

    const sample = sampleAtNormalizedPoint(pt.x, pt.y);
    if (!sample) return;

    const index = nextPinNumRef.current++;
    const pieceId = guessDefaultPieceForTap(
      pt.y,
      pins.map((p) => p.pieceId)
    );
    const id = `pin-${index}-${Date.now()}`;
    const newPin: PinnedGarment = {
      id,
      index,
      x: pt.x,
      y: pt.y,
      pieceId,
      sampledHex: sample.sampledHex,
      color: sample.color,
      deltaE: sample.deltaE,
    };

    void hapticTap("light");
    setPinLimitNotice(null);
    setPins((prev) => [...prev, newPin]);
    setSelectedPinId(id);
  };

  const handlePinPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    pinId: string
  ) => {
    e.stopPropagation();
    draggingPinIdRef.current = pinId;
    setSelectedPinId(pinId);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePinPointerMove = (
    e: React.PointerEvent<HTMLButtonElement>,
    pinId: string
  ) => {
    if (draggingPinIdRef.current !== pinId) return;
    const pt = clientToNormalized(e.clientX, e.clientY);
    if (!pt) return;
    const sample = sampleAtNormalizedPoint(pt.x, pt.y);
    if (!sample) return;
    setPins((prev) =>
      prev.map((p) =>
        p.id === pinId
          ? {
              ...p,
              x: pt.x,
              y: pt.y,
              sampledHex: sample.sampledHex,
              color: sample.color,
              deltaE: sample.deltaE,
            }
          : p
      )
    );
  };

  const handlePinPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (draggingPinIdRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      window.setTimeout(() => {
        draggingPinIdRef.current = null;
      }, 0);
    }
  };

  const updatePinPiece = (pinId: string, pieceId: string) => {
    void hapticTap("light");
    setPins((prev) => prev.map((p) => (p.id === pinId ? { ...p, pieceId } : p)));
    setActiveComboId(null);
  };

  const removePin = (pinId: string) => {
    void hapticTap("light");
    setPinLimitNotice(null);
    setPins((prev) => {
      const next = prev.filter((p) => p.id !== pinId);
      if (selectedPinId === pinId) {
        setSelectedPinId(next[next.length - 1]?.id ?? null);
      }
      return next;
    });
    setActiveComboId(null);
  };

  const clearAllPins = () => {
    void hapticTap("light");
    setPins([]);
    setSelectedPinId(null);
    setActiveComboId(null);
    setPinLimitNotice(null);
    nextPinNumRef.current = 1;
  };

  const handleSaveCombo = (combo: ComboRecommendation) => {
    void hapticTap("medium");
    onSaveOutfit({
      paletteId: combo.palette.id,
      slots: combo.pins.map((pin) => {
        const cat = getCategoryById(pin.pieceId);
        return {
          pieceId: pin.pieceId,
          label: cat?.label ?? pin.pieceId,
          layer: cat?.layer ?? 1,
          colorHex: pin.color.hex,
        };
      }),
    });
    setSavedComboId(combo.id);
    window.setTimeout(() => {
      setSavedComboId((prev) => (prev === combo.id ? null : prev));
    }, 1800);
  };

  const handleOpenInBuilder = (combo: ComboRecommendation) => {
    void hapticTap("light");
    const slots: OutfitPieceSlot[] = combo.pins.map((pin) => {
      const cat = getCategoryById(pin.pieceId);
      return {
        pieceId: pin.pieceId,
        label: cat?.label ?? pin.pieceId,
        layer: cat?.layer ?? 1,
        colorHex: pin.color.hex,
      };
    });
    onOpenInOutfitBuilder(slots);
  };

  return (
    <div className="animate-view-in flex min-h-dvh flex-col bg-[var(--paper)]">
      <header className="safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[var(--rule)] bg-[var(--paper)]/95 px-4 pb-3 backdrop-blur-md">
        <button
          type="button"
          onClick={onRetake}
          className="flex h-9 items-center gap-1 rounded-full bg-[var(--surface)] px-3 text-sm font-medium text-[var(--ink)] shadow-[var(--shadow-card)]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
          {retakeLabel}
        </button>
        <span className="font-display text-2xl leading-none text-[var(--ink)]">
          Combo Chooser
        </span>
        {pins.length > 0 ? (
          <button
            type="button"
            onClick={clearAllPins}
            className="text-xs font-medium text-[var(--ink-secondary)] underline underline-offset-4"
          >
            Clear
          </button>
        ) : (
          <button
            type="button"
            onClick={onUploadReplace}
            aria-label="Replace photo from gallery"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)]"
          >
            <ImagePlus className="h-4 w-4" strokeWidth={1.6} />
          </button>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 pb-12">
        {/* Interactive Multi-Pin Photo Canvas */}
        <section
          aria-label="Photo garment pinning canvas"
          className="relative flex w-full items-center justify-center overflow-hidden bg-[#111110] px-2 py-2"
          style={{ height: "42dvh", minHeight: 260, maxHeight: 390 }}
          onClick={handleStageClick}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={imageSrc}
            alt="Captured garments for combo matching"
            onLoad={handleImageLoad}
            draggable={false}
            className="max-h-full max-w-full select-none object-contain"
          />

          {/* Hint badge before 2 pins */}
          {imgReady && pins.length < 2 && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-3.5 py-1.5 text-xs font-medium text-white/95 backdrop-blur-sm">
              {pins.length === 0
                ? "Tap each garment to drop pins (1, 2, 3...)"
                : "Tap at least 1 more garment"}
            </div>
          )}

          {/* Numbered Zoom-Independent Pins positioned over actual image bounds */}
          {imgBox &&
            pins.map((pin) => {
              const left = imgBox.left + pin.x * imgBox.width;
              const top = imgBox.top + pin.y * imgBox.height;
              const isSelected = selectedPin?.id === pin.id;
              const inActiveCombo = !activePinIds || activePinIds.has(pin.id);
              const textInk = getReadableTextColor(pin.color.hex);

              return (
                <button
                  key={pin.id}
                  type="button"
                  data-combo-pin={pin.index}
                  aria-label={`Pin ${pin.index}: ${getCategoryById(pin.pieceId)?.label ?? pin.pieceId}, ${pin.color.name}`}
                  onPointerDown={(e) => handlePinPointerDown(e, pin.id)}
                  onPointerMove={(e) => handlePinPointerMove(e, pin.id)}
                  onPointerUp={handlePinPointerUp}
                  onPointerCancel={handlePinPointerUp}
                  style={{
                    left,
                    top,
                    backgroundColor: pin.sampledHex,
                    color: textInk,
                    transform: `translate(-50%, -50%) scale(${isSelected ? 1.18 : 1})`,
                  }}
                  className={`tabular absolute flex h-8 w-8 touch-none items-center justify-center rounded-full text-xs font-bold shadow-[0_3px_12px_rgba(0,0,0,0.45)] transition-all duration-150 ${
                    isSelected
                      ? "z-20 ring-[3px] ring-white"
                      : inActiveCombo
                        ? "z-10 ring-2 ring-white/90"
                        : "z-0 opacity-35 ring-1 ring-white/60"
                  }`}
                >
                  {pin.index}
                </button>
              );
            })}
        </section>

        <div className="space-y-4 px-4">
          {pinLimitNotice && (
            <p
              role="status"
              className="rounded-[12px] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] shadow-[var(--shadow-card)]"
            >
              {pinLimitNotice}
            </p>
          )}

          {/* Pin Legend + Selected Pin Category Editor */}
          {pins.length > 0 && (
            <section
              aria-label="Pinned garments"
              className="card-surface space-y-3 rounded-[18px] p-3.5"
            >
              <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
                {pins.map((pin) => {
                  const cat = getCategoryById(pin.pieceId);
                  const active = selectedPin?.id === pin.id;
                  const inCombo = !activePinIds || activePinIds.has(pin.id);
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => setSelectedPinId(pin.id)}
                      className={`flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs font-medium transition-all ${
                        active
                          ? "bg-[var(--ink)] text-[#f6f4ef]"
                          : inCombo
                            ? "bg-[var(--paper)] text-[var(--ink)]"
                            : "bg-[var(--paper)] text-[var(--ink-muted)] opacity-60"
                      }`}
                    >
                      <span
                        className="tabular flex h-5 w-5 items-center justify-center rounded-full border border-black/15 text-[10px] font-bold"
                        style={{
                          backgroundColor: pin.color.hex,
                          color: getReadableTextColor(pin.color.hex),
                        }}
                      >
                        {pin.index}
                      </span>
                      <span>{cat?.label ?? pin.pieceId}</span>
                    </button>
                  );
                })}
              </div>

              {selectedPin && (
                <div className="space-y-2.5 border-t border-[var(--rule)] pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-7 w-7 shrink-0 rounded-[8px] border border-black/10"
                        style={{ backgroundColor: selectedPin.color.hex }}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--ink)]">
                          Pin {selectedPin.index} · {selectedPin.color.name}
                        </div>
                        <div className="tabular text-[11px] text-[var(--ink-muted)]">
                          {selectedPin.color.hex.toUpperCase()} · ΔE{" "}
                          {selectedPin.deltaE.toFixed(1)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removePin(selectedPin.id)}
                      aria-label={`Remove pin ${selectedPin.index}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-muted)] hover:text-[var(--err-ink)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                    </button>
                  </div>

                  <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                    {OUTFIT_CATEGORIES.map((cat) => {
                      const chosen = selectedPin.pieceId === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => updatePinPiece(selectedPin.id, cat.id)}
                          aria-pressed={chosen}
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                            chosen
                              ? "bg-[var(--ink)] text-[#f6f4ef]"
                              : "bg-[var(--paper)] text-[var(--ink-secondary)] hover:bg-[var(--paper-deep)]"
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Ranked Outfit Combos */}
          <section aria-label="Matched outfit combos" className="space-y-3">
            <div className="flex items-baseline justify-between px-0.5">
              <h2 className="font-display text-2xl leading-none text-[var(--ink)]">
                Combos from photo
              </h2>
              {combos.length > 0 && (
                <span className="tabular text-xs text-[var(--ink-muted)]">
                  {combos.length} found
                </span>
              )}
            </div>

            {pins.length < 2 ? (
              <div className="card-surface rounded-[18px] p-5 text-center">
                <p className="text-sm font-medium text-[var(--ink)]">
                  Pin 2 or more garments above
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                  Each tap drops a number (1, 2, 3...) and reads its colour on-device.
                  We&apos;ll rank matching Sanzo outfits automatically.
                </p>
              </div>
            ) : combos.length === 0 ? (
              <div className="card-surface rounded-[18px] p-5 text-center">
                <p className="text-sm font-medium text-[var(--ink)]">
                  No wearable combination from those pins yet
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                  Check the garment types above — for example, pair a top with a bottom
                  rather than two bottoms.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {combos.map((combo) => {
                  const isActive = activeCombo?.id === combo.id;
                  const isSaved = savedComboId === combo.id;

                  const silhouetteItems: SilhouetteItem[] = combo.pins.map((pin) => {
                    const cat = getCategoryById(pin.pieceId);
                    return {
                      key: pin.id,
                      pieceId: pin.pieceId,
                      label: cat?.label ?? pin.pieceId,
                      color: pin.color,
                      pinIndex: pin.index,
                    };
                  });

                  const suggestedItem: SilhouetteItem | null =
                    combo.suggestedMissingPiece
                      ? {
                          key: `missing-${combo.id}`,
                          pieceId: combo.suggestedMissingPiece.pieceId,
                          label: combo.suggestedMissingPiece.label,
                          color: combo.suggestedMissingPiece.color,
                          isSuggested: true,
                        }
                      : null;

                  return (
                    <article
                      key={combo.id}
                      onClick={() => setActiveComboId(combo.id)}
                      className={`card-surface cursor-pointer space-y-3 rounded-[18px] p-4 transition-all ${
                        isActive ? "ring-2 ring-[var(--ink)]" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="tabular rounded-full bg-[var(--ink)] px-2.5 py-0.5 text-[11px] font-semibold text-[#f6f4ef]">
                            Combo {combo.rank}
                          </span>
                          <span className="font-display tabular text-xl leading-none text-[var(--ink)]">
                            No. {combo.palette.id}
                          </span>
                        </div>
                        <span className="tabular text-[11px] font-medium text-[var(--ink-muted)]">
                          {combo.isExactMatch ? "Exact match" : "Closest fit"} ·{" "}
                          {combo.palette.size} col
                        </span>
                      </div>

                      <OutfitSilhouetteRow
                        items={silhouetteItems}
                        suggestedItem={suggestedItem}
                      />

                      {combo.suggestedMissingPiece && (
                        <p className="rounded-[10px] bg-[var(--paper)] px-3 py-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
                          Complete Plate No. {combo.palette.id} by adding{" "}
                          <span className="font-semibold text-[var(--ink)]">
                            {combo.suggestedMissingPiece.color.name}{" "}
                            {combo.suggestedMissingPiece.label}
                          </span>{" "}
                          <span className="tabular text-[var(--ink-muted)]">
                            ({combo.suggestedMissingPiece.color.hex.toUpperCase()})
                          </span>
                        </p>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenInBuilder(combo);
                          }}
                          className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--paper)] text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-deep)]"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.8} />
                          Open in Outfit
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSaveCombo(combo);
                          }}
                          className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-xs font-medium transition-colors ${
                            isSaved
                              ? "bg-[#2c5e41] text-white"
                              : "bg-[var(--ink)] text-[#f6f4ef] hover:opacity-90"
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                              Saved outfit
                            </>
                          ) : (
                            <>
                              <Bookmark className="h-3.5 w-3.5" strokeWidth={1.7} />
                              Save outfit
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
