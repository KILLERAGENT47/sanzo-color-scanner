export type PlanTier = "free" | "pro";

export type FeatureKey =
  | "combo_chooser"
  | "unlimited_outfits"
  | "unlimited_closet"
  | "closet_gap_finder"
  | "png_export"
  | "paper_themes"
  | "cloud_sync";

/**
 * Single switch for monetization launch.
 * Keep `false` while free; flip to `true` only once server-verified billing
 * (RevenueCat / Google Play Billing / Razorpay UPI webhooks) is connected.
 */
export const PAYWALL_ENABLED = false;

export interface PlanLimits {
  readonly savedOutfits: number;
  readonly closetItems: number;
  readonly comboChooserPins: number;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    savedOutfits: 3,
    closetItems: 10,
    comboChooserPins: 3,
  },
  pro: {
    savedOutfits: 100,
    closetItems: 200,
    comboChooserPins: 8,
  },
};

const PRO_ONLY_FEATURES = new Set<FeatureKey>([
  "unlimited_outfits",
  "unlimited_closet",
  "closet_gap_finder",
  "png_export",
  "paper_themes",
  "cloud_sync",
]);

type TierResolver = () => PlanTier;

// Default resolver returns "free" until a signed server entitlement provider is registered.
let activeTierResolver: TierResolver = () => "free";

/**
 * Registers the server-verified subscription tier resolver
 * (for example, backed by RevenueCat or a Supabase/Firebase session claim).
 */
export function setEntitlementResolver(resolver: TierResolver): void {
  activeTierResolver = resolver;
}

export function getActivePlanTier(): PlanTier {
  if (!PAYWALL_ENABLED) return "pro";
  return activeTierResolver();
}

export function canUseFeature(feature: FeatureKey): boolean {
  if (!PAYWALL_ENABLED) return true;
  if (feature === "cloud_sync") return activeTierResolver() === "pro";
  if (!PRO_ONLY_FEATURES.has(feature)) return true;
  return activeTierResolver() === "pro";
}

export function getPlanLimits(): PlanLimits {
  return PLAN_LIMITS[getActivePlanTier()];
}
