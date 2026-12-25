"use client";

import { Bookmark, Grid2x2, ScanLine, Shirt } from "lucide-react";

export type NavTab = "scan" | "browse" | "saved" | "wardrobe";

interface BottomNavProps {
  active: NavTab;
  savedCount: number;
  onSelect: (tab: NavTab) => void;
}

export function BottomNav({ active, savedCount, onSelect }: BottomNavProps) {
  const items: Array<{
    id: NavTab;
    label: string;
    ariaLabel: string;
    Icon: typeof ScanLine;
  }> = [
    { id: "scan", label: "Scan", ariaLabel: "Scan tab", Icon: ScanLine },
    {
      id: "browse",
      label: "Browse",
      ariaLabel: "Browse 348 palettes",
      Icon: Grid2x2,
    },
    {
      id: "saved",
      label: savedCount > 0 ? `Saved (${savedCount})` : "Saved",
      ariaLabel: `Saved (${savedCount})`,
      Icon: Bookmark,
    },
    {
      id: "wardrobe",
      label: "Closet",
      ariaLabel: "Wardrobe list",
      Icon: Shirt,
    },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--rule)] bg-[var(--surface)]/95 backdrop-blur-md"
      style={{ paddingBottom: "max(8px, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto grid max-w-md grid-cols-4 px-2 pt-1.5">
        {items.map(({ id, label, ariaLabel, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={isActive ? "page" : undefined}
              aria-label={ariaLabel}
              className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-[10px] transition-colors duration-150 ${
                isActive
                  ? "text-[var(--ink)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]"
              }`}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={isActive ? 2 : 1.5}
                fill={id === "saved" && isActive ? "currentColor" : "none"}
              />
              <span
                className={`tabular whitespace-nowrap text-[11px] leading-none ${
                  isActive ? "font-semibold" : "font-medium"
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
