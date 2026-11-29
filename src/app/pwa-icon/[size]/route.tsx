import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ size: string }> },
) {
  const { size: rawSize } = await context.params;
  const parsed = Number.parseInt(rawSize, 10);
  const size = [180, 192, 512].includes(parsed) ? parsed : 192;
  const isMaskable = req.nextUrl.searchParams.get("purpose") === "maskable";

  // Maskable icons fill full bleed with safe-zone padding for Android adaptive launcher shapes
  const radius = isMaskable ? 0 : Math.round(size * 0.24);
  const pad = Math.round(size * (isMaskable ? 0.24 : 0.18));
  const cardRadius = Math.round(size * 0.11);
  const dotSize = Math.round(size * 0.13);

  return new ImageResponse(
    (
      <div
        style={{
          width: size,
          height: size,
          background: "#121519",
          borderRadius: radius,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
        }}
      >
        <div
          style={{
            width: size - pad * 2,
            height: Math.round((size - pad * 2) * 0.78),
            borderRadius: cardRadius,
            border: `${Math.max(4, Math.round(size * 0.032))}px solid #C8F560`,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingRight: Math.round(size * 0.075),
            background: "#1B2026",
          }}
        >
          <div
            style={{
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize,
              background: "#C8F560",
            }}
          />
        </div>
      </div>
    ),
    {
      width: size,
      height: size,
    },
  );
}
