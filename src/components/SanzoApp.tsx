"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Camera, Grid2x2, Home, ImagePlus, Search, Shirt } from "lucide-react";
import { BrowseView } from "@/components/BrowseView";
import { CameraView } from "@/components/CameraView";
import { ColorMatchSheet } from "@/components/ColorMatchSheet";
import { ManualSearchSheet } from "@/components/ManualSearchSheet";
import { RegionSelector } from "@/components/RegionSelector";
import { ResultsView } from "@/components/ResultsView";
import { SizeSelector } from "@/components/SizeSelector";
import { findClosestColors } from "@/lib/color-matcher";
import { getColorByHex } from "@/lib/palette-index";
import {
  addRecentScan,
  loadAppMode,
  loadFavorites,
  loadRecentScans,
  loadSlotAssignments,
  saveAppMode,
  saveSlotAssignment,
  toggleFavoriteId,
} from "@/lib/storage";
import type {
  AppMode,
  ColorMatch,
  PaletteSize,
  RecentScanEntry,
  SampledColorResult,
  SanzoColor,
  SlotAssignment,
} from "@/lib/types";

type Step =
  | "home"
  | "camera"
  | "select"
  | "match"
  | "size"
  | "results"
  | "browse";

// Quiet archival swatch preview drawn directly from the real Sanzo palette
const SPECIMEN_SWATCHES = ["#c93b2b", "#e8c45e", "#2d5a68", "#1f2e2b"];

export function SanzoApp() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<Step>("home");
  const [mode, setMode] = useState<AppMode>("wardrobe");
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [recents, setRecents] = useState<RecentScanEntry[]>([]);
  const [slotAssignments, setSlotAssignments] = useState<
    Record<number, SlotAssignment>
  >({});
  const [browseFavoritesOnly, setBrowseFavoritesOnly] = useState(false);

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [inputOrigin, setInputOrigin] = useState<"camera" | "gallery">("camera");
  const [sampled, setSampled] = useState<SampledColorResult | null>(null);
  const [matches, setMatches] = useState<ColorMatch[]>([]);
  const [baseColor, setBaseColor] = useState<SanzoColor | null>(null);
  const [baseTag, setBaseTag] = useState<string | undefined>(undefined);
  const [pairColor, setPairColor] = useState<SanzoColor | null>(null);
  const [paletteSize, setPaletteSize] = useState<PaletteSize>(2);
  const [searchTarget, setSearchTarget] = useState<"base" | "pair">("base");
  const [searchOpen, setSearchOpen] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    setMode(loadAppMode());
    setFavoriteIds(loadFavorites());
    setRecents(loadRecentScans());
    setSlotAssignments(loadSlotAssignments());
  }, []);

  const handleModeChange = (next: AppMode) => {
    setMode(next);
    saveAppMode(next);
  };

  const handleToggleFavorite = (id: number) => {
    setFavoriteIds((prev) => toggleFavoriteId(prev, id));
  };

  const handleSaveSlotAssignment = (
    paletteId: number,
    assignment: SlotAssignment
  ) => {
    setSlotAssignments((prev) => saveSlotAssignment(prev, paletteId, assignment));
  };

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

  const recordColorChoice = (color: SanzoColor, tag?: string) => {
    setRecents((prev) =>
      addRecentScan(prev, {
        hex: color.hex,
        name: color.name,
        mode,
        tag,
      })
    );
  };

  const handleBaseColorConfirmed = (color: SanzoColor, tag?: string) => {
    setBaseColor(color);
    setBaseTag(tag);
    setPairColor(null);
    recordColorChoice(color, tag);
    setStep("size");
  };

  const handleSearchColorSelected = (color: SanzoColor) => {
    if (searchTarget === "pair") {
      setPairColor(color.hex === baseColor?.hex ? null : color);
      setSearchTarget("base");
      return;
    }
    handleBaseColorConfirmed(color);
  };

  const handleSwitchBaseColor = (color: SanzoColor, size: PaletteSize) => {
    setBaseColor(color);
    setBaseTag(undefined);
    setPaletteSize(size);
    recordColorChoice(color);
    setStep("results");
  };

  const handleSizeSelected = (size: PaletteSize) => {
    setPaletteSize(size);
    setStep("results");
  };

  const openBrowse = (favoritesOnly = false) => {
    setBrowseFavoritesOnly(favoritesOnly);
    setStep("browse");
  };

  const resetToHome = () => {
    setImageSrc(null);
    setSampled(null);
    setMatches([]);
    setPairColor(null);
    setBaseTag(undefined);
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
              onClick={() => {
                setSearchTarget("base");
                setSearchOpen(true);
              }}
              aria-label="Search dictionary colours"
              className="flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--rule)] px-3 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.7} />
              Search
            </button>
          </header>

          <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-8">
            <div className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-6">
              <div className="mb-5 flex items-center justify-between gap-2">
                <div
                  className="inline-flex rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] p-0.5"
                  role="group"
                  aria-label="Context mode"
                >
                  <button
                    type="button"
                    onClick={() => handleModeChange("wardrobe")}
                    aria-pressed={mode === "wardrobe"}
                    className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors ${
                      mode === "wardrobe"
                        ? "bg-[var(--ink)] text-[var(--paper)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Shirt className="h-3.5 w-3.5" strokeWidth={1.6} />
                    Wardrobe
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange("home")}
                    aria-pressed={mode === "home"}
                    className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors ${
                      mode === "home"
                        ? "bg-[var(--ink)] text-[var(--paper)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Home className="h-3.5 w-3.5" strokeWidth={1.6} />
                    Home
                  </button>
                </div>
              </div>

              <div
                className="mb-5 grid h-14 grid-cols-4 overflow-hidden rounded-[3px] border border-black/10"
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
                {mode === "wardrobe"
                  ? "Match a clothing item to Sanzo Wada's "
                  : "Match a wall, sofa, or accent to Sanzo Wada's "}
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

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openBrowse(false)}
                className="flex h-11 items-center justify-center gap-2 rounded-[6px] border border-[var(--rule)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
              >
                <Grid2x2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                Browse 348 palettes
              </button>
              <button
                type="button"
                onClick={() => openBrowse(true)}
                className="tabular flex h-11 items-center justify-center gap-2 rounded-[6px] border border-[var(--rule)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
              >
                <Bookmark className="h-3.5 w-3.5" strokeWidth={1.7} />
                Saved ({favoriteIds.length})
              </button>
            </div>

            {recents.length > 0 && (
              <section
                aria-label="Recent colours"
                className="mt-4 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-3.5"
              >
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-xs font-medium text-[var(--ink-secondary)]">
                    Recent scans
                  </h2>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Colours only · no photos saved
                  </span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-0.5">
                  {recents.map((entry) => {
                    const color = getColorByHex(entry.hex);
                    if (!color) return null;
                    return (
                      <button
                        key={`${entry.mode}-${entry.hex}`}
                        type="button"
                        onClick={() => {
                          setMode(entry.mode);
                          saveAppMode(entry.mode);
                          setBaseColor(color);
                          setBaseTag(entry.tag);
                          setPairColor(null);
                          setStep("size");
                        }}
                        className="flex shrink-0 items-center gap-2 rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] px-2.5 py-1.5 text-left transition-colors hover:border-[var(--ink)]"
                      >
                        <span
                          className="h-5 w-5 rounded-[3px] border border-black/15"
                          style={{ backgroundColor: color.hex }}
                        />
                        <div className="max-w-28">
                          <div className="truncate text-xs font-medium text-[var(--ink)]">
                            {color.name}
                          </div>
                          {entry.tag && (
                            <div className="truncate text-[10px] text-[var(--ink-muted)]">
                              {entry.tag}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <div className="mt-4 grid grid-cols-3 divide-x divide-[var(--rule)] rounded-[6px] border border-[var(--rule)] bg-[var(--surface)] py-3 text-center">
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
          mode={mode}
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
          mode={mode}
          onBack={() => setStep("select")}
          onConfirm={handleBaseColorConfirmed}
          onOpenSearch={() => {
            setSearchTarget("base");
            setSearchOpen(true);
          }}
        />
      )}

      {step === "size" && baseColor && (
        <SizeSelector
          baseColor={baseColor}
          baseTag={baseTag}
          pairColor={pairColor}
          mode={mode}
          onBack={() => (sampled ? setStep("match") : setStep("home"))}
          onAddPairColor={() => {
            setSearchTarget("pair");
            setSearchOpen(true);
          }}
          onClearPairColor={() => setPairColor(null)}
          onSwitchBaseColor={handleSwitchBaseColor}
          onSelectSize={handleSizeSelected}
        />
      )}

      {step === "results" && baseColor && (
        <ResultsView
          baseColor={baseColor}
          pairColor={pairColor}
          size={paletteSize}
          mode={mode}
          favoriteIds={favoriteIds}
          onToggleFavorite={handleToggleFavorite}
          slotAssignments={slotAssignments}
          onSaveSlotAssignment={handleSaveSlotAssignment}
          onChangeSize={setPaletteSize}
          onSwitchBaseColor={handleSwitchBaseColor}
          onBack={() => setStep("size")}
          onScanAnother={resetToHome}
          onOpenSearch={() => {
            setSearchTarget("base");
            setSearchOpen(true);
          }}
        />
      )}

      {step === "browse" && (
        <BrowseView
          mode={mode}
          initialFavoritesOnly={browseFavoritesOnly}
          favoriteIds={favoriteIds}
          onToggleFavorite={handleToggleFavorite}
          slotAssignments={slotAssignments}
          onSaveSlotAssignment={handleSaveSlotAssignment}
          onBack={() => setStep("home")}
        />
      )}

      <ManualSearchSheet
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          setSearchTarget("base");
        }}
        onSelectColor={handleSearchColorSelected}
      />
    </>
  );
}
