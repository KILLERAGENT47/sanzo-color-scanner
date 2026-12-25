"use client";

import { useState } from "react";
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
  palette.colors.forEach((c, idx) => {
    slots[c.hex] = idx + 1;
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

  // Order colours by assigned slot number (1..size) so proportional blocks reflect role balance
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
    <section className="rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold text-[var(--ink)]">
          Slot numbering (1–{palette.size})
        </h3>
        <span className="text-[11px] text-[var(--ink-muted)]">
          Tap number to reassign
        </span>
      </div>

      {/* Proportional balance bar */}
      <div
        className="mt-2.5 flex h-12 w-full overflow-hidden rounded-[4px] border border-black/15"
        role="img"
        aria-label={`Proportional preview for Combination No. ${palette.id}`}
      >
        {orderedColors.map((color, idx) => {
          const slot = assignment.slots[color.hex] ?? idx + 1;
          const pct = proportions[idx] ?? Math.round(100 / palette.size);
          const ink = getReadableTextColor(color.hex);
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
              className={`flex h-full flex-col items-center justify-center px-1 text-center transition-opacity hover:opacity-90 ${
                activeTagSlot === slot ? "ring-2 ring-inset ring-black/60" : ""
              }`}
              title={`${color.name} — Slot ${slot}`}
            >
              <span className="tabular text-xs font-semibold leading-none">
                {palette.size === 2 ? slot : formatSlotOrdinal(slot)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Colour-to-slot assignment controls */}
      <div className="mt-3 space-y-1.5">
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
              className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--rule)] bg-[var(--surface)] px-2.5 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-5 w-5 shrink-0 rounded-[3px] border border-black/15"
                  style={{ backgroundColor: color.hex }}
                />
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-[var(--ink)]">
                    {color.name}
                  </div>
                  <div className="truncate text-[11px] text-[var(--ink-muted)]">
                    {role}
                    {assignedTags.length > 0 ? ` · ${assignedTags.join(", ")}` : ""}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => cycleSlot(color.hex)}
                aria-label={`Change slot number for ${color.name}, currently slot ${slot}`}
                className="tabular inline-flex h-7 min-w-10 shrink-0 items-center justify-center rounded-[4px] border border-[var(--ink)] bg-[var(--ink)] px-2 text-xs font-semibold text-[var(--paper)] transition-opacity hover:opacity-85"
              >
                {palette.size === 2 ? slot : formatSlotOrdinal(slot)}
              </button>
            </div>
          );
        })}
      </div>

      {/* Assign multiple garments/pieces to the same slot number */}
      <div className="mt-3 border-t border-[var(--rule)] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
            Tag {config.itemNounPlural} for slot:
          </span>
          <div className="inline-flex rounded-[4px] border border-[var(--rule)] bg-[var(--surface)] p-0.5">
            {slotNumbers.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setActiveTagSlot(n)}
                aria-pressed={activeTagSlot === n}
                className={`tabular rounded-[3px] px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  activeTagSlot === n
                    ? "bg-[var(--ink)] text-[var(--paper)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                }`}
              >
                {palette.size === 2 ? n : formatSlotOrdinal(n)}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {config.tags.map((tag) => {
            const assignedSlot = assignment.itemTags[tag];
            const isOnActive = assignedSlot === activeTagSlot;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTagOnActiveSlot(tag)}
                aria-pressed={isOnActive}
                className={`tabular rounded-[4px] border px-2 py-1 text-[11px] font-medium transition-colors ${
                  isOnActive
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                    : assignedSlot
                      ? "border-[var(--rule-strong)] bg-[var(--surface)] text-[var(--ink)]"
                      : "border-[var(--rule)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--rule-strong)]"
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
