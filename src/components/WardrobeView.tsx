"use client";

import { useMemo, useRef, useState } from "react";
import { Download, Plus, Shirt, Sparkles, Trash2, Upload } from "lucide-react";
import { BottomNav, type NavTab } from "@/components/BottomNav";
import { ManualSearchSheet } from "@/components/ManualSearchSheet";
import { hapticTap } from "@/lib/haptics";
import {
  findWardrobeGapSuggestions,
  OUTFIT_CATEGORIES,
  OUTFIT_GROUPS,
} from "@/lib/outfits";
import { getColorByHex } from "@/lib/palette-index";
import { formatSkinProfileLabel, getMonkSwatch } from "@/lib/skin-tone";
import { exportBackupJson, importBackupJson } from "@/lib/storage";
import { SANZO_THEMES, type ThemeId } from "@/lib/themes";
import type {
  SavedOutfit,
  SanzoColor,
  SkinToneProfile,
  WardrobeItem,
} from "@/lib/types";

interface WardrobeViewProps {
  items: readonly WardrobeItem[];
  savedCount: number;
  theme?: ThemeId;
  onThemeChange?: (theme: ThemeId) => void;
  skinProfile?: SkinToneProfile | null;
  onOpenSkinTone?: () => void;
  onAddItem: (input: { label: string; colorHex: string; tag?: string }) => void;
  onRemoveItem: (id: string) => void;
  onExploreColor: (color: SanzoColor, tag?: string) => void;
  onRestoreBackup: (data: {
    favorites: number[];
    wardrobe: WardrobeItem[];
    outfits: SavedOutfit[];
    skinProfile?: SkinToneProfile | null;
  }) => void;
  onSwitchTab: (tab: NavTab) => void;
}

export function WardrobeView({
  items,
  savedCount,
  theme = "washi",
  onThemeChange,
  skinProfile = null,
  onOpenSkinTone,
  onAddItem,
  onRemoveItem,
  onExploreColor,
  onRestoreBackup,
  onSwitchTab,
}: WardrobeViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [label, setLabel] = useState("");
  const [tag, setTag] = useState<string>("T-shirt");
  const [selectedColor, setSelectedColor] = useState<SanzoColor | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(items.length === 0);
  const [backupNotice, setBackupNotice] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const ownedHexes = useMemo(
    () => new Set(items.map((item) => item.colorHex.toLowerCase())),
    [items]
  );
  const gap = useMemo(
    () => findWardrobeGapSuggestions(ownedHexes, 3),
    [ownedHexes]
  );

  const canSave = label.trim().length > 0 && selectedColor !== null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || !selectedColor) return;
    void hapticTap("light");
    onAddItem({
      label: label.trim(),
      colorHex: selectedColor.hex,
      tag,
    });
    setLabel("");
    setSelectedColor(null);
    setFormOpen(false);
  };

  const handleExportBackup = () => {
    void hapticTap("light");
    const json = exportBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sanzo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    setBackupNotice({
      kind: "ok",
      text: "Backup downloaded (Saved plates, outfits & Closet).",
    });
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJson(String(reader.result ?? ""));
      if (!res.ok) {
        setBackupNotice({
          kind: "err",
          text: res.error ?? "Could not restore backup file.",
        });
        return;
      }
      onRestoreBackup({
        favorites: res.favorites ?? [],
        wardrobe: res.wardrobe ?? [],
        outfits: res.outfits ?? [],
        ...(res.skinProfile !== undefined ? { skinProfile: res.skinProfile } : {}),
      });
      void hapticTap("medium");
      setBackupNotice({
        kind: "ok",
        text: `Restored ${res.wardrobe?.length ?? 0} closet items, ${res.outfits?.length ?? 0} outfits & ${res.favorites?.length ?? 0} saved plates.`,
      });
    };
    reader.onerror = () => {
      setBackupNotice({ kind: "err", text: "Could not read that file." });
    };
    reader.readAsText(file);
  };

  return (
    <div className="animate-view-in flex min-h-dvh flex-col bg-transparent">
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportFile}
        className="hidden"
        aria-hidden="true"
      />

      <header className="atelier-bar safe-top sticky top-0 z-20 border-b border-[var(--rule-strong)] px-4 pb-3 shadow-[0_2px_10px_rgba(30,27,24,0.04)]">
        <div className="mx-auto flex max-w-2xl items-baseline justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-editorial text-[34px] leading-none text-[var(--ink)]">
              Wardrobe
            </h1>
            <p className="mt-1 truncate text-xs text-[var(--ink-muted)]">
              Save clothes you own to spot matching outfits
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--ink)] px-3.5 text-xs font-medium text-[#f6f4ef] hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            {formOpen ? "Close" : "Add item"}
          </button>
        </div>
      </header>

      <main className="pb-tab-bar mx-auto w-full max-w-2xl flex-1 space-y-5 px-4 pt-4">
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="card-surface space-y-3.5 rounded-[18px] p-4"
          >
            <div>
              <label
                htmlFor="wardrobe-label"
                className="text-xs font-medium text-[var(--ink-secondary)]"
              >
                Clothing item name
              </label>
              <input
                id="wardrobe-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                maxLength={60}
                placeholder="e.g. Linen shirt, Navy blazer"
                className="mt-1.5 h-11 w-full rounded-[12px] bg-[var(--paper)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
              />
            </div>

            <div className="space-y-2.5">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Clothing type
              </span>
              {OUTFIT_GROUPS.map((group) => {
                const cats = OUTFIT_CATEGORIES.filter((c) => c.group === group);
                return (
                  <div key={group} className="space-y-1.5">
                    <span className="block text-[10.5px] font-medium text-[var(--ink-muted)]">
                      {group}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {cats.map((cat) => {
                        const active = tag === cat.label;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setTag(cat.label)}
                            aria-pressed={active}
                            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                              active
                                ? "bg-[var(--ink)] text-[#f6f4ef]"
                                : "bg-[var(--paper)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                            }`}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Colour
              </span>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="mt-1.5 flex h-12 w-full items-center justify-between rounded-[12px] bg-[var(--paper)] px-3.5 text-left transition-colors hover:bg-[var(--paper-deep)]"
              >
                {selectedColor ? (
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-6 w-6 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: selectedColor.hex }}
                    />
                    <span className="truncate text-sm font-medium text-[var(--ink)]">
                      {selectedColor.name}
                    </span>
                    <span className="tabular text-xs text-[var(--ink-muted)]">
                      {selectedColor.hex.toUpperCase()}
                    </span>
                  </span>
                ) : (
                  <span className="text-sm text-[var(--ink-muted)]">
                    Pick a colour
                  </span>
                )}
                <span className="text-xs font-medium text-[var(--ink)]">
                  Pick
                </span>
              </button>
            </div>

            <button
              type="submit"
              disabled={!canSave}
              className="h-11 w-full rounded-[12px] bg-[var(--ink)] text-sm font-medium text-[#f6f4ef] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              Save item
            </button>
          </form>
        )}

        {/* Closet Gap Finder ("What to add next") */}
        {items.length > 0 && gap.suggestions.length > 0 && (
          <section
            aria-label="Closet gap finder"
            className="card-surface space-y-3 rounded-[18px] p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--ink)]" strokeWidth={1.7} />
                <h2 className="text-sm font-semibold text-[var(--ink)]">
                  What to add next
                </h2>
              </div>
              <span className="tabular text-[11px] text-[var(--ink-muted)]">
                {gap.fullyOwnedCount} complete · {gap.partialOwnedCount} partial
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              Adding any of these authentic Sanzo colours unlocks the most new
              combinations with clothes you already own.
            </p>
            <div className="flex flex-col gap-2">
              {gap.suggestions.map((entry) => (
                <button
                  key={entry.color.hex}
                  type="button"
                  onClick={() => onExploreColor(entry.color)}
                  className="flex items-center justify-between gap-3 rounded-[12px] bg-[var(--paper)] px-3 py-2.5 text-left transition-colors hover:bg-[var(--paper-deep)]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-8 w-8 shrink-0 rounded-[8px] border border-black/10"
                      style={{ backgroundColor: entry.color.hex }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--ink)]">
                        {entry.color.name}
                      </div>
                      <div className="tabular text-[11px] text-[var(--ink-muted)]">
                        {entry.color.hex.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <span className="tabular shrink-0 rounded-full bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink)] shadow-[var(--shadow-card)]">
                    {entry.completesCount > 0
                      ? `+${entry.completesCount} complete`
                      : `${entry.pairsWithCount} palettes`}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {items.length === 0 ? (
          <div className="card-surface rounded-[18px] p-8 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-secondary)]">
              <Shirt className="h-5 w-5" strokeWidth={1.6} />
            </div>
            <p className="mt-3 text-sm font-medium text-[var(--ink)]">
              Your wardrobe list is empty
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
              Add clothes you already own (no photos stored). Matching palettes in
              Results and Browse will be tagged automatically.
            </p>
          </div>
        ) : (
          <section className="card-surface divide-y divide-[var(--rule)] overflow-hidden rounded-[18px]">
            {items.map((item) => {
              const color = getColorByHex(item.colorHex);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() => color && onExploreColor(color, item.tag)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className="h-10 w-10 shrink-0 rounded-[10px] border border-black/10"
                      style={{ backgroundColor: item.colorHex }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--ink)]">
                        {item.label}
                      </div>
                      <div className="truncate text-xs text-[var(--ink-muted)]">
                        {item.colorName}
                        {item.tag ? ` · ${item.tag}` : ""}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void hapticTap("light");
                      onRemoveItem(item.id);
                    }}
                    aria-label={`Remove ${item.label}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--err-ink)]"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </div>
              );
            })}
          </section>
        )}

        {onOpenSkinTone && (
          <section
            aria-label="My skin tone"
            className="card-surface rounded-[18px] p-4"
          >
            <button
              type="button"
              onClick={() => {
                void hapticTap("light");
                onOpenSkinTone();
              }}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="h-9 w-9 shrink-0 rounded-full border border-black/15"
                  style={{
                    backgroundColor: skinProfile
                      ? getMonkSwatch(skinProfile.mst).hex
                      : "#a07e56",
                  }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink)]">
                    My skin tone
                  </div>
                  <div className="truncate text-[11px] text-[var(--ink-muted)]">
                    {skinProfile
                      ? `${formatSkinProfileLabel(skinProfile)} · Shade ${skinProfile.mst}`
                      : "Set shade to see colours that brighten you"}
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[var(--paper)] px-3 py-1.5 text-[11px] font-medium text-[var(--ink)]">
                {skinProfile ? "Edit" : "Set up"}
              </span>
            </button>
          </section>
        )}

        {onThemeChange && (
          <section
            aria-label="Paper theme"
            className="card-surface space-y-3 rounded-[18px] p-4"
          >
            <h2 className="text-xs font-semibold text-[var(--ink-secondary)]">
              Sanzo paper theme
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {SANZO_THEMES.map((t) => {
                const active = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      void hapticTap("light");
                      onThemeChange(t.id);
                    }}
                    aria-pressed={active}
                    className={`flex flex-col items-start gap-1.5 rounded-[12px] p-2.5 text-left transition-all ${
                      active
                        ? "ring-2 ring-[var(--ink)]"
                        : "border border-[var(--rule)] hover:border-[var(--rule-strong)]"
                    }`}
                    style={{ backgroundColor: t.paper }}
                  >
                    <span className="flex w-full items-center gap-2">
                      <span
                        className="flex h-5 w-5 shrink-0 overflow-hidden rounded-full border border-black/15"
                        aria-hidden="true"
                      >
                        <span className="h-full w-1/2" style={{ backgroundColor: t.ink }} />
                        <span className="h-full w-1/2" style={{ backgroundColor: t.accent }} />
                      </span>
                      <span
                        className="text-[12px] font-semibold leading-tight"
                        style={{ color: t.ink }}
                      >
                        {t.name}
                      </span>
                    </span>
                    <span
                      className="text-[10.5px] leading-tight opacity-75"
                      style={{ color: t.ink }}
                    >
                      {t.plateHint}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Local JSON Backup & Restore for phone switches */}
        <section
          aria-label="Backup and restore"
          className="card-surface space-y-2.5 rounded-[18px] p-4"
        >
          <h2 className="text-xs font-semibold text-[var(--ink-secondary)]">
            Backup &amp; restore (on-device JSON)
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--paper)] text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-deep)]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.7} />
              Export backup
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--paper)] text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-deep)]"
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.7} />
              Import backup
            </button>
          </div>
          {backupNotice && (
            <p
              role="status"
              className={`rounded-[10px] px-3 py-1.5 text-[11px] font-medium ${
                backupNotice.kind === "err"
                  ? "bg-[var(--err-bg)] text-[var(--err-ink)]"
                  : "bg-[var(--paper)] text-[var(--ink-secondary)]"
              }`}
            >
              {backupNotice.text}
            </p>
          )}
        </section>
      </main>

      <BottomNav
        active="wardrobe"
        savedCount={savedCount}
        onSelect={onSwitchTab}
      />

      <ManualSearchSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelectColor={(color) => {
          setSelectedColor(color);
          setPickerOpen(false);
        }}
      />
    </div>
  );
}
