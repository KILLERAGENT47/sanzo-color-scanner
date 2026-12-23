"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Search } from "lucide-react";
import { CameraView } from "@/components/CameraView";
import { ColorMatchSheet } from "@/components/ColorMatchSheet";
import { ManualSearchSheet } from "@/components/ManualSearchSheet";
import { RegionSelector } from "@/components/RegionSelector";
import { ResultsView } from "@/components/ResultsView";
import { SizeSelector } from "@/components/SizeSelector";
import { findClosestColors } from "@/lib/color-matcher";
import type {
  ColorMatch,
  PaletteSize,
  SampledColorResult,
  SanzoColor,
} from "@/lib/types";

type Step = "home" | "camera" | "select" | "match" | "size" | "results";

// Quiet archival swatch preview drawn directly from the real Sanzo palette
const SPECIMEN_SWATCHES = ["#c93b2b", "#e8c45e", "#2d5a68", "#1f2e2b"];

export function SanzoApp() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<Step>("home");
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [inputOrigin, setInputOrigin] = useState<"camera" | "gallery">("camera");
  const [sampled, setSampled] = useState<SampledColorResult | null>(null);
  const [matches, setMatches] = useState<ColorMatch[]>([]);
  const [baseColor, setBaseColor] = useState<SanzoColor | null>(null);
  const [paletteSize, setPaletteSize] = useState<PaletteSize>(2);
  const [searchOpen, setSearchOpen] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const openGallery = () => {
    setFileError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFileError("Select an image file (JPEG, PNG, or WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageSrc(reader.result);
        setInputOrigin("gallery");
        setFileError(null);
        setStep("select");
      }
    };
    reader.onerror = () => {
      setFileError("Could not read that image file. Try another photo.");
    };
    reader.readAsDataURL(file);
  };

  const handleCameraCapture = (dataUrl: string) => {
    setImageSrc(dataUrl);
    setInputOrigin("camera");
    setStep("select");
  };

  const handleRegionConfirm = (result: SampledColorResult) => {
    setSampled(result);
    setMatches(findClosestColors(result.rgb, 3));
    setStep("match");
  };

  const handleBaseColorConfirmed = (color: SanzoColor) => {
    setBaseColor(color);
    setStep("size");
  };

  const handleSizeSelected = (size: PaletteSize) => {
    setPaletteSize(size);
    setStep("results");
  };

  const resetToHome = () => {
    setImageSrc(null);
    setSampled(null);
    setMatches([]);
    setFileError(null);
    setStep("home");
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {step === "home" && (
        <div className="flex min-h-dvh flex-col bg-[var(--paper)]">
          <header className="safe-top flex items-center justify-between border-b border-[var(--rule)] bg-[var(--surface)] px-5 pb-3.5">
            <div className="flex items-center gap-2.5">
              <span
                className="grid h-6 w-6 grid-cols-2 grid-rows-2 overflow-hidden rounded-[2px] border border-black/15"
                aria-hidden="true"
              >
                {SPECIMEN_SWATCHES.map((hex) => (
                  <span key={hex} style={{ backgroundColor: hex }} />
                ))}
              </span>
              <span className="text-sm font-semibold tracking-tight text-[var(--ink)]">
                Sanzo Color Scanner
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search dictionary colours"
              className="flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--rule)] px-3 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.7} />
              Search
            </button>
          </header>

          <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
            <div className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-6">
              <div
                className="mb-6 grid h-16 grid-cols-4 overflow-hidden rounded-[3px] border border-black/10"
                aria-hidden="true"
              >
                <span style={{ backgroundColor: "#2f4f4f" }} />
                <span style={{ backgroundColor: "#c94b3b" }} />
                <span style={{ backgroundColor: "#e6c86e" }} />
                <span style={{ backgroundColor: "#d9c6b0" }} />
              </div>

              <h1 className="text-2xl font-medium leading-tight tracking-tight text-[var(--ink)]">
                Scan a Colour
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Match a clothing item to Sanzo Wada&apos;s{" "}
                <em>A Dictionary of Color Combinations</em> and browse authentic
                2, 3, and 4 colour palettes.
              </p>

              {fileError && (
                <div className="mt-4 rounded-[6px] border border-[var(--err-rule)] bg-[var(--err-bg)] px-3 py-2 text-xs text-[var(--err-ink)]">
                  {fileError}
                </div>
              )}

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep("camera")}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--ink)] px-4 text-sm font-medium text-[var(--paper)] transition-colors hover:bg-[#2a2a28]"
                >
                  <Camera className="h-4 w-4" strokeWidth={1.7} />
                  Open phone camera
                </button>
                <button
                  type="button"
                  onClick={openGallery}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-[6px] border border-[var(--rule-strong)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
                >
                  <ImagePlus className="h-4 w-4" strokeWidth={1.7} />
                  Upload from gallery
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 divide-x divide-[var(--rule)] rounded-[6px] border border-[var(--rule)] bg-[var(--surface)] py-3 text-center">
              <div>
                <div className="tabular text-sm font-semibold text-[var(--ink)]">
                  159
                </div>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  Colours
                </div>
              </div>
              <div>
                <div className="tabular text-sm font-semibold text-[var(--ink)]">
                  348
                </div>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  Palettes
                </div>
              </div>
              <div>
                <div className="text-sm font-semibold text-[var(--ink)]">
                  Local
                </div>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  On-device
                </div>
              </div>
            </div>
          </main>

          <footer className="safe-bottom px-5 text-center text-[11px] leading-relaxed text-[var(--ink-muted)]">
            Photos are processed locally in your browser and are never uploaded
            or saved. Palette data adapted from Sanzo Wada (MIT dataset by Matt
            DesLauriers).
          </footer>
        </div>
      )}

      {step === "camera" && (
        <CameraView
          onCapture={handleCameraCapture}
          onUploadClick={openGallery}
          onClose={() => setStep("home")}
        />
      )}

      {step === "select" && imageSrc && (
        <RegionSelector
          imageSrc={imageSrc}
          retakeLabel={inputOrigin === "camera" ? "Retake" : "Replace"}
          onRetake={() => {
            if (inputOrigin === "camera") {
              setStep("camera");
            } else {
              openGallery();
            }
          }}
          onConfirm={handleRegionConfirm}
        />
      )}

      {step === "match" && sampled && (
        <ColorMatchSheet
          sampled={sampled}
          matches={matches}
          onBack={() => setStep("select")}
          onConfirm={handleBaseColorConfirmed}
          onOpenSearch={() => setSearchOpen(true)}
        />
      )}

      {step === "size" && baseColor && (
        <SizeSelector
          baseColor={baseColor}
          onBack={() => (sampled ? setStep("match") : setStep("home"))}
          onSelectSize={handleSizeSelected}
        />
      )}

      {step === "results" && baseColor && (
        <ResultsView
          baseColor={baseColor}
          size={paletteSize}
          onChangeSize={setPaletteSize}
          onBack={() => setStep("size")}
          onScanAnother={resetToHome}
          onOpenSearch={() => setSearchOpen(true)}
        />
      )}

      <ManualSearchSheet
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectColor={handleBaseColorConfirmed}
      />
    </>
  );
}
