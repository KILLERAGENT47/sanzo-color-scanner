"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Camera,
  Check,
  Copy,
  Download,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { BottomNav, type NavTab } from "@/components/BottomNav";
import { IntelligenceStudioPanel } from "@/components/IntelligenceStudioPanel";
import {
  loadMannequinBody,
  OutfitMannequin,
  saveMannequinBody,
  type MannequinBody,
  type MannequinItem,
} from "@/components/OutfitMannequin";
import {
  POPULAR_COLOR_WORDS,
  searchSanzoColorsSmart,
} from "@/lib/color-aliases";
import { generateColorTheoryOutfits } from "@/lib/color-theory-generator";
import { searchModernColors } from "@/lib/modern-colors";
import { findNearestColorWithPaletteSize } from "@/lib/color-matcher";
import { getReadableTextColor } from "@/lib/color-space";
import { suggestMissingPieceForPalette } from "@/lib/combo-chooser";
import { exportOutfitCardPng } from "@/lib/export-card";
import { hapticTap } from "@/lib/haptics";
import {
  buildRotatedAssignments,
  canAddPieceToSelection,
  findOutfitSuggestions,
  formatOutfitSummaryText,
  getCategoryById,
  MAX_OUTFIT_PIECES,
  OUTFIT_CATEGORIES,
  OUTFIT_GROUP_HINTS,
  OUTFIT_GROUPS,
  QUICK_TEMPLATES,
  sortPiecesByWearingOrder,
  validateOutfitSelection,
} from "@/lib/outfits";
import { getColorByHex } from "@/lib/palette-index";
import { getMonkSwatch } from "@/lib/skin-tone";
import type {
  OutfitPieceSlot,
  PaletteSize,
  SanzoColor,
  SavedOutfit,
  SkinToneProfile,
  WardrobeItem,
} from "@/lib/types";

export type OutfitSubView = "home" | "pick" | "build";

interface OutfitViewProps {
  subView: OutfitSubView;
  onSubViewChange: (view: OutfitSubView) => void;
  slots: OutfitPieceSlot[];
  onSlotsChange: (next: OutfitPieceSlot[]) => void;
  activePieceId: string | null;
  onActivePieceIdChange: (pieceId: string | null) => void;
  savedOutfits: readonly SavedOutfit[];
  wardrobeItems: readonly WardrobeItem[];
  savedCount: number;
  ownedHexes: ReadonlySet<string>;
  onSaveOutfit: (outfit: Omit<SavedOutfit, "id" | "createdAt">) => void;
  onRenameOutfit: (id: string, name: string) => void;
  onRemoveOutfit: (id: string) => void;
  onStartCameraForPiece: (pieceId: string) => void;
  skinProfile?: SkinToneProfile | null;
  onOpenSkinTone?: () => void;
  onSwitchTab: (tab: NavTab) => void;
}

const SIZE_FILTER_OPTIONS: Array<PaletteSize | "auto"> = ["auto", 2, 3, 4];

export function OutfitView({
  subView,
  onSubViewChange,
  slots,
  onSlotsChange,
  activePieceId,
  onActivePieceIdChange,
  savedOutfits,
  wardrobeItems,
  savedCount,
  ownedHexes,
  onSaveOutfit,
  onRenameOutfit,
  onRemoveOutfit,
  onStartCameraForPiece,
  skinProfile,
  onOpenSkinTone,
  onSwitchTab,
}: OutfitViewProps) {
  const [selectedPieceIds, setSelectedPieceIds] = useState<string[]>(() =>
    slots.length > 0 ? slots.map((s) => s.pieceId) : ["tshirt", "overcoat", "trousers"]
  );
  const [colorQuery, setColorQuery] = useState("");
  const [sizeFilter, setSizeFilter] = useState<PaletteSize | "auto">("auto");
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [mannequinBody, setMannequinBody] = useState<MannequinBody>(() =>
    loadMannequinBody()
  );
  const [justSavedId, setJustSavedId] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [ruleNotice, setRuleNotice] = useState<string | null>(null);
  const [editingOutfitId, setEditingOutfitId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [comboSource, setComboSource] = useState<"all" | "sanzo" | "theory">("all");

  const colorResults = useMemo(() => {
    const sanzo = searchSanzoColorsSmart(colorQuery);
    const q = colorQuery.trim().toLowerCase();
    const isNeutralSearch =
      q === "white" ||
      q === "black" ||
      q === "grey" ||
      q === "gray" ||
      q === "charcoal" ||
      q === "cream" ||
      q === "ecru" ||
      q === "ivory";

    if (!isNeutralSearch) return sanzo.slice(0, 18);

    const existingHexes = new Set(sanzo.map((c) => c.hex.toLowerCase()));
    const modernHits = searchModernColors(q)
      .filter((m) => m.isUniversalNeutral && !existingHexes.has(m.hex.toLowerCase()))
      .slice(0, 4)
      .map((m) => ({
        name: m.name,
        hex: m.hex.toLowerCase(),
        rgb: m.rgb,
        cmyk: [0, 0, 0, 0] as const,
        lab: m.labD50,
        labD50: m.labD50,
        swatch: 0,
        combinations: [] as readonly number[],
      }));

    return [...modernHits, ...sanzo].slice(0, 18);
  }, [colorQuery]);

  const suggestions = useMemo(
    () =>
      findOutfitSuggestions(slots, {
        sizeFilter,
        ownedHexes,
        limit: 24,
      }),
    [slots, sizeFilter, ownedHexes]
  );

  const theorySuggestions = useMemo(
    () =>
      generateColorTheoryOutfits(slots, {
        ownedHexes,
        limit: 6,
      }),
    [slots, ownedHexes]
  );

  const lockedSlots = useMemo(
    () => slots.filter((s) => Boolean(s.colorHex)),
    [slots]
  );

  const fallbackMatch = useMemo(() => {
    if (suggestions.length > 0 || lockedSlots.length === 0) return null;
    const primary = lockedSlots[0];
    if (!primary.colorHex) return null;
    const targetSize: PaletteSize =
      sizeFilter !== "auto"
        ? sizeFilter
        : slots.length <= 2
          ? 2
          : slots.length === 3
            ? 3
            : 4;
    const companion = lockedSlots[1]?.colorHex ?? null;
    const found = findNearestColorWithPaletteSize(
      primary.colorHex,
      targetSize,
      companion
    );
    return found ? { pieceId: primary.pieceId, label: primary.label, match: found } : null;
  }, [suggestions.length, lockedSlots, sizeFilter, slots.length]);

  const startFromTemplate = (pieceIds: readonly string[]) => {
    void hapticTap("light");
    const ordered = sortPiecesByWearingOrder(pieceIds);
    setSelectedPieceIds(ordered.map((s) => s.pieceId));
    onSlotsChange(ordered);
    onActivePieceIdChange(ordered[0]?.pieceId ?? null);
    setColorQuery("");
    setSizeFilter("auto");
    setRotations({});
    onSubViewChange("build");
  };

  const startPickCustom = (preselectId?: string) => {
    void hapticTap("light");
    setRuleNotice(null);
    const cat = preselectId ? getCategoryById(preselectId) : undefined;
    setSelectedPieceIds(
      preselectId
        ? cat?.layer === 3
          ? ["tshirt", preselectId]
          : [preselectId, "trousers"]
        : ["tshirt", "overcoat", "trousers"]
    );
    onSubViewChange("pick");
  };

  const togglePieceSelection = (id: string) => {
    if (selectedPieceIds.includes(id)) {
      setRuleNotice(null);
      setSelectedPieceIds((prev) => prev.filter((item) => item !== id));
      return;
    }

    const check = canAddPieceToSelection(selectedPieceIds, id);
    if (!check.allowed) {
      void hapticTap("medium");
      setRuleNotice(check.reason ?? "Those pieces can't be worn together.");
      return;
    }

    if (check.replacesId) {
      const oldLabel = getCategoryById(check.replacesId)?.label;
      const newLabel = getCategoryById(id)?.label;
      void hapticTap("light");
      setSelectedPieceIds((prev) =>
        prev.map((item) => (item === check.replacesId ? id : item))
      );
      setRuleNotice(
        oldLabel && newLabel ? `Switched ${oldLabel} to ${newLabel}.` : null
      );
      return;
    }

    setRuleNotice(null);
    setSelectedPieceIds((prev) => [...prev, id]);
  };

  const confirmPieces = () => {
    const validation = validateOutfitSelection(selectedPieceIds);
    if (!validation.valid) {
      setRuleNotice(validation.reason ?? "Choose compatible pieces.");
      return;
    }
    void hapticTap("light");
    setRuleNotice(null);
    const ordered = sortPiecesByWearingOrder(selectedPieceIds);
    onSlotsChange(ordered);
    onActivePieceIdChange(ordered[0]?.pieceId ?? null);
    setColorQuery("");
    setSizeFilter("auto");
    setRotations({});
    onSubViewChange("build");
  };

  const assignColorToActivePiece = (color: SanzoColor) => {
    if (!activePieceId) return;
    void hapticTap("light");
    onSlotsChange(
      slots.map((s) =>
        s.pieceId === activePieceId ? { ...s, colorHex: color.hex } : s
      )
    );
    setColorQuery("");
    setRotations({});
  };

  const clearPieceColor = (pieceId: string) => {
    onSlotsChange(
      slots.map((s) => (s.pieceId === pieceId ? { ...s, colorHex: null } : s))
    );
    setRotations({});
  };

  const handleSaveCombo = (
    paletteId: number,
    resolved: Record<string, SanzoColor>
  ) => {
    void hapticTap("medium");
    onSaveOutfit({
      paletteId,
      slots: slots.map((slot) => ({
        pieceId: slot.pieceId,
        label: slot.label,
        layer: slot.layer,
        colorHex: resolved[slot.pieceId]?.hex ?? slot.colorHex ?? "#000000",
      })),
    });
    setJustSavedId(paletteId);
    window.setTimeout(() => {
      setJustSavedId((prev) => (prev === paletteId ? null : prev));
    }, 1800);
  };

  const handleReopenSavedOutfit = (outfit: SavedOutfit) => {
    void hapticTap("light");
    const restored: OutfitPieceSlot[] = outfit.slots.map((s) => ({
      pieceId: s.pieceId,
      label: s.label,
      layer: s.layer,
      colorHex: s.colorHex,
    }));
    setSelectedPieceIds(restored.map((s) => s.pieceId));
    onSlotsChange(restored);
    onActivePieceIdChange(restored[0]?.pieceId ?? null);
    setColorQuery("");
    setSizeFilter("auto");
    setRotations({});
    setRuleNotice(null);
    onSubViewChange("build");
  };

  const handleAddSuggestedPiece = (pieceId: string, color: SanzoColor) => {
    const check = canAddPieceToSelection(
      slots.map((s) => s.pieceId),
      pieceId
    );
    if (!check.allowed) {
      void hapticTap("medium");
      setRuleNotice(check.reason ?? "Cannot add that piece right now.");
      return;
    }
    void hapticTap("light");
    const existingColorMap = new Map(slots.map((s) => [s.pieceId, s.colorHex]));
    const nextIds = check.replacesId
      ? slots.map((s) => (s.pieceId === check.replacesId ? pieceId : s.pieceId))
      : [...slots.map((s) => s.pieceId), pieceId];
    const ordered = sortPiecesByWearingOrder(nextIds).map((slot) => ({
      ...slot,
      colorHex:
        slot.pieceId === pieceId
          ? color.hex
          : (existingColorMap.get(slot.pieceId) ?? null),
    }));
    setSelectedPieceIds(ordered.map((s) => s.pieceId));
    onSlotsChange(ordered);
    onActivePieceIdChange(pieceId);
    setRotations({});
  };

  const handleCopySummary = async (key: string, text: string) => {
    void hapticTap("light");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored on restricted webviews
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1600);
  };

  // --- Sub-view 1: Outfit Tab Home ---
  if (subView === "home") {
    return (
      <div className="animate-view-in flex min-h-dvh flex-col bg-transparent">
        <header className="safe-top px-5 pb-3 pt-4">
          <div className="mx-auto max-w-md">
            <h1 className="font-editorial text-[42px] leading-[0.98] text-[var(--ink)]">
              Outfit
            </h1>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
              Build combinations from 348 Sanzo palettes
            </p>
          </div>
        </header>

        <main className="pb-tab-bar mx-auto w-full max-w-md flex-1 space-y-6 px-5 pt-2">
          <button
            type="button"
            onClick={() => startPickCustom()}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[var(--ink)] px-5 text-[15px] font-medium text-[#f6f4ef] transition-transform duration-150 hover:opacity-92 active:scale-[0.98]"
          >
            <Plus className="h-4.5 w-4.5" strokeWidth={2} />
            Create an outfit
          </button>

          <section aria-label="Quick templates">
            <h2 className="mb-2.5 text-sm font-semibold text-[var(--ink)]">
              Quick templates
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => startFromTemplate(tpl.pieceIds)}
                  className="card-surface flex flex-col items-start rounded-[16px] p-3.5 text-left transition-transform duration-150 active:scale-[0.98]"
                >
                  <span className="tabular rounded-full bg-[var(--paper)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                    {tpl.pieceIds.length} pieces
                  </span>
                  <span className="mt-2.5 text-[13px] font-medium leading-snug text-[var(--ink)]">
                    {tpl.title}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section aria-label="Common pieces">
            <h2 className="mb-2.5 text-sm font-semibold text-[var(--ink)]">
              Common pieces
            </h2>
            <div className="flex flex-wrap gap-2">
              {OUTFIT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => startPickCustom(cat.id)}
                  className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] shadow-[var(--shadow-card)] transition-colors hover:bg-[var(--paper-deep)]"
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </section>

          <IntelligenceStudioPanel />

          <section aria-label="Saved outfits">
            <h2 className="mb-2.5 text-sm font-semibold text-[var(--ink)]">
              Saved outfits
            </h2>
            {savedOutfits.length === 0 ? (
              <div className="card-surface rounded-[16px] p-5 text-center">
                <p className="text-sm font-medium text-[var(--ink)]">
                  No saved outfits yet
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Create one above to keep your top-to-bottom combinations here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {savedOutfits.map((outfit) => {
                  const isEditing = editingOutfitId === outfit.id;
                  const exportItems = outfit.slots.map((s) => ({
                    label: s.label,
                    colorName: getColorByHex(s.colorHex)?.name ?? s.colorHex.toUpperCase(),
                    colorHex: s.colorHex,
                  }));
                  const copyId = `saved-${outfit.id}`;
                  return (
                    <article
                      key={outfit.id}
                      className="card-surface overflow-hidden rounded-[16px]"
                    >
                      <button
                        type="button"
                        onClick={() => handleReopenSavedOutfit(outfit)}
                        aria-label={`Open saved outfit ${outfit.name ?? `No. ${outfit.paletteId}`} in builder`}
                        className="grid h-20 w-full cursor-pointer transition-opacity hover:opacity-92"
                        style={{
                          gridTemplateColumns: `repeat(${outfit.slots.length}, minmax(0, 1fr))`,
                        }}
                      >
                        {outfit.slots.map((slot) => (
                          <span
                            key={slot.pieceId}
                            style={{ backgroundColor: slot.colorHex }}
                            title={`${slot.label} (${slot.colorHex.toUpperCase()})`}
                          />
                        ))}
                      </button>

                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            onRenameOutfit(outfit.id, editingName);
                            setEditingOutfitId(null);
                          }}
                          className="flex items-center gap-2 px-3 py-2"
                        >
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            maxLength={48}
                            autoFocus
                            placeholder="e.g. Office Monday, Casual Fri"
                            className="h-9 flex-1 rounded-full bg-[var(--paper)] px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
                          />
                          <button
                            type="submit"
                            aria-label="Save outfit name"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-[#f6f4ef]"
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingOutfitId(null)}
                            aria-label="Cancel rename"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-muted)]"
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                          <button
                            type="button"
                            onClick={() => handleReopenSavedOutfit(outfit)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-baseline gap-1.5">
                              <span className="truncate text-xs font-semibold text-[var(--ink)]">
                                {outfit.name || `No. ${outfit.paletteId}`}
                              </span>
                              {outfit.name && (
                                <span className="tabular shrink-0 text-[10px] text-[var(--ink-muted)]">
                                  No. {outfit.paletteId}
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[11px] text-[var(--ink-muted)]">
                              {outfit.slots.map((s) => s.label).join(" · ")}
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingOutfitId(outfit.id);
                                setEditingName(outfit.name ?? "");
                              }}
                              aria-label={`Rename saved outfit No. ${outfit.paletteId}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopySummary(
                                  copyId,
                                  formatOutfitSummaryText(
                                    outfit.paletteId,
                                    exportItems,
                                    outfit.name
                                  )
                                )
                              }
                              aria-label={`Copy summary for outfit No. ${outfit.paletteId}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                            >
                              {copiedKey === copyId ? (
                                <Check className="h-3.5 w-3.5 text-[#2c5e41]" strokeWidth={2.1} />
                              ) : (
                                <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void hapticTap("light");
                                void exportOutfitCardPng({
                                  paletteId: outfit.paletteId,
                                  name: outfit.name,
                                  items: exportItems,
                                });
                              }}
                              aria-label={`Export PNG for outfit No. ${outfit.paletteId}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                            >
                              <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void hapticTap("light");
                                onRemoveOutfit(outfit.id);
                              }}
                              aria-label={`Remove saved outfit No. ${outfit.paletteId}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--err-ink)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </main>

        <BottomNav active="outfit" savedCount={savedCount} onSelect={onSwitchTab} />
      </div>
    );
  }

  // --- Sub-view 2: Choose pieces ---
  if (subView === "pick") {
    const orderedPreview = sortPiecesByWearingOrder(selectedPieceIds);
    return (
      <div className="animate-view-in flex min-h-dvh flex-col bg-transparent">
        <header className="atelier-bar safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[var(--rule-strong)] px-4 pb-3 shadow-[0_2px_10px_rgba(30,27,24,0.04)]">
          <button
            type="button"
            onClick={() => onSubViewChange("home")}
            className="flex h-9 items-center gap-1 rounded-full bg-[var(--surface)] px-3 text-sm font-medium text-[var(--ink)] shadow-[var(--shadow-card)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
            Back
          </button>
          <span className="font-display text-2xl leading-none text-[var(--ink)]">
            Pick pieces
          </span>
          <span className="tabular w-16 text-right text-xs text-[var(--ink-muted)]">
            {selectedPieceIds.length}/{MAX_OUTFIT_PIECES}
          </span>
        </header>

        <main className="mx-auto w-full max-w-md flex-1 space-y-5 px-5 pb-40 pt-4">
          <p className="text-sm text-[var(--ink-secondary)]">
            Choose 2 to {MAX_OUTFIT_PIECES} wearable pieces. Impossible layers are blocked automatically.
          </p>

          {OUTFIT_GROUPS.map((group) => {
            const items = OUTFIT_CATEGORIES.filter((c) => c.group === group);
            return (
              <section key={group}>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h2 className="text-xs font-semibold text-[var(--ink-secondary)]">
                    {group}
                  </h2>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    {OUTFIT_GROUP_HINTS[group]}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {items.map((cat) => {
                    const active = selectedPieceIds.includes(cat.id);
                    const compat = active
                      ? { allowed: true }
                      : canAddPieceToSelection(selectedPieceIds, cat.id);
                    const blocked = !active && !compat.allowed;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => togglePieceSelection(cat.id)}
                        aria-pressed={active}
                        aria-disabled={blocked}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-[var(--ink)] text-[#f6f4ef]"
                            : blocked
                              ? "border border-dashed border-[var(--rule)] bg-transparent text-[var(--ink-muted)] opacity-55"
                              : "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)] hover:bg-[var(--paper-deep)]"
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5" strokeWidth={2.2} />}
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </main>

        <footer className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-[var(--rule)] bg-[var(--surface)] px-5 pt-3">
          <div className="mx-auto max-w-md space-y-2">
            {ruleNotice && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-[10px] bg-[var(--paper)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)]"
              >
                {ruleNotice}
              </p>
            )}
            {orderedPreview.length > 0 && (
              <div className="truncate text-xs text-[var(--ink-secondary)]">
                Order:{" "}
                <span className="font-medium text-[var(--ink)]">
                  {orderedPreview.map((p) => p.label).join(" → ")}
                </span>
              </div>
            )}
            <button
              type="button"
              disabled={!validateOutfitSelection(selectedPieceIds).valid}
              onClick={confirmPieces}
              className="h-12 w-full rounded-[12px] bg-[var(--ink)] text-sm font-medium text-[#f6f4ef] transition-opacity hover:opacity-92 disabled:opacity-40"
            >
              Continue ({selectedPieceIds.length} pieces)
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // --- Sub-view 3: Top-to-Bottom Builder & Suggested Sanzo Combos ---
  const activeSlot = slots.find((s) => s.pieceId === activePieceId) ?? null;

  return (
    <div className="animate-view-in flex min-h-dvh flex-col bg-transparent">
      <header className="atelier-bar safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[var(--rule-strong)] px-4 pb-3 shadow-[0_2px_10px_rgba(30,27,24,0.04)]">
        <button
          type="button"
          onClick={() => onSubViewChange("home")}
          className="flex h-9 items-center gap-1 rounded-full bg-[var(--surface)] px-3 text-sm font-medium text-[var(--ink)] shadow-[var(--shadow-card)]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
          Outfit
        </button>
        <span className="font-display text-2xl leading-none text-[var(--ink)]">
          Create outfit
        </span>
        <button
          type="button"
          onClick={() => {
            setRuleNotice(null);
            setSelectedPieceIds(slots.map((s) => s.pieceId));
            onSubViewChange("pick");
          }}
          className="text-xs font-medium text-[var(--ink-secondary)] underline underline-offset-4"
        >
          Edit
        </button>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 space-y-5 px-4 pb-16 pt-4">
        {/* Top-to-bottom wearing stack */}
        <section aria-label="Wearing sequence">
          <div className="mb-2 flex items-baseline justify-between px-0.5">
            <h2 className="text-xs font-semibold text-[var(--ink-secondary)]">
              Top-to-bottom order
            </h2>
            <span className="text-[11px] text-[var(--ink-muted)]">
              Tap a piece to set colour
            </span>
          </div>

          <div className="space-y-2">
            {slots.map((slot, idx) => {
              const color = slot.colorHex ? getColorByHex(slot.colorHex) : null;
              const isSelected = activePieceId === slot.pieceId;
              return (
                <div
                  key={slot.pieceId}
                  className={`card-surface flex items-center justify-between gap-3 rounded-[14px] px-3.5 py-3 transition-colors ${
                    isSelected ? "ring-2 ring-[var(--ink)]" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onActivePieceIdChange(isSelected ? null : slot.pieceId);
                      setColorQuery("");
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-black/10 text-xs font-semibold"
                      style={{
                        backgroundColor: color ? color.hex : "var(--paper)",
                        color: color
                          ? getReadableTextColor(color.hex)
                          : "var(--ink-muted)",
                      }}
                    >
                      {color ? (
                        <Lock className="h-3.5 w-3.5" strokeWidth={2} />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--ink)]">
                        {idx + 1}. {slot.label}
                      </div>
                      <div className="truncate text-xs text-[var(--ink-muted)]">
                        {color
                          ? `${color.name} · ${color.hex.toUpperCase()}`
                          : "Pick colour or wait for match"}
                      </div>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {color && (
                      <button
                        type="button"
                        onClick={() => clearPieceColor(slot.pieceId)}
                        aria-label={`Clear colour for ${slot.label}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onStartCameraForPiece(slot.pieceId)}
                      aria-label={`Scan colour for ${slot.label} with camera`}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-deep)]"
                    >
                      <Camera className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Inline Colour Selector for the active piece */}
        {activeSlot && (
          <section
            aria-label={`Pick colour for ${activeSlot.label}`}
            className="card-surface space-y-3 rounded-[18px] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                Colour for {activeSlot.label}
              </h3>
              <button
                type="button"
                onClick={() => onStartCameraForPiece(activeSlot.pieceId)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--ink)] px-3 text-xs font-medium text-[#f6f4ef]"
              >
                <Camera className="h-3.5 w-3.5" strokeWidth={1.8} />
                Camera scan
              </button>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                strokeWidth={1.6}
              />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                value={colorQuery}
                onChange={(e) => setColorQuery(e.target.value)}
                placeholder="Type red, navy, olive, cream, or #HEX"
                className="h-10 w-full rounded-full bg-[var(--paper)] pl-9 pr-9 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
              />
              {colorQuery && (
                <button
                  type="button"
                  onClick={() => setColorQuery("")}
                  aria-label="Clear colour search"
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--paper-deep)] hover:text-[var(--ink)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.9} />
                </button>
              )}
            </div>

            {!colorQuery && (
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {POPULAR_COLOR_WORDS.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => setColorQuery(word.toLowerCase())}
                    className="shrink-0 rounded-full bg-[var(--paper)] px-3 py-1 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--paper-deep)] hover:text-[var(--ink)]"
                  >
                    {word}
                  </button>
                ))}
              </div>
            )}

            {wardrobeItems.length > 0 && (
              <div className="space-y-1.5 border-t border-[var(--rule)] pt-2.5">
                <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                  From your Closet
                </div>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                  {wardrobeItems.map((item) => {
                    const color = getColorByHex(item.colorHex);
                    if (!color) return null;
                    const selected = activeSlot.colorHex === color.hex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => assignColorToActivePiece(color)}
                        className={`flex shrink-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-[11px] font-medium transition-colors ${
                          selected
                            ? "bg-[var(--ink)] text-[#f6f4ef]"
                            : "bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-deep)]"
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-black/15"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="max-w-24 truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {colorResults.length === 0 ? (
              <p className="py-3 text-center text-xs text-[var(--ink-muted)]">
                No Sanzo colours match &ldquo;{colorQuery}&rdquo;. Try a simple
                word like red, blue, olive, or beige.
              </p>
            ) : (
              <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                {colorResults.map((c) => {
                  const selected = activeSlot.colorHex === c.hex;
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => assignColorToActivePiece(c)}
                      className={`w-24 shrink-0 overflow-hidden rounded-[12px] bg-[var(--paper)] text-left transition-transform active:scale-[0.97] ${
                        selected ? "ring-2 ring-[var(--ink)]" : ""
                      }`}
                    >
                      <span
                        className="block h-14 w-full"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="block truncate px-2 pt-1.5 text-[11px] font-medium text-[var(--ink)]">
                        {c.name}
                      </span>
                      <span className="tabular block px-2 pb-1.5 text-[10px] text-[var(--ink-muted)]">
                        {c.hex.toUpperCase()}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {ruleNotice && (
          <p
            role="status"
            aria-live="polite"
            className="rounded-[12px] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] shadow-[var(--shadow-card)]"
          >
            {ruleNotice}
          </p>
        )}

        {/* Suggested Authentic Sanzo Wada Combinations */}
        <section aria-label="Suggested Sanzo combinations" className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <h2 className="font-display text-2xl leading-none text-[var(--ink)]">
              Suggested combos
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <div
                role="group"
                aria-label="Mannequin figure"
                className="inline-flex rounded-full bg-[var(--paper-deep)] p-0.5"
              >
                {(["male", "female"] as const).map((option) => {
                  const active = mannequinBody === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        void hapticTap("light");
                        setMannequinBody(option);
                        saveMannequinBody(option);
                      }}
                      aria-pressed={active}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? "bg-[var(--ink)] text-white"
                          : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      {option === "male" ? "Men" : "Women"}
                    </button>
                  );
                })}
              </div>
              <div className="inline-flex rounded-full bg-[var(--paper-deep)] p-0.5">
                {SIZE_FILTER_OPTIONS.map((opt) => {
                  const active = sizeFilter === opt;
                  return (
                    <button
                      key={String(opt)}
                      type="button"
                      onClick={() => setSizeFilter(opt)}
                      aria-pressed={active}
                      className={`tabular rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? "bg-[var(--ink)] text-[#f6f4ef]"
                          : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      {opt === "auto" ? "Best" : `${opt} col`}
                    </button>
                  );
                })}
              </div>
              <div
                role="group"
                aria-label="Outfit source"
                className="inline-flex rounded-full bg-[var(--paper-deep)] p-0.5"
              >
                {([
                  ["all", "All"],
                  ["sanzo", "Sanzo"],
                  ["theory", "Theory"],
                ] as const).map(([id, label]) => {
                  const active = comboSource === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        void hapticTap("light");
                        setComboSource(id);
                      }}
                      aria-pressed={active}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? "bg-[var(--accent)] text-white"
                          : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {comboSource !== "theory" && (suggestions.length === 0 ? (
            <div className="card-surface rounded-[18px] p-6 text-center">
              <p className="text-sm font-medium text-[var(--ink)]">
                No exact Sanzo combination contains all locked colours together.
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Switch distinct colour filter above, unlock one piece, or try a
                nearby Sanzo pigment.
              </p>
              {fallbackMatch && (
                <button
                  type="button"
                  onClick={() => {
                    onSlotsChange(
                      slots.map((s) =>
                        s.pieceId === fallbackMatch.pieceId
                          ? { ...s, colorHex: fallbackMatch.match.color.hex }
                          : s
                      )
                    );
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-medium text-[#f6f4ef]"
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/30"
                    style={{ backgroundColor: fallbackMatch.match.color.hex }}
                  />
                  Try {fallbackMatch.match.color.name} for {fallbackMatch.label}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              {suggestions.map((suggestion) => {
                const rot = rotations[suggestion.palette.id] ?? 0;
                const resolved =
                  rot === 0
                    ? suggestion.assignments
                    : buildRotatedAssignments(suggestion.palette, slots, rot);
                const savedNow = justSavedId === suggestion.palette.id;
                const canRotate = slots.filter((s) => !s.colorHex).length >= 2;
                const silhouetteItems: MannequinItem[] = slots
                  .map<MannequinItem | null>((slot) => {
                    const c = resolved[slot.pieceId];
                    if (!c) return null;
                    return {
                      key: slot.pieceId,
                      pieceId: slot.pieceId,
                      label: slot.label,
                      color: c,
                      isLocked: Boolean(slot.colorHex),
                    };
                  })
                  .filter((item): item is MannequinItem => item !== null);
                const { suggestedMissingPiece } = suggestMissingPieceForPalette(
                  slots.map((s) => s.pieceId),
                  silhouetteItems.map((i) => i.color.hex),
                  suggestion.palette
                );
                const suggestedItem: MannequinItem | null =
                  suggestedMissingPiece
                    ? {
                        key: `missing-${suggestion.palette.id}`,
                        pieceId: suggestedMissingPiece.pieceId,
                        label: suggestedMissingPiece.label,
                        color: suggestedMissingPiece.color,
                        isSuggested: true,
                      }
                    : null;

                const copyId = `suggest-${suggestion.palette.id}`;
                const exportItems = silhouetteItems.map((i) => ({
                  label: i.label,
                  colorName: i.color.name,
                  colorHex: i.color.hex,
                }));

                return (
                  <article
                    key={suggestion.palette.id}
                    className="card-surface overflow-hidden rounded-[18px] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="font-display tabular text-[22px] leading-none text-[var(--ink)]">
                          No. {suggestion.palette.id}
                        </span>
                        <span className="tabular text-xs text-[var(--ink-muted)]">
                          {suggestion.palette.size} colours
                          {suggestion.ownedCount > 0
                            ? ` · ${suggestion.ownedCount} owned`
                            : ""}
                        </span>
                        {suggestion.neutralBridge && (
                          <span className="rounded-full bg-[var(--paper-deep)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                            Neutral + Wada
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopySummary(
                              copyId,
                              formatOutfitSummaryText(
                                suggestion.palette.id,
                                exportItems
                              )
                            )
                          }
                          aria-label={`Copy outfit No. ${suggestion.palette.id} text`}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-secondary)] hover:bg-[var(--paper-deep)] hover:text-[var(--ink)]"
                        >
                          {copiedKey === copyId ? (
                            <Check className="h-3.5 w-3.5 text-[#2c5e41]" strokeWidth={2.1} />
                          ) : (
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void hapticTap("light");
                            void exportOutfitCardPng({
                              paletteId: suggestion.palette.id,
                              items: exportItems,
                              suggested: suggestedMissingPiece
                                ? {
                                    label: suggestedMissingPiece.label,
                                    colorName: suggestedMissingPiece.color.name,
                                    colorHex: suggestedMissingPiece.color.hex,
                                  }
                                : null,
                            });
                          }}
                          aria-label={`Export outfit No. ${suggestion.palette.id} as PNG`}
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-secondary)] hover:bg-[var(--paper-deep)] hover:text-[var(--ink)]"
                        >
                          <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
                        </button>
                      </div>
                    </div>

                    {/* Dressed mannequin outfit preview (Men / Women) */}
                    <div className="mb-3">
                      <OutfitMannequin
                        items={silhouetteItems}
                        suggestedItem={suggestedItem}
                        body={mannequinBody}
                        skinHex={
                          skinProfile
                            ? getMonkSwatch(skinProfile.mst).hex
                            : undefined
                        }
                        skinLabel={
                          skinProfile
                            ? `Shade ${skinProfile.mst}`
                            : undefined
                        }
                        onOpenSkinTone={onOpenSkinTone}
                        onSuggestedClick={
                          suggestedMissingPiece
                            ? () =>
                                handleAddSuggestedPiece(
                                  suggestedMissingPiece.pieceId,
                                  suggestedMissingPiece.color
                                )
                            : undefined
                        }
                      />
                    </div>

                    {/* Stacked top-to-bottom wearing preview */}
                    <div className="space-y-1.5">
                      {slots.map((slot) => {
                        const c = resolved[slot.pieceId];
                        if (!c) return null;
                        const ink = getReadableTextColor(c.hex);
                        const isLocked = Boolean(slot.colorHex);
                        return (
                          <div
                            key={slot.pieceId}
                            className="flex items-center justify-between rounded-[12px] px-3.5 py-2.5"
                            style={{ backgroundColor: c.hex, color: ink }}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs font-semibold">
                                <span>{slot.label}</span>
                                {isLocked && (
                                  <Lock className="h-3 w-3 opacity-80" strokeWidth={2} />
                                )}
                              </div>
                              <div className="truncate text-[11px] opacity-85">
                                {c.name}
                              </div>
                            </div>
                            <span className="tabular shrink-0 text-[11px] font-medium opacity-85">
                              {c.hex.toUpperCase()}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {suggestedMissingPiece && (
                      <p className="mt-2.5 rounded-[10px] bg-[var(--paper)] px-3 py-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
                        Complete No. {suggestion.palette.id} by adding{" "}
                        <span className="font-semibold text-[var(--ink)]">
                          {suggestedMissingPiece.color.name}{" "}
                          {suggestedMissingPiece.label}
                        </span>{" "}
                        <span className="tabular text-[var(--ink-muted)]">
                          ({suggestedMissingPiece.color.hex.toUpperCase()})
                        </span>
                      </p>
                    )}

                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={!canRotate}
                        onClick={() => {
                          void hapticTap("light");
                          setRotations((prev) => ({
                            ...prev,
                            [suggestion.palette.id]:
                              (prev[suggestion.palette.id] ?? 0) + 1,
                          }));
                        }}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--paper)] text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-deep)] disabled:opacity-40"
                      >
                        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.7} />
                        Swap colours
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveCombo(suggestion.palette.id, resolved)
                        }
                        className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-xs font-medium transition-colors ${
                          savedNow
                            ? "bg-[#2c5e41] text-white"
                            : "bg-[var(--ink)] text-[#f6f4ef] hover:opacity-90"
                        }`}
                      >
                        {savedNow ? (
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
          ))}

          {comboSource !== "sanzo" && theorySuggestions.length > 0 && (
            <div className="space-y-3.5 pt-2">
              <div className="flex items-baseline justify-between px-0.5">
                <h3 className="font-display text-lg font-bold text-[var(--ink)]">
                  Color-theory combos
                </h3>
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Modern OKLCH · Non-Sanzo
                </span>
              </div>
              {theorySuggestions.map((theory) => {
                const mannequinItems: MannequinItem[] = slots
                  .map<MannequinItem | null>((slot) => {
                    const c = theory.assignments[slot.pieceId];
                    if (!c) return null;
                    return {
                      key: `${theory.id}-${slot.pieceId}`,
                      pieceId: slot.pieceId,
                      label: slot.label,
                      color: c,
                      isLocked: Boolean(slot.colorHex),
                    };
                  })
                  .filter((item): item is MannequinItem => item !== null);
                return (
                  <article
                    key={theory.id}
                    className="card-surface overflow-hidden rounded-[18px] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-[17px] font-bold leading-none text-[var(--ink)]">
                            {theory.title}
                          </span>
                          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                            {theory.harmonyType}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-[var(--ink-muted)]">
                          {theory.explanation}
                        </p>
                      </div>
                      <span
                        className={`tabular shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${
                          theory.grading.warning
                            ? "bg-[var(--warn-bg)] text-[var(--warn-ink)]"
                            : "bg-[var(--ink)] text-white"
                        }`}
                      >
                        Score {theory.grading.score}
                      </span>
                    </div>

                    <div className="mb-3">
                      <OutfitMannequin
                        items={mannequinItems}
                        body={mannequinBody}
                        skinHex={
                          skinProfile
                            ? getMonkSwatch(skinProfile.mst).hex
                            : undefined
                        }
                        skinLabel={
                          skinProfile
                            ? `Shade ${skinProfile.mst}`
                            : undefined
                        }
                        onOpenSkinTone={onOpenSkinTone}
                      />
                    </div>

                    <div className="space-y-1.5">
                      {slots.map((slot) => {
                        const c = theory.assignments[slot.pieceId];
                        if (!c) return null;
                        const ink = getReadableTextColor(c.hex);
                        return (
                          <div
                            key={`${theory.id}-row-${slot.pieceId}`}
                            className="flex items-center justify-between rounded-[12px] px-3.5 py-2.5"
                            style={{ backgroundColor: c.hex, color: ink }}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold">
                                {slot.label}
                              </div>
                              <div className="truncate text-[11px] opacity-85">
                                {c.name}
                              </div>
                            </div>
                            <span className="tabular font-mono text-[11px] font-semibold uppercase opacity-85">
                              {c.hex}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {theory.grading.warning && (
                      <p className="mt-2.5 rounded-[10px] bg-[var(--warn-bg)] px-3 py-1.5 text-[11px] text-[var(--warn-ink)]">
                        {theory.grading.warning}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
