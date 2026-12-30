"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Camera, ImagePlus, Layers, Search } from "lucide-react";
import { BottomNav, type NavTab } from "@/components/BottomNav";
import { CameraView, type CameraCaptureMode } from "@/components/CameraView";
import { ColorMatchSheet } from "@/components/ColorMatchSheet";
import { ManualSearchSheet } from "@/components/ManualSearchSheet";
import type { OutfitSubView } from "@/components/OutfitView";
import { RegionSelector } from "@/components/RegionSelector";
import { ResultsView } from "@/components/ResultsView";
import { SizeSelector } from "@/components/SizeSelector";
import { findClosestColors } from "@/lib/color-matcher";
import { hapticTap } from "@/lib/haptics";
import { sortPiecesByWearingOrder } from "@/lib/outfits";
import { getColorByHex, getPaletteById } from "@/lib/palette-index";
import { formatSkinProfileLabel, getMonkSwatch } from "@/lib/skin-tone";
import {
  addRecentScan,
  addWardrobeItem,
  clearSkinProfile,
  loadFavorites,
  loadRecentScans,
  loadSavedOutfits,
  loadSkinProfile,
  loadSlotAssignments,
  loadWardrobeItems,
  removeSavedOutfit,
  removeWardrobeItem,
  renameSavedOutfit,
  saveAppMode,
  saveOutfit,
  saveSkinProfile,
  saveSlotAssignment,
  toggleFavoriteId,
} from "@/lib/storage";
import {
  applyTheme,
  loadSavedTheme,
  SANZO_THEMES,
  saveAndApplyTheme,
  type ThemeId,
} from "@/lib/themes";
import {
  CameraViewSkeleton,
  TabViewSkeleton,
} from "@/components/ViewSkeleton";
import type {
  AppMode,
  ColorMatch,
  OutfitPieceSlot,
  Palette,
  PaletteSize,
  RecentScanEntry,
  SampledColorResult,
  SanzoColor,
  SavedOutfit,
  SkinToneProfile,
  SlotAssignment,
  WardrobeItem,
} from "@/lib/types";

const BrowseView = dynamic(
  () => import("@/components/BrowseView").then((m) => m.BrowseView),
  { loading: () => <TabViewSkeleton variant="browse" activeTab="browse" /> }
);
const ComboChooserView = dynamic(
  () => import("@/components/ComboChooserView").then((m) => m.ComboChooserView),
  { loading: () => <CameraViewSkeleton /> }
);
const OutfitView = dynamic(
  () => import("@/components/OutfitView").then((m) => m.OutfitView),
  { loading: () => <TabViewSkeleton variant="outfit" activeTab="outfit" /> }
);
const SkinToneSheet = dynamic(
  () => import("@/components/SkinToneSheet").then((m) => m.SkinToneSheet),
  { ssr: false }
);
const WardrobeView = dynamic(
  () => import("@/components/WardrobeView").then((m) => m.WardrobeView),
  { loading: () => <TabViewSkeleton variant="wardrobe" activeTab="wardrobe" /> }
);

type Step =
  | "home"
  | "camera"
  | "select"
  | "combo"
  | "match"
  | "size"
  | "results"
  | "browse"
  | "outfit"
  | "wardrobe";

// Real featured Sanzo Wada plates users can tap through on the home screen
const FEATURED_PLATE_IDS = [176, 33, 27, 1, 206, 342];

export function SanzoApp() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<Step>("home");
  const [mode, setMode] = useState<AppMode>("wardrobe");
  const [theme, setTheme] = useState<ThemeId>("washi");
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [recents, setRecents] = useState<RecentScanEntry[]>([]);
  const [wardrobeItems, setWardrobeItems] = useState<WardrobeItem[]>([]);
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [outfitSubView, setOutfitSubView] = useState<OutfitSubView>("home");
  const [outfitSlots, setOutfitSlots] = useState<OutfitPieceSlot[]>([]);
  const [outfitActivePieceId, setOutfitActivePieceId] = useState<string | null>(
    null
  );
  const [outfitReturnPieceId, setOutfitReturnPieceId] = useState<string | null>(
    null
  );
  const [slotAssignments, setSlotAssignments] = useState<
    Record<number, SlotAssignment>
  >({});
  const [browseFavoritesOnly, setBrowseFavoritesOnly] = useState(false);
  const [browseForMySkin, setBrowseForMySkin] = useState(false);
  const [skinProfile, setSkinProfile] = useState<SkinToneProfile | null>(null);
  const [skinSheetOpen, setSkinSheetOpen] = useState(false);
  const [featuredIdx, setFeaturedIdx] = useState(0);

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [inputOrigin, setInputOrigin] = useState<"camera" | "gallery">("camera");
  const [captureMode, setCaptureMode] = useState<CameraCaptureMode>("single");
  const [sampled, setSampled] = useState<SampledColorResult | null>(null);
  const [matches, setMatches] = useState<ColorMatch[]>([]);
  const [baseColor, setBaseColor] = useState<SanzoColor | null>(null);
  const [baseTag, setBaseTag] = useState<string | undefined>(undefined);
  const [pairColor, setPairColor] = useState<SanzoColor | null>(null);
  const [paletteSize, setPaletteSize] = useState<PaletteSize>(2);
  const [searchTarget, setSearchTarget] = useState<"base" | "pair">("base");
  const [searchOpen, setSearchOpen] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const stateRef = useRef({
    step,
    searchOpen,
    skinSheetOpen,
    sampled: Boolean(sampled),
    outfitSubView,
    outfitReturnPieceId,
    inputOrigin,
  });
  stateRef.current = {
    step,
    searchOpen,
    skinSheetOpen,
    sampled: Boolean(sampled),
    outfitSubView,
    outfitReturnPieceId,
    inputOrigin,
  };

  const ownedHexes = useMemo(
    () => new Set(wardrobeItems.map((item) => item.colorHex.toLowerCase())),
    [wardrobeItems]
  );

  const featuredPalette = useMemo(
    () =>
      getPaletteById(FEATURED_PLATE_IDS[featuredIdx % FEATURED_PLATE_IDS.length]) ??
      getPaletteById(1)!,
    [featuredIdx]
  );

  const deckBackLeft = useMemo(
    () =>
      getPaletteById(
        FEATURED_PLATE_IDS[
          (featuredIdx + FEATURED_PLATE_IDS.length - 1) % FEATURED_PLATE_IDS.length
        ]
      ) ?? featuredPalette,
    [featuredIdx, featuredPalette]
  );

  const deckBackRight = useMemo(
    () =>
      getPaletteById(
        FEATURED_PLATE_IDS[(featuredIdx + 1) % FEATURED_PLATE_IDS.length]
      ) ?? featuredPalette,
    [featuredIdx, featuredPalette]
  );

  useEffect(() => {
    const tint = baseColor?.hex ?? featuredPalette.colors[0]?.hex;
    if (tint && typeof document !== "undefined") {
      document.documentElement.style.setProperty("--garment-tint", tint);
    }
  }, [baseColor?.hex, featuredPalette]);

  useEffect(() => {
    const savedTheme = loadSavedTheme();
    setTheme(savedTheme);
    applyTheme(savedTheme);
    setFavoriteIds(loadFavorites());
    setRecents(loadRecentScans());
    setWardrobeItems(loadWardrobeItems());
    setSavedOutfits(loadSavedOutfits());
    setSlotAssignments(loadSlotAssignments());
    setSkinProfile(loadSkinProfile());
  }, []);

  // Android hardware back button walks cleanly back through screens instead of exiting
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handlePromise: Promise<{ remove: () => Promise<void> }> | null = null;
    try {
      handlePromise = CapApp.addListener("backButton", () => {
        const cur = stateRef.current;
        if (cur.skinSheetOpen) {
          setSkinSheetOpen(false);
          return;
        }
        if (cur.searchOpen) {
          setSearchOpen(false);
          setSearchTarget("base");
          return;
        }
        switch (cur.step) {
          case "results":
            setStep("size");
            break;
          case "size":
            setStep(cur.sampled ? "match" : "home");
            break;
          case "match":
            setStep("select");
            break;
          case "combo":
            setStep(cur.inputOrigin === "camera" ? "camera" : "home");
            break;
          case "camera":
          case "select":
            if (cur.outfitReturnPieceId) {
              setOutfitReturnPieceId(null);
              setStep("outfit");
            } else {
              setStep("home");
            }
            break;
          case "outfit":
            if (cur.outfitSubView !== "home") {
              setOutfitSubView("home");
            } else {
              setStep("home");
            }
            break;
          case "browse":
          case "wardrobe":
            setStep("home");
            break;
          default:
            void CapApp.minimizeApp();
        }
      });
    } catch {
      // Ignore outside native shell
    }
    return () => {
      handlePromise?.then((h) => h.remove()).catch(() => {});
    };
  }, []);

  const handleToggleFavorite = (id: number) => {
    void hapticTap("light");
    setFavoriteIds((prev) => toggleFavoriteId(prev, id));
  };

  const handleSaveSlotAssignment = (
    paletteId: number,
    assignment: SlotAssignment
  ) => {
    setSlotAssignments((prev) => saveSlotAssignment(prev, paletteId, assignment));
  };

  const handleAddWardrobeItem = (input: {
    label: string;
    colorHex: string;
    tag?: string;
  }) => {
    setWardrobeItems((prev) => addWardrobeItem(prev, input));
  };

  const handleRemoveWardrobeItem = (id: string) => {
    setWardrobeItems((prev) => removeWardrobeItem(prev, id));
  };

  const openGallery = (nextMode: CameraCaptureMode = "single") => {
    setFileError(null);
    setCaptureMode(nextMode);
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
    const targetMode = stateRef.current.outfitReturnPieceId
      ? "single"
      : captureMode;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageSrc(reader.result);
        setInputOrigin("gallery");
        setFileError(null);
        setStep(targetMode === "combo" ? "combo" : "select");
      }
    };
    reader.onerror = () => {
      setFileError("Could not read that image file. Try another photo.");
    };
    reader.readAsDataURL(file);
  };

  const handleCameraCapture = (
    dataUrl: string,
    modeSelected: CameraCaptureMode
  ) => {
    const targetMode = outfitReturnPieceId ? "single" : modeSelected;
    setCaptureMode(targetMode);
    setImageSrc(dataUrl);
    setInputOrigin("camera");
    setStep(targetMode === "combo" ? "combo" : "select");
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
    recordColorChoice(color, tag);
    if (outfitReturnPieceId) {
      setOutfitSlots((prev) =>
        prev.map((slot) =>
          slot.pieceId === outfitReturnPieceId
            ? { ...slot, colorHex: color.hex }
            : slot
        )
      );
      setOutfitReturnPieceId(null);
      setOutfitSubView("build");
      setStep("outfit");
      return;
    }
    setBaseColor(color);
    setBaseTag(tag);
    setPairColor(null);
    setStep("size");
  };

  const handleSaveOutfit = (outfit: Omit<SavedOutfit, "id" | "createdAt">) => {
    setSavedOutfits((prev) => saveOutfit(prev, outfit));
  };

  const handleRemoveOutfit = (id: string) => {
    setSavedOutfits((prev) => removeSavedOutfit(prev, id));
  };

  const handleRenameOutfit = (id: string, name: string) => {
    setSavedOutfits((prev) => renameSavedOutfit(prev, id, name));
  };

  const handleRestoreBackup = (data: {
    favorites: number[];
    wardrobe: WardrobeItem[];
    outfits: SavedOutfit[];
    skinProfile?: SkinToneProfile | null;
  }) => {
    setFavoriteIds(data.favorites);
    setWardrobeItems(data.wardrobe);
    setSavedOutfits(data.outfits);
    if (data.skinProfile !== undefined) {
      setSkinProfile(data.skinProfile);
    }
  };

  const handleSaveSkinProfile = (profile: SkinToneProfile) => {
    saveSkinProfile(profile);
    setSkinProfile(profile);
    setSkinSheetOpen(false);
  };

  const handleClearSkinProfile = () => {
    clearSkinProfile();
    setSkinProfile(null);
    setBrowseForMySkin(false);
    setSkinSheetOpen(false);
  };

  const handleSaveAndBrowseSkin = (profile: SkinToneProfile) => {
    saveSkinProfile(profile);
    setSkinProfile(profile);
    setBrowseFavoritesOnly(false);
    setBrowseForMySkin(true);
    setSkinSheetOpen(false);
    setStep("browse");
  };

  const handleThemeChange = (nextTheme: ThemeId) => {
    setTheme(nextTheme);
    saveAndApplyTheme(nextTheme);
  };

  const handleBuildOutfitFromPalette = (palette: Palette) => {
    const template =
      palette.size === 2
        ? ["tshirt", "trousers"]
        : palette.size === 3
          ? ["tshirt", "overcoat", "trousers"]
          : ["tshirt", "overcoat", "trousers", "shoes"];
    const ordered = sortPiecesByWearingOrder(template).map((slot, idx) => ({
      ...slot,
      colorHex: palette.colors[idx]?.hex ?? null,
    }));
    setOutfitSlots(ordered);
    setOutfitActivePieceId(ordered[0]?.pieceId ?? null);
    setOutfitSubView("build");
    setStep("outfit");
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

  const handleTabSwitch = (tab: NavTab) => {
    setOutfitReturnPieceId(null);
    if (tab === "scan") {
      setStep("home");
    } else if (tab === "browse") {
      setBrowseFavoritesOnly(false);
      setBrowseForMySkin(false);
      setStep("browse");
    } else if (tab === "outfit") {
      setOutfitSubView("home");
      setStep("outfit");
    } else if (tab === "saved") {
      setBrowseFavoritesOnly(true);
      setBrowseForMySkin(false);
      setStep("browse");
    } else {
      setStep("wardrobe");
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
        <div className="animate-view-in flex min-h-dvh flex-col bg-transparent">
          <header className="atelier-bar safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[var(--rule-strong)] px-4 pb-2.5 shadow-[0_2px_10px_rgba(30,27,24,0.04)]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--ink)] shadow-[inset_0_1px_0_rgba(255,253,248,0.18),0_2px_6px_rgba(30,27,24,0.18)]">
                <svg
                  viewBox="40 38 112 112"
                  className="h-5 w-5 shrink-0"
                  aria-hidden="true"
                >
                  <polygon
                    points="92,40 81,40 69,55 42,65 66,146 92,146"
                    fill="#f7f4ee"
                  />
                  <polyline
                    points="73,50 57,86 68,94 60,104 92,149"
                    fill="none"
                    stroke="var(--ink)"
                    strokeWidth="4.5"
                    strokeLinejoin="round"
                    strokeLinecap="butt"
                  />
                  <polygon
                    points="100,40 111,40 123,55 150,65 126,146 100,146"
                    fill="var(--accent)"
                  />
                  <polyline
                    points="119,50 135,86 124,94 132,104 100,149"
                    fill="none"
                    stroke="var(--ink)"
                    strokeWidth="4.5"
                    strokeLinejoin="round"
                    strokeLinecap="butt"
                  />
                  <path
                    d="M92,40 C87,43 84,46 79,46 L79,52 L92,52 Z"
                    fill="var(--ink)"
                  />
                </svg>
              </span>
              <div className="flex flex-col leading-none">
                <span className="font-editorial text-[24px] leading-none text-[var(--ink)]">
                  One Drip
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Paper theme"
                className="flex h-9 items-center gap-2 rounded-[12px] border border-[var(--rule-strong)] bg-[var(--paper-deep)]/70 px-2.5 shadow-[inset_0_1px_2px_rgba(30,27,24,0.08)]"
              >
                {SANZO_THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        void hapticTap("light");
                        handleThemeChange(t.id);
                      }}
                      aria-label={`${t.name} theme`}
                      aria-pressed={active}
                      className={`h-4 w-4 rounded-full border border-black/15 transition-transform duration-150 ${
                        active
                          ? "scale-110 ring-2 ring-[var(--ink)] ring-offset-1 ring-offset-[var(--paper)]"
                          : "opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: t.accent }}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSearchTarget("base");
                  setSearchOpen(true);
                }}
                aria-label="Search dictionary colours"
                className="btn-tactile flex h-9 w-9 items-center justify-center rounded-[12px] bg-[var(--ink)] text-[#f8f5ef] shadow-[inset_0_1px_0_rgba(255,253,248,0.16),0_3px_8px_rgba(30,27,24,0.18)]"
              >
                <Search className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </header>

          <main className="pb-tab-bar mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-3.5">
            {/* Fanned 3-card physical fabric swatch deck */}
            <div className="relative px-2 py-1.5">
              <div
                aria-hidden="true"
                className="card-surface pointer-events-none absolute inset-x-4 bottom-1.5 top-2.5 origin-bottom-left -rotate-[2.8deg] overflow-hidden rounded-[20px] transition-transform duration-300"
              >
                <div
                  className="swatch-weave grid h-36 w-full opacity-90"
                  style={{
                    gridTemplateColumns: `repeat(${deckBackLeft.colors.length}, minmax(0, 1fr))`,
                  }}
                >
                  {deckBackLeft.colors.map((c) => (
                    <span
                      key={c.hex}
                      className="h-full w-full"
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              <div
                aria-hidden="true"
                className="card-surface pointer-events-none absolute inset-x-4 bottom-1.5 top-2.5 origin-bottom-right rotate-[2.4deg] overflow-hidden rounded-[20px] transition-transform duration-300"
              >
                <div
                  className="swatch-weave grid h-36 w-full opacity-95"
                  style={{
                    gridTemplateColumns: `repeat(${deckBackRight.colors.length}, minmax(0, 1fr))`,
                  }}
                >
                  {deckBackRight.colors.map((c) => (
                    <span
                      key={c.hex}
                      className="h-full w-full"
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              <button
                key={featuredPalette.id}
                type="button"
                onClick={() => {
                  void hapticTap("light");
                  setFeaturedIdx((i) => (i + 1) % FEATURED_PLATE_IDS.length);
                }}
                aria-label={`Cycle featured Sanzo palette, currently Combination No. ${featuredPalette.id}`}
                className="animate-deck-swap btn-tactile card-lifted relative block w-full overflow-hidden rounded-[20px] p-1.5 text-left"
              >
                <div
                  className="swatch-weave grid h-36 w-full overflow-hidden rounded-[14px]"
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
                <div className="stitch-rule mx-2 mt-2" />
                <div className="flex items-center justify-between gap-2 px-2.5 pb-1 pt-1.5">
                  <div className="flex min-w-0 items-baseline gap-2">
                    <span className="font-editorial tabular shrink-0 text-[24px] leading-none text-[var(--ink)]">
                      No. {featuredPalette.id}
                    </span>
                    <span className="truncate text-xs font-medium text-[var(--ink-secondary)]">
                      {featuredPalette.colors.map((c) => c.name).join(" · ")}
                    </span>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-full border border-[var(--rule-strong)] bg-[var(--paper)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] shadow-[inset_0_1px_0_rgba(255,253,248,0.8)]">
                    Next plate
                  </span>
                </div>
              </button>
            </div>

            <div className="stagger-1 mt-4 px-0.5">
              <div className="mb-1.5 flex items-center gap-2" aria-hidden="true">
                <span
                  className="h-[3px] w-9 rounded-full transition-colors duration-300"
                  style={{ backgroundColor: "var(--garment-tint)" }}
                />
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink)]/80" />
              </div>
              <h1 className="font-editorial text-[40px] leading-[0.98] text-[var(--ink)]">
                Match Your Outfit
              </h1>
              <p className="mt-1.5 max-w-[36ch] text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                Point your camera at a shirt, jeans, or jacket to pull dyed swatches and balanced combinations.
              </p>
            </div>

            {fileError && (
              <div className="mt-4 rounded-[14px] border border-[var(--err-ink)]/15 bg-[var(--err-bg)] px-4 py-2.5 text-xs font-medium text-[var(--err-ink)]">
                {fileError}
              </div>
            )}

            <div className="stagger-2 mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  void hapticTap("light");
                  setCaptureMode("single");
                  setStep("camera");
                }}
                className="btn-tactile card-ink relative flex h-[66px] w-full items-center justify-between overflow-hidden rounded-[18px] px-4 text-left"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-[var(--accent)]"
                />
                <div className="flex items-center gap-3.5 pl-1">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--accent)] text-[#fcfaf5] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                    <Camera className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-display text-[17px] font-semibold leading-tight text-[#f8f5ef]">
                      Scan my clothes
                    </span>
                    <span className="text-[11px] text-[#f8f5ef]/65">
                      Rear camera or swatch match
                    </span>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-[var(--accent)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]"
                />
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    void hapticTap("light");
                    setCaptureMode("combo");
                    setStep("camera");
                  }}
                  className="btn-tactile card-lifted flex min-h-[100px] flex-col justify-between rounded-[18px] p-3.5 text-left"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[var(--ink)] text-[#f8f5ef] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
                    <Layers className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </span>
                  <div className="pt-2">
                    <div className="stitch-rule mb-2 opacity-60" />
                    <span className="font-display block text-[14.5px] font-semibold leading-tight text-[var(--ink)]">
                      Match a full outfit
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void hapticTap("light");
                    openGallery("single");
                  }}
                  className="btn-tactile card-surface flex min-h-[100px] flex-col justify-between rounded-[18px] p-3.5 text-left"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-[11px] border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink)] shadow-[inset_0_1px_0_rgba(255,253,248,0.85)]">
                    <ImagePlus className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </span>
                  <div className="pt-2">
                    <div className="stitch-rule mb-2 opacity-60" />
                    <span className="font-display block text-[14.5px] font-semibold leading-tight text-[var(--ink)]">
                      Pick a photo
                    </span>
                  </div>
                </button>
              </div>
            </div>

            <div className="stagger-3 mt-3">
              {skinProfile ? (
                <div className="card-surface flex items-center justify-between gap-2 rounded-[16px] px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      void hapticTap("light");
                      setSkinSheetOpen(true);
                    }}
                    className="btn-tactile flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className="swatch-weave h-8 w-8 shrink-0 rounded-[10px] border border-black/15"
                      style={{
                        backgroundColor: getMonkSwatch(skinProfile.mst).hex,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[12.5px] font-semibold text-[var(--ink)]">
                        My skin: {formatSkinProfileLabel(skinProfile)}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        Shade {skinProfile.mst} · Tap to edit
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void hapticTap("light");
                      setBrowseFavoritesOnly(false);
                      setBrowseForMySkin(true);
                      setStep("browse");
                    }}
                    className="btn-tactile shrink-0 rounded-[10px] bg-[var(--ink)] px-3 py-2 text-[11px] font-semibold text-[#f8f5ef]"
                  >
                    Best looks
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void hapticTap("light");
                    setSkinSheetOpen(true);
                  }}
                  className="btn-tactile card-surface flex w-full items-center justify-between gap-3 rounded-[16px] px-3.5 py-3 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex shrink-0 -space-x-1.5"
                    >
                      <span className="h-6 w-6 rounded-full border-2 border-[var(--surface-raised)] bg-[#eadaba] shadow-sm" />
                      <span className="h-6 w-6 rounded-full border-2 border-[var(--surface-raised)] bg-[#a07e56] shadow-sm" />
                      <span className="h-6 w-6 rounded-full border-2 border-[var(--surface-raised)] bg-[#604134] shadow-sm" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-[var(--ink)]">
                        Match my skin tone
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        Colours that brighten your skin
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-[10px] border border-[var(--rule-strong)] bg-[var(--paper)] px-3 py-1.5 text-[11px] font-semibold text-[var(--ink)]">
                    Set up
                  </span>
                </button>
              )}
            </div>

            {recents.length > 0 && (
              <section aria-label="Recent colours" className="mt-6">
                <div className="stitch-rule mb-3 opacity-60" />
                <div className="mb-2.5 flex items-baseline justify-between px-0.5">
                  <h2 className="font-display text-[13px] font-semibold text-[var(--ink)]">
                    Recent swatches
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
                          void hapticTap("light");
                          setMode(entry.mode);
                          saveAppMode(entry.mode);
                          setBaseColor(color);
                          setBaseTag(entry.tag);
                          setPairColor(null);
                          setStep("size");
                        }}
                        className="btn-tactile card-surface flex shrink-0 items-center gap-2.5 rounded-[14px] py-1.5 pl-1.5 pr-3.5"
                      >
                        <span
                          className="swatch-weave h-7 w-7 rounded-[9px] border border-black/15"
                          style={{ backgroundColor: color.hex }}
                        />
                        <div className="text-left">
                          <div className="max-w-24 truncate text-xs font-semibold text-[var(--ink)]">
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

            <p className="mt-4 text-center text-[11px] leading-relaxed text-[var(--ink-muted)]">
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
          allowComboMode={!outfitReturnPieceId}
          initialMode={captureMode}
          onCapture={handleCameraCapture}
          onUploadClick={(modeSelected) => openGallery(modeSelected)}
          onClose={() => {
            if (outfitReturnPieceId) {
              setOutfitReturnPieceId(null);
              setStep("outfit");
            } else {
              setStep("home");
            }
          }}
        />
      )}

      {step === "select" && imageSrc && (
        <RegionSelector
          imageSrc={imageSrc}
          mode={outfitReturnPieceId ? "wardrobe" : mode}
          retakeLabel={inputOrigin === "camera" ? "Retake" : "Replace"}
          onRetake={() => {
            if (inputOrigin === "camera") {
              setStep("camera");
            } else {
              openGallery("single");
            }
          }}
          onConfirm={handleRegionConfirm}
        />
      )}

      {step === "combo" && imageSrc && (
        <ComboChooserView
          imageSrc={imageSrc}
          retakeLabel={inputOrigin === "camera" ? "Camera" : "Home"}
          onRetake={() => {
            if (inputOrigin === "camera") {
              setCaptureMode("combo");
              setStep("camera");
            } else {
              setStep("home");
            }
          }}
          onUploadReplace={() => openGallery("combo")}
          onSaveOutfit={handleSaveOutfit}
          onOpenInOutfitBuilder={(slots) => {
            setOutfitSlots(slots);
            setOutfitActivePieceId(slots[0]?.pieceId ?? null);
            setOutfitSubView("build");
            setStep("outfit");
          }}
        />
      )}

      {step === "match" && sampled && (
        <ColorMatchSheet
          sampled={sampled}
          matches={matches}
          mode={outfitReturnPieceId ? "wardrobe" : mode}
          hideTagPicker={Boolean(outfitReturnPieceId)}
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
          ownedHexes={ownedHexes}
          skinProfile={skinProfile}
          onOpenSkinTone={() => setSkinSheetOpen(true)}
          onToggleFavorite={handleToggleFavorite}
          slotAssignments={slotAssignments}
          onSaveSlotAssignment={handleSaveSlotAssignment}
          onChangeSize={setPaletteSize}
          onSwitchBaseColor={handleSwitchBaseColor}
          onBuildOutfit={handleBuildOutfitFromPalette}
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
          key={`${browseFavoritesOnly ? "fav" : "all"}-${browseForMySkin ? "skin" : "std"}`}
          mode={mode}
          initialFavoritesOnly={browseFavoritesOnly}
          initialForMySkin={browseForMySkin}
          favoriteIds={favoriteIds}
          ownedHexes={ownedHexes}
          skinProfile={skinProfile}
          onOpenSkinTone={() => setSkinSheetOpen(true)}
          onToggleFavorite={handleToggleFavorite}
          slotAssignments={slotAssignments}
          onSaveSlotAssignment={handleSaveSlotAssignment}
          onBuildOutfit={handleBuildOutfitFromPalette}
          onBack={() => setStep("home")}
          onSwitchTab={handleTabSwitch}
        />
      )}

      {step === "outfit" && (
        <OutfitView
          subView={outfitSubView}
          onSubViewChange={setOutfitSubView}
          slots={outfitSlots}
          onSlotsChange={setOutfitSlots}
          activePieceId={outfitActivePieceId}
          onActivePieceIdChange={setOutfitActivePieceId}
          savedOutfits={savedOutfits}
          wardrobeItems={wardrobeItems}
          savedCount={favoriteIds.length}
          ownedHexes={ownedHexes}
          onSaveOutfit={handleSaveOutfit}
          onRenameOutfit={handleRenameOutfit}
          onRemoveOutfit={handleRemoveOutfit}
          onStartCameraForPiece={(pieceId) => {
            setOutfitActivePieceId(pieceId);
            setOutfitReturnPieceId(pieceId);
            setStep("camera");
          }}
          skinProfile={skinProfile}
          onOpenSkinTone={() => setSkinSheetOpen(true)}
          onSwitchTab={handleTabSwitch}
        />
      )}

      {step === "wardrobe" && (
        <WardrobeView
          items={wardrobeItems}
          savedCount={favoriteIds.length}
          theme={theme}
          onThemeChange={handleThemeChange}
          skinProfile={skinProfile}
          onOpenSkinTone={() => setSkinSheetOpen(true)}
          onAddItem={handleAddWardrobeItem}
          onRemoveItem={handleRemoveWardrobeItem}
          onExploreColor={(color, tag) => {
            setMode("wardrobe");
            saveAppMode("wardrobe");
            setBaseColor(color);
            setBaseTag(tag);
            setPairColor(null);
            setStep("size");
          }}
          onRestoreBackup={handleRestoreBackup}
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

      {skinSheetOpen && (
        <SkinToneSheet
          open={skinSheetOpen}
          initialProfile={skinProfile}
          onClose={() => setSkinSheetOpen(false)}
          onSave={handleSaveSkinProfile}
          onClear={handleClearSkinProfile}
          onSaveAndBrowse={handleSaveAndBrowseSkin}
        />
      )}
    </>
  );
}
