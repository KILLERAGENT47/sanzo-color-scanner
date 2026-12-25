"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Pipette, RotateCcw, ZoomIn } from "lucide-react";
import { findClosestColors } from "@/lib/color-matcher";
import { hapticTap } from "@/lib/haptics";
import {
  clampSelectionRect,
  computeWhiteBalanceGains,
  sampleRepresentativeColor,
} from "@/lib/image-processing";
import { MODE_CONFIG } from "@/lib/modes";
import type {
  AppMode,
  SampledColorResult,
  WhiteBalanceGains,
} from "@/lib/types";

interface RegionSelectorProps {
  imageSrc: string;
  retakeLabel: string;
  mode?: AppMode;
  onRetake: () => void;
  onConfirm: (sampled: SampledColorResult) => void;
}

interface NormalizedPoint {
  x: number;
  y: number;
}

const DEFAULT_POINT: NormalizedPoint = { x: 0.5, y: 0.5 };
const ZOOM_STEPS = [1, 1.5, 2, 3] as const;

// Small pinpoint neighbourhood around the tapped dot (cancels sensor grain while feeling exact)
const DOT_RADIUS_NORM = 0.015;

export function RegionSelector({
  imageSrc,
  retakeLabel,
  mode = "wardrobe",
  onRetake,
  onConfirm,
}: RegionSelectorProps) {
  const modeConfig = MODE_CONFIG[mode];
  const outerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const pickingPointerRef = useRef<number | null>(null);

  const [point, setPoint] = useState<NormalizedPoint>(DEFAULT_POINT);
  const [wbPoint, setWbPoint] = useState<NormalizedPoint | null>(null);
  const [imageReady, setImageReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sampled, setSampled] = useState<SampledColorResult | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [wbPicking, setWbPicking] = useState(false);
  const [wbGains, setWbGains] = useState<WhiteBalanceGains | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [isDragging, setIsDragging] = useState(false);
  const [dotScreen, setDotScreen] = useState<{ x: number; y: number } | null>(
    null
  );
  const [wbDotScreen, setWbDotScreen] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const closestName = useMemo(() => {
    if (!sampled) return null;
    return findClosestColors(sampled.rgb, 1)[0]?.color.name ?? null;
  }, [sampled]);

  const sampleAt = useCallback(
    (pt: NormalizedPoint, gains: WhiteBalanceGains | null) => {
      const imgData = imageDataRef.current;
      if (!imgData) return;
      try {
        // Compute a crisp ~5x5 px patch around the dot (at least 2% normalized per clampSelectionRect)
        const minNormX = Math.max(DOT_RADIUS_NORM, 2 / Math.max(1, imgData.width));
        const minNormY = Math.max(
          DOT_RADIUS_NORM,
          2 / Math.max(1, imgData.height)
        );
        const rect = clampSelectionRect({
          x: pt.x - minNormX,
          y: pt.y - minNormY,
          width: minNormX * 2,
          height: minNormY * 2,
        });
        const result = sampleRepresentativeColor(
          { data: imgData.data, width: imgData.width, height: imgData.height },
          rect,
          gains
        );
        setSampled(result);
        setSampleError(null);
      } catch (err) {
        setSampled(null);
        setSampleError(
          err instanceof Error ? err.message : "Could not sample that point."
        );
      }
    },
    []
  );

  // Project normalized image points into unscaled viewport coordinates relative to outerRef
  // so the eyedropper dot ALWAYS stays crisp and tiny regardless of zoom level.
  const syncDotPositions = useCallback(
    (pt: NormalizedPoint, refWbPt: NormalizedPoint | null) => {
      const outer = outerRef.current;
      const img = imgRef.current;
      if (!outer || !img) return;
      const outerRect = outer.getBoundingClientRect();
      const imgRect = img.getBoundingClientRect();
      if (imgRect.width === 0 || imgRect.height === 0) return;

      setDotScreen({
        x: imgRect.left - outerRect.left + pt.x * imgRect.width,
        y: imgRect.top - outerRect.top + pt.y * imgRect.height,
      });

      if (refWbPt) {
        setWbDotScreen({
          x: imgRect.left - outerRect.left + refWbPt.x * imgRect.width,
          y: imgRect.top - outerRect.top + refWbPt.y * imgRect.height,
        });
      } else {
        setWbDotScreen(null);
      }
    },
    []
  );

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const maxDim = 640;
      const scale = Math.min(
        1,
        maxDim / Math.max(img.naturalWidth, img.naturalHeight)
      );
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = canvasRef.current ?? document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        setLoadError("Canvas image processing is unavailable in this browser.");
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      imageDataRef.current = ctx.getImageData(0, 0, w, h);
      setImageReady(true);
      setLoadError(null);
      sampleAt(DEFAULT_POINT, null);
    };
    img.onerror = () => {
      setLoadError("Could not load this image. Choose a different photo.");
    };
    img.src = imageSrc;
  }, [imageSrc, sampleAt]);

  useEffect(() => {
    if (!imageReady) return;
    sampleAt(point, wbGains);
    // Only re-sample when white balance gains change; pointer handlers sample directly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wbGains]);

  useEffect(() => {
    if (!imageReady) return;
    const raf = window.requestAnimationFrame(() => syncDotPositions(point, wbPoint));
    const onResize = () => syncDotPositions(point, wbPoint);
    window.addEventListener("resize", onResize);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [imageReady, point, wbPoint, zoom, syncDotPositions]);

  const toNormalizedImagePoint = (
    clientX: number,
    clientY: number
  ): NormalizedPoint | null => {
    const img = imgRef.current;
    if (!img) return null;
    const rect = img.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x, y };
  };

  const applyWhiteBalanceAt = (pt: NormalizedPoint) => {
    const imgData = imageDataRef.current;
    if (!imgData) return;
    try {
      const box = 0.06;
      const refRect = clampSelectionRect({
        x: pt.x - box / 2,
        y: pt.y - box / 2,
        width: box,
        height: box,
      });
      const patch = sampleRepresentativeColor(
        { data: imgData.data, width: imgData.width, height: imgData.height },
        refRect
      );
      setWbGains(computeWhiteBalanceGains(patch.rgb));
      setWbPoint(pt);
      setWbPicking(false);
      void hapticTap("light");
    } catch {
      setWbPicking(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageReady) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two fingers -> pinch zoom
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = { dist, zoom };
      pickingPointerRef.current = null;
      setIsDragging(false);
      return;
    }

    const pt = toNormalizedImagePoint(e.clientX, e.clientY);
    if (!pt) return;

    if (wbPicking) {
      applyWhiteBalanceAt(pt);
      return;
    }

    pickingPointerRef.current = e.pointerId;
    setIsDragging(true);
    setPoint(pt);
    syncDotPositions(pt, wbPoint);
    sampleAt(pt, wbGains);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchStartRef.current.dist > 10) {
        const nextZoom = Math.max(
          1,
          Math.min(
            3,
            (pinchStartRef.current.zoom * dist) / pinchStartRef.current.dist
          )
        );
        setZoom(Number(nextZoom.toFixed(2)));
      }
      return;
    }

    if (pickingPointerRef.current !== e.pointerId) return;
    const pt = toNormalizedImagePoint(e.clientX, e.clientY);
    if (!pt) return;
    setPoint(pt);
    syncDotPositions(pt, wbPoint);
    sampleAt(pt, wbGains);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (pickingPointerRef.current === e.pointerId) {
      pickingPointerRef.current = null;
      setIsDragging(false);
      void hapticTap("light");
    }
  };

  const cycleZoom = () => {
    const idx = ZOOM_STEPS.findIndex((z) => Math.abs(z - zoom) < 0.25);
    const next = ZOOM_STEPS[(idx + 1) % ZOOM_STEPS.length];
    setZoom(next);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--studio)] text-[#f6f4ef]">
      <header className="safe-top flex items-center justify-between px-4 pb-3">
        <button
          type="button"
          onClick={onRetake}
          className="flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-sm font-medium text-white transition-colors hover:bg-white/15"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
          {retakeLabel}
        </button>
        <span className="text-sm font-medium text-white/95">
          {wbPicking ? "Tap white tag or paper" : modeConfig.selectHeading}
        </span>
        <div className="w-16" aria-hidden="true" />
      </header>

      <div className="flex items-center justify-center gap-2 px-4 pb-3">
        <button
          type="button"
          onClick={() => {
            if (wbGains && !wbPicking) {
              setWbGains(null);
              setWbPoint(null);
            } else {
              setWbPicking((prev) => !prev);
            }
          }}
          aria-pressed={wbPicking || Boolean(wbGains)}
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
            wbPicking
              ? "bg-[#f6f4ef] text-[#181816]"
              : wbGains
                ? "bg-white/25 text-white"
                : "bg-white/10 text-white/85 hover:bg-white/15"
          }`}
        >
          <Pipette className="h-3.5 w-3.5" strokeWidth={1.7} />
          {wbPicking
            ? "Cancel WB"
            : wbGains
              ? "Reset WB"
              : "White balance"}
        </button>

        <button
          type="button"
          onClick={cycleZoom}
          className="tabular inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium text-white/85 transition-colors hover:bg-white/15"
        >
          <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.7} />
          {zoom.toFixed(zoom % 1 === 0 ? 0 : 1)}×
        </button>
      </div>

      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-4">
        <p className="mb-3 max-w-xs text-center text-xs leading-relaxed text-white/65">
          {wbPicking
            ? "Tap a white tag or plain paper to balance indoor lighting."
            : "Tap or slide the dot onto any spot to pick its colour."}
        </p>

        {loadError ? (
          <div className="w-full max-w-sm rounded-[14px] bg-[#2a1d1d] p-5 text-sm text-[#f7c6c6]">
            {loadError}
          </div>
        ) : (
          <div
            ref={outerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onScroll={() => syncDotPositions(point, wbPoint)}
            role="application"
            aria-label="Colour picker image. Tap or drag anywhere to pick a colour point."
            className={`relative w-full max-w-md touch-none select-none overflow-hidden rounded-[14px] bg-black ${
              wbPicking ? "cursor-crosshair" : "cursor-crosshair"
            }`}
          >
            <div
              className="flex items-center justify-center transition-transform duration-150 ease-out"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "center center",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Captured garment for colour sampling"
                draggable={false}
                onLoad={() => syncDotPositions(point, wbPoint)}
                className="block max-h-[54dvh] w-full object-contain"
              />
            </div>

            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

            {/* White-balance reference pin (stays constant screen size at any zoom) */}
            {imageReady && wbDotScreen && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/85 bg-white/25 px-1 py-0.5 text-[9px] font-semibold leading-none text-white shadow-sm"
                style={{ left: wbDotScreen.x, top: wbDotScreen.y }}
              >
                WB
              </span>
            )}

            {/* Paint-style eyedropper point (zoom-independent, never blows up) */}
            {imageReady && dotScreen && !wbPicking && (
              <>
                <span
                  data-testid="eyedropper-dot"
                  aria-hidden="true"
                  className="pointer-events-none absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[2.5px] border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.65),0_2px_8px_rgba(0,0,0,0.45)]"
                  style={{
                    left: dotScreen.x,
                    top: dotScreen.y,
                    backgroundColor: sampled?.hex ?? "transparent",
                  }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]" />
                </span>

                {/* Floating loupe swatch above finger while sliding so thumb never hides the spot */}
                {isDragging && sampled && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.5),0_6px_18px_rgba(0,0,0,0.45)]"
                    style={{
                      left: Math.max(28, Math.min((outerRef.current?.clientWidth ?? 300) - 28, dotScreen.x)),
                      top: Math.max(28, dotScreen.y - 58),
                      backgroundColor: sampled.hex,
                    }}
                  />
                )}
              </>
            )}
          </div>
        )}

        {sampled?.quality?.warning && sampled.quality.message && (
          <div
            role="status"
            className="mt-3 flex max-w-md items-start gap-2 rounded-[10px] bg-[#2a2417] px-3 py-2 text-xs leading-relaxed text-[#f2dfb0]"
          >
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              strokeWidth={1.8}
            />
            <span>
              {sampled.quality.warning === "mixed"
                ? "Mixed tones under the dot — slide onto a flatter spot."
                : sampled.quality.message}
            </span>
          </div>
        )}

        {sampleError && (
          <p className="mt-3 text-xs text-[#f7b2b2]">{sampleError}</p>
        )}
      </main>

      <footer className="safe-bottom rounded-t-[20px] bg-[var(--surface)] px-5 pt-4 text-[var(--ink)]">
        <div className="mx-auto flex max-w-md items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="h-12 w-12 shrink-0 rounded-full border border-black/15"
              style={{ backgroundColor: sampled?.hex ?? "#edeae2" }}
              aria-label={sampled ? `Sampled colour ${sampled.hex}` : "Sampling"}
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-[var(--ink)]">
                {closestName ?? (sampled?.whiteBalanced ? "Sampled (WB)" : "Picked point")}
              </div>
              <div className="tabular truncate text-xs text-[var(--ink-muted)]">
                {sampled ? sampled.hex.toUpperCase() : "Tap image"}
                {sampled?.whiteBalanced ? " · WB" : ""}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!sampled}
            onClick={() => {
              if (!sampled) return;
              void hapticTap("light");
              onConfirm(sampled);
            }}
            className="h-12 shrink-0 rounded-[12px] bg-[var(--ink)] px-5 text-sm font-medium text-[#f6f4ef] transition-transform duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-40"
          >
            Identify colour
          </button>
        </div>
      </footer>
    </div>
  );
}
