import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Pouch — Personal Purse & Expense Wallet",
    short_name: "Pouch",
    description:
      "Start with your personal purse balance, subtract expenses in real time, and export clean PDF statements.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "en",
    dir: "ltr",
    background_color: "#F3F5F7",
    theme_color: "#121519",
    categories: ["finance", "productivity", "utilities"],
    icons: [
      {
        src: "/pwa-icon/192?purpose=any",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-icon/512?purpose=any",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-icon/192?purpose=maskable",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/pwa-icon/512?purpose=maskable",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    screenshots: [
      {
        src: "/pwa-screenshot/narrow",
        sizes: "720x1280",
        type: "image/png",
        form_factor: "narrow",
        label: "Pouch mobile purse view",
      },
      {
        src: "/pwa-screenshot/wide",
        sizes: "1280x720",
        type: "image/png",
        form_factor: "wide",
        label: "Pouch desktop studio view",
      },
    ],
  };
}
