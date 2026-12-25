"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  clampSelectionRect,
  sampleRepresentativeColor,
} from "@/lib/image-processing";
import { MODE_CONFIG } from "@/lib/modes";
import type { AppMode, SampledColorResult, SelectionRect } from "@/lib/types";

interface RegionSelectorProps {
  imageSrc: string;
  retakeLabel: string;
  mode?: AppMode;
  onRetake: () => void;
  onConfirm: (sampled: SampledColorResult) => void;
}

const DEFAULT_SELECTION: SelectionRect = {
  x: 0.3,
  y: 0.3,
  width: 0.4,
  height: 0.4,
};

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
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const [selection, setSelection] = useState<SelectionRect>(DEFAULT_SELECTION);
  const [imageReady, setImageReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sampled, setSampled] = useState<SampledColorResult | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);

  const runSample = useCallback((rect: SelectionRect) => {
    const imgData = imageDataRef.current;
    if (!imgData) return;
    try {
      const result = sampleRepresentativeColor(
        { data: imgData.data, width: imgData.width, height: imgData.height },
        rect
      );
      setSampled(result);
      setSampleError(null);
    } catch (err) {
      setSampled(null);
      setSampleError(
        err instanceof Error ? err.message : "Could not sample that region."
      );
    }
  }, []);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const maxDim = 640;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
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
      runSample(DEFAULT_SELECTION);
    };
    img.onerror = () => {
      setLoadError("Could not load this image. Choose a different photo.");
    };
    img.src = imageSrc;
  }, [imageSrc, runSample]);

  const toNormalizedPoint = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageReady) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalizedPoint(e.clientX, e.clientY);
    dragStartRef.current = pt;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const current = toNormalizedPoint(e.clientX, e.clientY);
    const dx = Math.abs(current.x - start.x);
    const dy = Math.abs(current.y - start.y);
    if (dx < 0.02 && dy < 0.02) return;

    const next = clampSelectionRect({
      x: Math.min(start.x, current.x),
      y: Math.min(start.y, current.y),
      width: dx,
      height: dy,
    });
    setSelection(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    dragStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const end = toNormalizedPoint(e.clientX, e.clientY);
    const dx = Math.abs(end.x - start.x);
    const dy = Math.abs(end.y - start.y);

    let next: SelectionRect;
    if (dx < 0.03 && dy < 0.03) {
      const box = 0.22;
      next = clampSelectionRect({
        x: end.x - box / 2,
        y: end.y - box / 2,
        width: box,
        height: box,
      });
    } else {
      next = clampSelectionRect({
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: dx,
        height: dy,
      });
    }

    setSelection(next);
    runSample(next);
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
          {modeConfig.selectHeading}
        </span>
        <div className="w-20" aria-hidden="true" />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-4">
        <p className="mb-4 max-w-xs text-center text-xs leading-relaxed text-white/70">
          {modeConfig.selectHint}
        </p>

        {loadError ? (
          <div className="w-full max-w-sm rounded-[14px] bg-[#2a1d1d] p-5 text-sm text-[#f7c6c6]">
            {loadError}
          </div>
        ) : (
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role="application"
            aria-label="Colour selection area. Tap or drag to select a region."
            className="relative w-full max-w-md touch-none select-none overflow-hidden rounded-[14px] bg-black"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageSrc}
              alt="Captured image for colour sampling"
              draggable={false}
              className="block max-h-[58dvh] w-full object-contain"
            />
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

            {imageReady && (
              <div
                className="pointer-events-none absolute rounded-[4px] border-2 border-white"
                style={{
                  left: `${selection.x * 100}%`,
                  top: `${selection.y * 100}%`,
                  width: `${selection.width * 100}%`,
                  height: `${selection.height * 100}%`,
                  boxShadow: "0 0 0 9999px rgba(12, 12, 11, 0.56)",
                }}
              >
                <span className="absolute -left-1 -top-1 h-3 w-3 rounded-tl-[2px] border-l-[3px] border-t-[3px] border-white" />
                <span className="absolute -right-1 -top-1 h-3 w-3 rounded-tr-[2px] border-r-[3px] border-t-[3px] border-white" />
                <span className="absolute -bottom-1 -left-1 h-3 w-3 rounded-bl-[2px] border-b-[3px] border-l-[3px] border-white" />
                <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-br-[2px] border-b-[3px] border-r-[3px] border-white" />
              </div>
            )}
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
                Sampled pigment
              </div>
              <div className="tabular truncate text-base font-medium text-[var(--ink)]">
                {sampled ? sampled.hex.toUpperCase() : "Selecting..."}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!sampled}
            onClick={() => sampled && onConfirm(sampled)}
            className="h-12 shrink-0 rounded-[12px] bg-[var(--ink)] px-5 text-sm font-medium text-[#f6f4ef] transition-transform duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-40"
          >
            Identify colour
          </button>
        </div>
      </footer>
    </div>
  );
}
