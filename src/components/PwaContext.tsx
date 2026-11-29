"use client";

import { useEffect } from "react";

/**
 * Registers the PWABuilder-compatible service worker (/sw.js) for Android APK
 * packaging (Option B) and slides forward the persistent "Remember me always"
 * cookie whenever an authenticated owner opens the app.
 */
export function useAppRuntime(rememberAlways?: boolean) {
  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore in unsupported environments
      });
    }

    if (rememberAlways) {
      fetch("/api/session/keepalive", { method: "POST" }).catch(() => {
        // Ignore transient network errors
      });
    }
  }, [rememberAlways]);
}
