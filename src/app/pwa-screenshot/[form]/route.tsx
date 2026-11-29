import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ form: string }> },
) {
  const { form } = await context.params;
  const isWide = form === "wide";
  const width = isWide ? 1280 : 720;
  const height = isWide ? 720 : 1280;

  return new ImageResponse(
    (
      <div
        style={{
          width,
          height,
          background: "#F3F5F7",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 48,
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: isWide ? 680 : 600,
            borderRadius: 36,
            background: "#121519",
            padding: 44,
            color: "#FFFFFF",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              fontSize: 22,
              color: "#C8F560",
              fontWeight: 700,
            }}
          >
            <span>●</span>
            <span>Pouch · Personal Purse</span>
          </div>
          <div
            style={{
              marginTop: 28,
              fontSize: 20,
              color: "#94A0AD",
            }}
          >
            Remaining in purse
          </div>
          <div
            style={{
              marginTop: 8,
              fontSize: 72,
              fontWeight: 800,
              color: "#FFFFFF",
            }}
          >
            $1,882.15
          </div>
          <div
            style={{
              marginTop: 24,
              height: 14,
              width: "100%",
              background: "#262B33",
              borderRadius: 99,
              display: "flex",
            }}
          >
            <div
              style={{
                width: "78%",
                height: 14,
                background: "#C8F560",
                borderRadius: 99,
              }}
            />
          </div>
        </div>
      </div>
    ),
    { width, height },
  );
}
