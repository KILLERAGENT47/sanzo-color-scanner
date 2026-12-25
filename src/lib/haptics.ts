import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

export async function hapticTap(style: "light" | "medium" = "light"): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (Capacitor.isNativePlatform()) {
      await Haptics.impact({
        style: style === "medium" ? ImpactStyle.Medium : ImpactStyle.Light,
      });
      return;
    }
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(style === "medium" ? 18 : 10);
    }
  } catch {
    // Ignore unsupported haptic hardware silently
  }
}
