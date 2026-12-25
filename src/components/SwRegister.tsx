"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";

const BASE_PATH = "/sanzo-color-scanner";

export function SwRegister() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(
    null
  );
  const userRequestedReloadRef = useRef(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    ) {
      return;
    }

    let refreshing = false;
    const onControllerChange = () => {
      // Only reload when the user explicitly accepts the update banner so active scans are never interrupted
      if (!userRequestedReloadRef.current || refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange
    );

    navigator.serviceWorker
      .register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
        }
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (
              worker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(worker);
            }
          });
        });
      })
      .catch(() => {
        // Registration failure should never break app functionality
      });

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange
      );
    };
  }, []);

  if (!waitingWorker) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-4 top-[max(12px,env(safe-area-inset-top))] z-50 mx-auto flex max-w-sm items-center justify-between gap-2 rounded-full bg-[var(--ink)] py-2 pl-4 pr-2 text-xs text-[#f6f4ef] shadow-xl"
    >
      <span>New version cached</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            userRequestedReloadRef.current = true;
            waitingWorker.postMessage({ type: "SKIP_WAITING" });
          }}
          className="inline-flex items-center gap-1 rounded-full bg-[#f6f4ef] px-3 py-1 font-medium text-[#181816]"
        >
          <RefreshCw className="h-3 w-3" strokeWidth={2} />
          Refresh
        </button>
        <button
          type="button"
          onClick={() => setWaitingWorker(null)}
          aria-label="Dismiss update banner"
          className="flex h-6 w-6 items-center justify-center rounded-full text-white/70 hover:text-white"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
