"use client";

import { useState } from "react";
import { Plus, Shirt, Trash2 } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { ManualSearchSheet } from "@/components/ManualSearchSheet";
import { hapticTap } from "@/lib/haptics";
import { MODE_CONFIG } from "@/lib/modes";
import { getColorByHex } from "@/lib/palette-index";
import type { SanzoColor, WardrobeItem } from "@/lib/types";

interface WardrobeViewProps {
  items: readonly WardrobeItem[];
  savedCount: number;
  onAddItem: (input: { label: string; colorHex: string; tag?: string }) => void;
  onRemoveItem: (id: string) => void;
  onExploreColor: (color: SanzoColor, tag?: string) => void;
  onSwitchTab: (tab: "scan" | "browse" | "saved" | "wardrobe") => void;
}

const GARMENT_TAGS = MODE_CONFIG.wardrobe.tags;

export function WardrobeView({
  items,
  savedCount,
  onAddItem,
  onRemoveItem,
  onExploreColor,
  onSwitchTab,
}: WardrobeViewProps) {
  const [label, setLabel] = useState("");
  const [tag, setTag] = useState<string>("Top");
  const [selectedColor, setSelectedColor] = useState<SanzoColor | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(items.length === 0);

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

  return (
    <div className="animate-view-in flex min-h-dvh flex-col bg-[var(--paper)]">
      <header className="safe-top sticky top-0 z-20 border-b border-[var(--rule)] bg-[var(--paper)]/95 px-4 pb-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-baseline justify-between gap-2">
          <div>
            <h1 className="font-display text-[28px] leading-none text-[var(--ink)]">
              Wardrobe
            </h1>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Text-only clothing list · highlights palettes you own
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 text-xs font-medium text-[#f6f4ef] hover:opacity-90"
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

            <div>
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Type
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {GARMENT_TAGS.map((t) => {
                  const active = tag === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTag(t)}
                      aria-pressed={active}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[var(--ink)] text-[#f6f4ef]"
                          : "bg-[var(--paper)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                Dictionary colour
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
                    Choose a Sanzo colour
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
              Save to wardrobe
            </button>
          </form>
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
