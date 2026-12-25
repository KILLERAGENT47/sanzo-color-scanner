"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Pipette, RotateCcw, ZoomIn } from "lucide-react";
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
  SelectionRect,
  WhiteBalanceGains,
} from "@/lib/types";

interface RegionSelectorProps {
  imageSrc: string;
  retakeLabel: string;
  mode?: AppMode;
  onRetake: () => void;
  onConfirm: (sampled: SampledColorResult) => void;
}

type DragKind =
  | { type: "create"; startX: number; startY: number }
  | { type: "move"; startX: number; startY: number; origin: SelectionRect }
  | {
      type: "resize";
      corner: "nw" | "ne" | "sw" | "se";
      origin: SelectionRect;
    };

const DEFAULT_SELECTION: SelectionRect = {
  x: 0.3,
  y: 0.3,
  width: 0.4,
  height: 0.4,
};

const ZOOM_STEPS = [1, 1.5, 2] as const;

export function RegionSelector({
  imageSrc,
  retakeLabel,
  mode = "wardrobe",
  onRetake,
  onConfirm,
}: RegionSelectorProps) {
  const modeConfig = MODE_CONFIG[mode];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const dragRef = useRef<DragKind | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  const [selection, setSelection] = useState<SelectionRect>(DEFAULT_SELECTION);
  const [imageReady, setImageReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sampled, setSampled] = useState<SampledColorResult | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [wbPicking, setWbPicking] = useState(false);
  const [wbGains, setWbGains] = useState<WhiteBalanceGains | null>(null);
  const [zoom, setZoom] = useState<number>(1);

  const runSample = useCallback(
    (rect: SelectionRect, gains: WhiteBalanceGains | null) => {
      const imgData = imageDataRef.current;
      if (!imgData) return;
      try {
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
          err instanceof Error ? err.message : "Could not sample that region."
        );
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
      runSample(DEFAULT_SELECTION, null);
    };
    img.onerror = () => {
      setLoadError("Could not load this image. Choose a different photo.");
    };
    img.src = imageSrc;
  }, [imageSrc, runSample]);

  useEffect(() => {
    if (imageReady) {
      runSample(selection, wbGains);
    }
    // Only re-sample when white balance gains change; pointer handlers call runSample directly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wbGains]);

  const toNormalizedPoint = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x, y };
  };

  const applyWhiteBalanceAt = (pt: { x: number; y: number }) => {
    const imgData = imageDataRef.current;
    if (!imgData) return;
    try {
      const box = 0.08;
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
      const gains = computeWhiteBalanceGains(patch.rgb);
      setWbGains(gains);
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
      dragRef.current = null;
      return;
    }

    const pt = toNormalizedPoint(e.clientX, e.clientY);
    if (wbPicking) {
      applyWhiteBalanceAt(pt);
      return;
    }

    // Check if pointer grabbed one of the 4 corner handles
    const handleAttr = (e.target as HTMLElement).dataset.handle as
      | "nw"
      | "ne"
      | "sw"
      | "se"
      | undefined;
    if (handleAttr) {
      dragRef.current = { type: "resize", corner: handleAttr, origin: selection };
      return;
    }

    // Inside current box -> move it
    const insideBox =
      pt.x >= selection.x &&
      pt.x <= selection.x + selection.width &&
      pt.y >= selection.y &&
      pt.y <= selection.y + selection.height;

    if (insideBox) {
      dragRef.current = {
        type: "move",
        startX: pt.x,
        startY: pt.y,
        origin: selection,
      };
    } else {
      dragRef.current = { type: "create", startX: pt.x, startY: pt.y };
    }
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
          Math.min(3, (pinchStartRef.current.zoom * dist) / pinchStartRef.current.dist)
        );
        setZoom(Number(nextZoom.toFixed(2)));
      }
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;
    const pt = toNormalizedPoint(e.clientX, e.clientY);

    if (drag.type === "resize") {
      const { origin, corner } = drag;
      const right = origin.x + origin.width;
      const bottom = origin.y + origin.height;
      const minSize = 0.06;

      let nx = origin.x;
      let ny = origin.y;
      let nw = origin.width;
      let nh = origin.height;

      if (corner.includes("w")) {
        nx = Math.max(0, Math.min(right - minSize, pt.x));
        nw = right - nx;
      } else {
        nw = Math.max(minSize, Math.min(1 - origin.x, pt.x - origin.x));
      }
      if (corner.includes("n")) {
        ny = Math.max(0, Math.min(bottom - minSize, pt.y));
        nh = bottom - ny;
      } else {
        nh = Math.max(minSize, Math.min(1 - origin.y, pt.y - origin.y));
      }
      setSelection(clampSelectionRect({ x: nx, y: ny, width: nw, height: nh }));
      return;
    }

    if (drag.type === "move") {
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      const nx = Math.max(0, Math.min(1 - drag.origin.width, drag.origin.x + dx));
      const ny = Math.max(0, Math.min(1 - drag.origin.height, drag.origin.y + dy));
      setSelection({ ...drag.origin, x: nx, y: ny });
      return;
    }

    const dx = Math.abs(pt.x - drag.startX);
    const dy = Math.abs(pt.y - drag.startY);
    if (dx < 0.02 && dy < 0.02) return;
    setSelection(
      clampSelectionRect({
        x: Math.min(drag.startX, pt.x),
        y: Math.min(drag.startY, pt.y),
        width: dx,
        height: dy,
      })
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;

    const pt = toNormalizedPoint(e.clientX, e.clientY);
    let finalRect = selection;

    if (drag.type === "create") {
      const dx = Math.abs(pt.x - drag.startX);
      const dy = Math.abs(pt.y - drag.startY);
      if (dx < 0.03 && dy < 0.03) {
        const box = 0.22;
        finalRect = clampSelectionRect({
          x: pt.x - box / 2,
          y: pt.y - box / 2,
          width: box,
          height: box,
        });
      } else {
        finalRect = clampSelectionRect({
          x: Math.min(drag.startX, pt.x),
          y: Math.min(drag.startY, pt.y),
          width: dx,
          height: dy,
        });
      }
      setSelection(finalRect);
    }

    runSample(finalRect, wbGains);
  };

  const cycleZoom = () => {
    const idx = ZOOM_STEPS.findIndex((z) => Math.abs(z - zoom) < 0.2);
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

      {/* Lightweight precision toolbar: White Balance + Zoom */}
      <div className="flex items-center justify-center gap-2 px-4 pb-3">
        <button
          type="button"
          onClick={() => {
            if (wbGains && !wbPicking) {
              setWbGains(null);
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
            ? "Tap a white care tag or plain paper inside the photo to neutralize indoor lighting."
            : "Drag box corners to resize, drag inside to move, or pinch to zoom onto a collar or cuff."}
        </p>

        {loadError ? (
          <div className="w-full max-w-sm rounded-[14px] bg-[#2a1d1d] p-5 text-sm text-[#f7c6c6]">
            {loadError}
          </div>
        ) : (
          <div className="w-full max-w-md overflow-auto rounded-[14px] bg-black">
            <div
              ref={containerRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              role="application"
              aria-label="Colour selection area. Drag corners to resize, drag inside to move, or tap to sample."
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "center center",
              }}
              className={`relative w-full touch-none select-none transition-transform duration-150 ${
                wbPicking ? "cursor-crosshair" : "cursor-move"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageSrc}
                alt="Captured garment for colour sampling"
                draggable={false}
                className="block max-h-[54dvh] w-full object-contain"
              />
              <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

              {imageReady && !wbPicking && (
                <div
                  className="absolute rounded-[4px] border-2 border-white"
                  style={{
                    left: `${selection.x * 100}%`,
                    top: `${selection.y * 100}%`,
                    width: `${selection.width * 100}%`,
                    height: `${selection.height * 100}%`,
                    boxShadow: "0 0 0 9999px rgba(12, 12, 11, 0.56)",
                  }}
                >
                  {(["nw", "ne", "sw", "se"] as const).map((corner) => (
                    <span
                      key={corner}
                      data-handle={corner}
                      aria-hidden="true"
                      className={`absolute h-6 w-6 rounded-full border-2 border-[#181816] bg-white ${
                        corner === "nw"
                          ? "-left-3 -top-3 cursor-nwse-resize"
                          : corner === "ne"
                            ? "-right-3 -top-3 cursor-nesw-resize"
                            : corner === "sw"
                              ? "-bottom-3 -left-3 cursor-nesw-resize"
                              : "-bottom-3 -right-3 cursor-nwse-resize"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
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
            <span>{sampled.quality.message}</span>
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
              className="h-12 w-12 shrink-0 rounded-[10px] border border-black/10"
              style={{ backgroundColor: sampled?.hex ?? "#edeae2" }}
              aria-label={sampled ? `Sampled colour ${sampled.hex}` : "Sampling"}
            />
            <div className="min-w-0">
              <div className="text-xs text-[var(--ink-muted)]">
                {sampled?.whiteBalanced ? "Sampled (WB)" : "Sampled pigment"}
              </div>
              <div className="tabular truncate text-base font-medium text-[var(--ink)]">
                {sampled ? sampled.hex.toUpperCase() : "Selecting..."}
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
