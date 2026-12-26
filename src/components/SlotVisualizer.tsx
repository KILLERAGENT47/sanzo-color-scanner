"use client";

import { useState } from "react";
import { analyzePaletteHarmony } from "@/lib/color-harmony";
import { getReadableTextColor } from "@/lib/color-space";
import { formatSlotOrdinal, MODE_CONFIG, SLOT_PROPORTIONS } from "@/lib/modes";
import type { AppMode, Palette, SlotAssignment } from "@/lib/types";

interface SlotVisualizerProps {
  palette: Palette;
  mode: AppMode;
  assignment: SlotAssignment;
  onChange: (next: SlotAssignment) => void;
}

export function buildDefaultAssignment(palette: Palette): SlotAssignment {
  const slots: Record<string, number> = {};
  const { proportions } = analyzePaletteHarmony(palette);
  proportions.forEach((part, idx) => {
    slots[part.color.hex] = idx + 1;
  });
  return { slots, itemTags: {} };
}

export function SlotVisualizer({
  palette,
  mode,
  assignment,
  onChange,
}: SlotVisualizerProps) {
  const config = MODE_CONFIG[mode];
  const proportions = SLOT_PROPORTIONS[palette.size];
  const slotNumbers = Array.from({ length: palette.size }, (_, i) => i + 1);
  const [activeTagSlot, setActiveTagSlot] = useState<number>(1);

  const orderedColors = [...palette.colors].sort((a, b) => {
    const sa = assignment.slots[a.hex] ?? 1;
    const sb = assignment.slots[b.hex] ?? 1;
    return sa - sb;
  });

  const cycleSlot = (hex: string) => {
    const current = assignment.slots[hex] ?? 1;
    const nextSlot = current >= palette.size ? 1 : current + 1;
    onChange({
      ...assignment,
      slots: { ...assignment.slots, [hex]: nextSlot },
    });
  };

  const toggleTagOnActiveSlot = (tag: string) => {
    const current = assignment.itemTags[tag];
    const nextTags = { ...assignment.itemTags };
    if (current === activeTagSlot) {
      delete nextTags[tag];
    } else {
      nextTags[tag] = activeTagSlot;
    }
    onChange({ ...assignment, itemTags: nextTags });
  };

  return (
    <section aria-label="Slot planner">
      {/* Full-bleed proportional pigment bar directly echoing the print book */}
      <div
        className="flex h-28 w-full overflow-hidden rounded-[14px]"
        role="img"
        aria-label={`Proportional preview for Combination No. ${palette.id}`}
      >
        {orderedColors.map((color, idx) => {
          const slot = assignment.slots[color.hex] ?? idx + 1;
          const pct = proportions[idx] ?? Math.round(100 / palette.size);
          const ink = getReadableTextColor(color.hex);
          const isActive = activeTagSlot === slot;
          return (
            <button
              key={color.hex}
              type="button"
              onClick={() => setActiveTagSlot(slot)}
              style={{
                width: `${pct}%`,
                backgroundColor: color.hex,
                color: ink,
              }}
              className={`relative flex h-full flex-col justify-between p-2.5 text-left transition-opacity hover:opacity-95 ${
                isActive ? "ring-2 ring-inset ring-black/45" : ""
              }`}
              title={`${color.name} — Slot ${slot}`}
            >
              <span className="tabular text-xs font-semibold leading-none">
                {palette.size === 2 ? slot : formatSlotOrdinal(slot)}
              </span>
              <span className="truncate text-[11px] font-medium leading-tight opacity-85">
                {pct}%
              </span>
            </button>
          );
        })}
      </div>

      {/* Minimal borderless slot assignment rows */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-baseline justify-between">
          <h3 className="text-xs font-medium text-[var(--ink-secondary)]">
            Slot numbering (1–{palette.size})
          </h3>
          <span className="text-[11px] text-[var(--ink-muted)]">
            Tap badge to reorder
          </span>
        </div>

        <div className="divide-y divide-[var(--rule)]">
          {palette.colors.map((color, idx) => {
            const slot = assignment.slots[color.hex] ?? idx + 1;
            const role =
              config.slotRoles[slot as 1 | 2 | 3 | 4] ?? config.slotRoles[4];
            const assignedTags = Object.entries(assignment.itemTags)
              .filter(([, s]) => s === slot)
              .map(([tag]) => tag);

            return (
              <div
                key={color.hex}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-6 w-6 shrink-0 rounded-full border border-black/10"
                    style={{ backgroundColor: color.hex }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--ink)]">
                      {color.name}
                    </div>
                    <div className="truncate text-xs text-[var(--ink-muted)]">
                      {role}
                      {assignedTags.length > 0
                        ? ` · ${assignedTags.join(", ")}`
                        : ""}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => cycleSlot(color.hex)}
                  aria-label={`Change slot number for ${color.name}, currently slot ${slot}`}
                  className="tabular inline-flex h-8 min-w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] px-2.5 text-xs font-medium text-[#f6f4ef] transition-transform active:scale-95"
                >
                  {palette.size === 2 ? slot : formatSlotOrdinal(slot)}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Group multiple garments or home pieces under one slot number */}
      <div className="mt-4 rounded-[14px] bg-[var(--paper)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--ink-secondary)]">
            Assign {config.itemNounPlural} to slot
          </span>
          <div className="inline-flex rounded-full bg-[var(--paper-deep)] p-0.5">
            {slotNumbers.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setActiveTagSlot(n)}
                aria-pressed={activeTagSlot === n}
                className={`tabular rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                  activeTagSlot === n
                    ? "bg-[var(--ink)] text-[#f6f4ef]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                }`}
              >
                {palette.size === 2 ? n : formatSlotOrdinal(n)}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {config.tags.map((tag) => {
            const assignedSlot = assignment.itemTags[tag];
            const isOnActive = assignedSlot === activeTagSlot;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTagOnActiveSlot(tag)}
                aria-pressed={isOnActive}
                className={`tabular rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  isOnActive
                    ? "bg-[var(--ink)] text-[#f6f4ef]"
                    : assignedSlot
                      ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)]"
                      : "bg-[var(--surface)]/75 text-[var(--ink-secondary)] hover:bg-[var(--surface)]"
                }`}
              >
                {tag}
                {assignedSlot ? ` · ${assignedSlot}` : ""}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
