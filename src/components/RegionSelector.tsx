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

    // A quick tap centers a neat sampling box over the tapped garment area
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
    <div className="flex min-h-dvh flex-col bg-[var(--paper)]">
      <header className="safe-top flex items-center justify-between border-b border-[var(--rule)] bg-[var(--surface)] px-4 pb-3">
        <button
          type="button"
          onClick={onRetake}
          className="flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--rule)] px-3 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
          {retakeLabel}
        </button>
        <span className="text-sm font-medium text-[var(--ink)]">
          {modeConfig.selectHeading}
        </span>
        <div className="w-16" aria-hidden="true" />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-5">
        <p className="mb-3 max-w-md text-center text-sm text-[var(--ink-secondary)]">
          {modeConfig.selectHint}
        </p>

        {loadError ? (
          <div className="w-full max-w-sm rounded-[8px] border border-[var(--err-rule)] bg-[var(--err-bg)] p-5 text-sm text-[var(--err-ink)]">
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
            aria-label="Clothing colour selection area. Tap or drag to select a region."
            className="relative w-full max-w-md touch-none select-none overflow-hidden rounded-[6px] border border-[var(--rule-strong)] bg-[#141414]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageSrc}
              alt="Captured garment for colour sampling"
              draggable={false}
              className="block max-h-[58dvh] w-full object-contain"
            />
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

            {imageReady && (
              <div
                className="pointer-events-none absolute border-2 border-white"
                style={{
                  left: `${selection.x * 100}%`,
                  top: `${selection.y * 100}%`,
                  width: `${selection.width * 100}%`,
                  height: `${selection.height * 100}%`,
                  boxShadow: "0 0 0 9999px rgba(14, 14, 14, 0.48)",
                }}
              >
                <span className="absolute -left-1 -top-1 h-2.5 w-2.5 border-l-2 border-t-2 border-white" />
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 border-r-2 border-t-2 border-white" />
                <span className="absolute -bottom-1 -left-1 h-2.5 w-2.5 border-b-2 border-l-2 border-white" />
                <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 border-b-2 border-r-2 border-white" />
              </div>
            )}
          </div>
        )}

        {sampleError && (
          <p className="mt-3 text-sm text-[var(--err-ink)]">{sampleError}</p>
        )}
      </main>

      <footer className="safe-bottom border-t border-[var(--rule)] bg-[var(--surface)] px-4 pt-4">
        <div className="mx-auto flex max-w-md items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="h-11 w-11 shrink-0 rounded-[4px] border border-[var(--rule-strong)]"
              style={{ backgroundColor: sampled?.hex ?? "#e0e0dc" }}
              aria-label={sampled ? `Sampled colour ${sampled.hex}` : "Sampling"}
            />
            <div className="min-w-0">
              <div className="text-xs text-[var(--ink-muted)]">
                Sampled colour
              </div>
              <div className="tabular truncate text-sm font-medium text-[var(--ink)]">
                {sampled ? sampled.hex.toUpperCase() : "Selecting..."}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!sampled}
            onClick={() => sampled && onConfirm(sampled)}
            className="h-11 shrink-0 rounded-[6px] bg-[var(--ink)] px-5 text-sm font-medium text-[var(--paper)] transition-colors hover:bg-[#2a2a28] disabled:opacity-40"
          >
            Identify colour
          </button>
        </div>
      </footer>
    </div>
  );
}
