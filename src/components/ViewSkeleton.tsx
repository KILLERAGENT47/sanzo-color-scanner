"use client";

import { BottomNav, type NavTab } from "@/components/BottomNav";

interface TabViewSkeletonProps {
  variant: "browse" | "outfit" | "wardrobe";
  activeTab: NavTab;
}

export function TabViewSkeleton({ variant, activeTab }: TabViewSkeletonProps) {
  const label =
    variant === "browse"
      ? "Loading palettes"
      : variant === "outfit"
        ? "Loading Outfit Builder"
        : "Loading Wardrobe";

  return (
    <div
      role="status"
      aria-label={label}
      className="animate-view-in flex min-h-dvh flex-col bg-[var(--paper)]"
    >
      <header className="safe-top sticky top-0 z-20 border-b border-[var(--rule)] bg-[var(--paper)]/95 px-4 pb-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="skeleton h-7 w-28 rounded-[8px]" />
            <div className="skeleton h-3 w-44 rounded-full" />
          </div>
          <div className="skeleton h-9 w-20 rounded-full" />
        </div>
      </header>

      <main className="pb-tab-bar mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 pt-4">
        {variant === "browse" && (
          <>
            <div className="skeleton h-11 w-full rounded-[12px]" />
            <div className="flex gap-2">
              <div className="skeleton h-8 w-16 rounded-full" />
              <div className="skeleton h-8 w-20 rounded-full" />
              <div className="skeleton h-8 w-20 rounded-full" />
              <div className="skeleton h-8 w-20 rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="card-surface overflow-hidden rounded-[16px]"
                >
                  <div className="skeleton h-20 w-full" />
                  <div className="space-y-1.5 p-2.5">
                    <div className="skeleton h-3.5 w-14 rounded-full" />
                    <div className="skeleton h-2.5 w-24 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {variant === "outfit" && (
          <>
            <div className="card-surface space-y-3 rounded-[20px] p-4">
              <div className="skeleton h-5 w-40 rounded-[8px]" />
              <div className="skeleton h-3.5 w-60 rounded-full" />
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="skeleton h-20 rounded-[14px]" />
                <div className="skeleton h-20 rounded-[14px]" />
                <div className="skeleton h-20 rounded-[14px]" />
              </div>
              <div className="skeleton h-11 w-full rounded-[12px]" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="card-surface flex items-center gap-3 rounded-[16px] p-3"
                >
                  <div className="skeleton h-11 w-11 shrink-0 rounded-[12px]" />
                  <div className="flex-1 space-y-1.5">
                    <div className="skeleton h-3.5 w-16 rounded-full" />
                    <div className="skeleton h-2.5 w-12 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {variant === "wardrobe" && (
          <>
            <div className="card-surface space-y-3 rounded-[18px] p-4">
              <div className="skeleton h-4 w-36 rounded-full" />
              <div className="skeleton h-11 w-full rounded-[12px]" />
              <div className="flex flex-wrap gap-1.5">
                <div className="skeleton h-7 w-14 rounded-full" />
                <div className="skeleton h-7 w-16 rounded-full" />
                <div className="skeleton h-7 w-20 rounded-full" />
                <div className="skeleton h-7 w-16 rounded-full" />
              </div>
            </div>
            <div className="card-surface space-y-2.5 rounded-[18px] p-4">
              <div className="skeleton h-4 w-32 rounded-full" />
              <div className="grid grid-cols-2 gap-2">
                <div className="skeleton h-16 rounded-[12px]" />
                <div className="skeleton h-16 rounded-[12px]" />
                <div className="skeleton h-16 rounded-[12px]" />
                <div className="skeleton h-16 rounded-[12px]" />
              </div>
            </div>
          </>
        )}
      </main>

      <BottomNav active={activeTab} savedCount={0} onSelect={() => {}} />
    </div>
  );
}

export function CameraViewSkeleton() {
  return (
    <div
      role="status"
      aria-label="Opening Combo Chooser"
      className="animate-view-in flex min-h-dvh flex-col bg-[var(--paper)]"
    >
      <header className="safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[var(--rule)] bg-[var(--paper)]/95 px-4 pb-3 backdrop-blur-md">
        <div className="skeleton h-9 w-20 rounded-full" />
        <div className="skeleton h-6 w-32 rounded-[8px]" />
        <div className="skeleton h-8 w-16 rounded-full" />
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 pt-4">
        <div className="skeleton h-80 w-full rounded-[20px]" />
        <div className="card-surface space-y-3 rounded-[18px] p-4">
          <div className="skeleton h-4 w-40 rounded-full" />
          <div className="flex gap-2">
            <div className="skeleton h-9 w-20 rounded-full" />
            <div className="skeleton h-9 w-20 rounded-full" />
            <div className="skeleton h-9 w-20 rounded-full" />
          </div>
          <div className="skeleton h-16 w-full rounded-[12px]" />
        </div>
      </main>
    </div>
  );
}
