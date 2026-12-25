"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Home, ImagePlus, Search, Shirt } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { BrowseView } from "@/components/BrowseView";
import { CameraView } from "@/components/CameraView";
import { ColorMatchSheet } from "@/components/ColorMatchSheet";
import { ManualSearchSheet } from "@/components/ManualSearchSheet";
import { RegionSelector } from "@/components/RegionSelector";
import { ResultsView } from "@/components/ResultsView";
import { SizeSelector } from "@/components/SizeSelector";
import { findClosestColors } from "@/lib/color-matcher";
import { getColorByHex, getPaletteById } from "@/lib/palette-index";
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

// Real featured Sanzo Wada plates users can tap through on the home screen
const FEATURED_PLATE_IDS = [176, 33, 27, 1, 206, 342];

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
  const [featuredIdx, setFeaturedIdx] = useState(0);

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

  const featuredPalette = useMemo(
    () =>
      getPaletteById(FEATURED_PLATE_IDS[featuredIdx % FEATURED_PLATE_IDS.length]) ??
      getPaletteById(1)!,
    [featuredIdx]
  );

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

  const handleTabSwitch = (tab: "scan" | "browse" | "saved") => {
    if (tab === "scan") {
      setStep("home");
    } else if (tab === "browse") {
      setBrowseFavoritesOnly(false);
      setStep("browse");
    } else {
      setBrowseFavoritesOnly(true);
      setStep("browse");
    }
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
        <div className="animate-view-in flex min-h-dvh flex-col bg-[var(--paper)]">
          {/* Calm minimal top bar */}
          <header className="safe-top flex items-center justify-between px-5 pb-2">
            <div className="flex items-center gap-2">
              <span
                className="grid h-5 w-5 grid-cols-2 grid-rows-2 overflow-hidden rounded-[3px]"
                aria-hidden="true"
              >
                <span style={{ backgroundColor: "#d96629" }} />
                <span style={{ backgroundColor: "#0093a5" }} />
                <span style={{ backgroundColor: "#e2b540" }} />
                <span style={{ backgroundColor: "#12354e" }} />
              </span>
              <span className="text-sm font-semibold tracking-[-0.01em] text-[var(--ink)]">
                Sanzo
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchTarget("base");
                setSearchOpen(true);
              }}
              aria-label="Search dictionary colours"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)] transition-opacity hover:opacity-80"
            >
              <Search className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </header>

          <main className="pb-tab-bar mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-4">
            {/* Hero pigment plate drawn straight from the real Sanzo Wada book */}
            <button
              type="button"
              onClick={() => setFeaturedIdx((i) => (i + 1) % FEATURED_PLATE_IDS.length)}
              aria-label={`Cycle featured Sanzo palette, currently Combination No. ${featuredPalette.id}`}
              className="card-surface group block w-full overflow-hidden rounded-[22px] text-left transition-transform duration-150 active:scale-[0.99]"
            >
              <div
                className="grid h-44 w-full"
                style={{
                  gridTemplateColumns: `repeat(${featuredPalette.colors.length}, minmax(0, 1fr))`,
                }}
              >
                {featuredPalette.colors.map((c) => (
                  <span
                    key={c.hex}
                    className="h-full w-full transition-colors duration-300"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <div className="flex min-w-0 items-baseline gap-2.5">
                  <span className="font-display tabular shrink-0 whitespace-nowrap text-xl leading-none text-[var(--ink)]">
                    No. {featuredPalette.id}
                  </span>
                  <span className="truncate text-xs text-[var(--ink-muted)]">
                    {featuredPalette.colors.map((c) => c.name).join(" · ")}
                  </span>
                </div>
                <span className="shrink-0 whitespace-nowrap pl-2 text-[11px] font-medium text-[var(--ink-muted)]">
                  Tap next
                </span>
              </div>
            </button>

            {/* Primary heading & mode toggle */}
            <div className="mt-7 flex items-end justify-between gap-3">
              <div>
                <h1 className="font-display text-[44px] leading-[1.02] tracking-[-0.02em] text-[var(--ink)]">
                  Scan a Colour
                </h1>
                <p className="mt-2 max-w-[30ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {mode === "wardrobe"
                    ? "Match any garment against 159 Sanzo Wada colours and 348 authentic palettes."
                    : "Match walls, sofas, or wood against 159 Sanzo Wada colours and 348 palettes."}
                </p>
              </div>
            </div>

            {/* Clean pill toggle for Wardrobe vs Home */}
            <div
              className="mt-5 inline-flex self-start rounded-full bg-[var(--paper-deep)] p-1"
              role="group"
              aria-label="Context mode"
            >
              <button
                type="button"
                onClick={() => handleModeChange("wardrobe")}
                aria-pressed={mode === "wardrobe"}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  mode === "wardrobe"
                    ? "bg-[var(--ink)] text-[#f6f4ef]"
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
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  mode === "home"
                    ? "bg-[var(--ink)] text-[#f6f4ef]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                }`}
              >
                <Home className="h-3.5 w-3.5" strokeWidth={1.6} />
                Home
              </button>
            </div>

            {fileError && (
              <div className="mt-4 rounded-[12px] bg-[var(--err-bg)] px-4 py-2.5 text-xs text-[var(--err-ink)]">
                {fileError}
              </div>
            )}

            {/* Clear, tactile primary actions */}
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setStep("camera")}
                className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-[var(--ink)] px-5 text-[15px] font-medium text-[#f6f4ef] transition-transform duration-150 hover:opacity-92 active:scale-[0.98]"
              >
                <Camera className="h-4.5 w-4.5" strokeWidth={1.8} />
                Open phone camera
              </button>
              <button
                type="button"
                onClick={openGallery}
                className="flex h-[50px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-[var(--surface)] px-5 text-[15px] font-medium text-[var(--ink)] shadow-[var(--shadow-card)] transition-transform duration-150 hover:bg-[var(--surface-subtle)] active:scale-[0.98]"
              >
                <ImagePlus className="h-4.5 w-4.5" strokeWidth={1.6} />
                Upload from gallery
              </button>
            </div>

            {/* Compact recent colour-only strip */}
            {recents.length > 0 && (
              <section aria-label="Recent colours" className="mt-7">
                <div className="mb-2.5 flex items-baseline justify-between px-0.5">
                  <h2 className="text-xs font-medium text-[var(--ink-secondary)]">
                    Recent colours
                  </h2>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    No photos saved
                  </span>
                </div>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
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
                        className="flex shrink-0 items-center gap-2.5 rounded-full bg-[var(--surface)] py-1.5 pl-1.5 pr-3.5 shadow-[var(--shadow-card)] transition-opacity hover:opacity-85"
                      >
                        <span
                          className="h-7 w-7 rounded-full border border-black/10"
                          style={{ backgroundColor: color.hex }}
                        />
                        <div className="text-left">
                          <div className="max-w-24 truncate text-xs font-medium text-[var(--ink)]">
                            {color.name}
                          </div>
                          {entry.tag && (
                            <div className="text-[10px] leading-tight text-[var(--ink-muted)]">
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

            <p className="mt-8 text-center text-[11px] leading-relaxed text-[var(--ink-muted)]">
              Processed on-device · Photos are never uploaded or stored
            </p>
          </main>

          <BottomNav
            active="scan"
            savedCount={favoriteIds.length}
            onSelect={handleTabSwitch}
          />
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
          onSwitchTab={handleTabSwitch}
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
