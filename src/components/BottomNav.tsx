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
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--rule)] bg-[var(--surface)] shadow-[0_-4px_16px_rgba(18,22,31,0.06)]"
      style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}
    >
      <div className="relative mx-auto max-w-md px-2 pt-2">
        {/* Sliding geometric Neo-Bauhaus active tile behind the selected tab */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-2 right-2 top-2 grid h-12 grid-cols-5"
        >
          <div
            className="flex items-center justify-center px-1 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          >
            <span className="h-full w-full rounded-[12px] bg-[var(--ink)]" />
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
                    ? "text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <span
                  className={`relative ${isActive ? "animate-nav-pop" : ""}`}
                >
                  <Icon
                    className="h-[18px] w-[18px]"
                    strokeWidth={isActive ? 2.1 : 1.65}
                    fill={id === "saved" && isActive ? "currentColor" : "none"}
                  />
                  {id === "saved" && savedCount > 0 && (
                    <span
                      className={`tabular absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-semibold leading-none ${
                        isActive
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--accent)] text-white"
                      }`}
                    >
                      {savedCount > 99 ? "99+" : savedCount}
                    </span>
                  )}
                </span>
                <span
                  className={`whitespace-nowrap text-[10px] leading-none tracking-[0.01em] ${
                    isActive ? "font-semibold" : "font-medium"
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
