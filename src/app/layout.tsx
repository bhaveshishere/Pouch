import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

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
        {children}
      </body>
    </html>
  );
}
