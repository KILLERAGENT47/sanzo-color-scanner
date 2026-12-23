"use client";

import { useEffect } from "react";

const BASE_PATH = "/sanzo-color-scanner";

export function SwRegister() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      navigator.serviceWorker
        .register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` })
        .catch(() => {
          // Registration failure should never break app functionality
        });
    }
  }, []);

  return null;
}
