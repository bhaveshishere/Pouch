import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

/**
 * Registers the service worker from the server-rendered HTML instead of from a
 * React effect.
 *
 * Two reasons this lives in the document rather than in `PwaContext`:
 *  1. Static analyzers (PWABuilder's report card among them) discover the
 *     service worker by looking for `navigator.serviceWorker.register("...")`
 *     in the HTML they fetch. A registration hidden inside a client bundle is
 *     invisible to them.
 *  2. Registering before hydration means the worker is already active by the
 *     time Chrome decides whether to offer "Install app", which it requires
 *     for the install prompt to appear.
 *
 * `useAppRuntime` still registers the same script, so nothing is lost if this
 * inline script is blocked.
 */
const SERVICE_WORKER_SCRIPT = `if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(function () {});
}`;

export const metadata: Metadata = {
  title: "Pouch — Your Personal Purse",
  description:
    "Set your initial wallet purse and subtract expenses in real time with a clean, personal login portal.",
  applicationName: "Pouch",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Pouch",
  },
  icons: {
    icon: [
      { url: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { url: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/pwa-icon/180", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#F3F5F7",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-canvas font-sans text-ink antialiased selection:bg-lime selection:text-obsidian">
        <script
          dangerouslySetInnerHTML={{ __html: SERVICE_WORKER_SCRIPT }}
        />
        {children}
      </body>
    </html>
  );
}
