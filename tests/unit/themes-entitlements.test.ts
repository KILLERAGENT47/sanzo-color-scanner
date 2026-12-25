import { describe, expect, it } from "vitest";
import {
  canUseFeature,
  getActivePlanTier,
  getPlanLimits,
  PAYWALL_ENABLED,
  PLAN_LIMITS,
  setEntitlementResolver,
} from "@/lib/entitlements";
import { getThemeById, isThemeId, SANZO_THEMES } from "@/lib/themes";

describe("Sanzo archival paper themes", () => {
  it("exposes 4 distinct valid themes with fallback to Washi & Sumi", () => {
    expect(SANZO_THEMES).toHaveLength(4);
    const ids = new Set(SANZO_THEMES.map((t) => t.id));
    expect(ids.size).toBe(4);
    expect(isThemeId("indigo")).toBe(true);
    expect(isThemeId("neon")).toBe(false);
    expect(getThemeById("celadon").name).toBe("Celadon & Ink");
  });
});

describe("Subscription entitlement seam", () => {
  it("keeps all features unlocked and free while PAYWALL_ENABLED is false", () => {
    expect(PAYWALL_ENABLED).toBe(false);
    setEntitlementResolver(() => "free");
    expect(getActivePlanTier()).toBe("pro");
    expect(canUseFeature("combo_chooser")).toBe(true);
    expect(canUseFeature("png_export")).toBe(true);
    expect(canUseFeature("paper_themes")).toBe(true);
    expect(canUseFeature("cloud_sync")).toBe(true);
    expect(getPlanLimits()).toEqual(PLAN_LIMITS.pro);
    expect(PLAN_LIMITS.free.savedOutfits).toBeLessThan(PLAN_LIMITS.pro.savedOutfits);
  });
});
