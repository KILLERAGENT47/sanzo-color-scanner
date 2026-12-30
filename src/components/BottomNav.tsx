"use client";

import { Bookmark, Grid2x2, Layers, ScanLine, Shirt } from "lucide-react";

export type NavTab = "scan" | "browse" | "outfit" | "saved" | "wardrobe";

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
    { id: "outfit", label: "Outfit", ariaLabel: "Outfit builder", Icon: Layers },
    {
      id: "saved",
      label: "Saved",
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

  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === active)
  );

  return (
    <nav
      aria-label="Primary navigation"
      className="atelier-dock fixed inset-x-0 bottom-0 z-30"
      style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}
    >
      <div className="stitch-rule pointer-events-none mx-auto max-w-md opacity-70" />
      <div className="relative mx-auto max-w-md px-2 pt-2">
        {/* Sliding pressed espresso-ink stamp tile behind the selected tab */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-2 right-2 top-2 grid h-12 grid-cols-5"
        >
          <div
            className="flex items-center justify-center px-1 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          >
            <span className="relative h-full w-full rounded-[12px] bg-[var(--ink)] shadow-[inset_0_1px_0_rgba(255,253,248,0.16),0_3px_8px_rgba(30,27,24,0.24)]">
              <span className="absolute inset-x-3 bottom-1 h-[2px] rounded-full bg-[var(--accent)]" />
            </span>
          </div>
        </div>

        <div className="relative grid grid-cols-5">
          {items.map(({ id, label, ariaLabel, Icon }) => {
            const isActive = active === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                aria-current={isActive ? "page" : undefined}
                aria-label={ariaLabel}
                className={`btn-tactile relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-[12px] transition-colors duration-200 ${
                  isActive
                    ? "text-[#f8f5ef]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <span
                  className={`relative ${isActive ? "animate-nav-pop" : ""}`}
                >
                  <Icon
                    className="h-[17px] w-[17px]"
                    strokeWidth={isActive ? 2 : 1.6}
                    fill={id === "saved" && isActive ? "currentColor" : "none"}
                  />
                  {id === "saved" && savedCount > 0 && (
                    <span
                      className="tabular absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-semibold leading-none text-[#fcfaf5]"
                    >
                      {savedCount > 99 ? "99+" : savedCount}
                    </span>
                  )}
                </span>
                <span
                  className={`whitespace-nowrap text-[10px] leading-none tracking-[0.015em] ${
                    isActive ? "pb-0.5 font-semibold" : "font-medium"
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
