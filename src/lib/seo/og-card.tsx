import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";
import { loadOgFont } from "./og-font";

export const OG_SIZE = { width: 1200, height: 630 };

const MAX_TITLE = 70;

/** White card in the blog's paper style: site name, large serif title, one meta line. */
export async function ogCard({ title, meta }: { title: string; meta: string }) {
  const shown =
    title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE)}…` : title;
  const font = await loadOgFont(`${SITE_NAME}${shown}${meta}`);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#FFFFFF",
        color: "#1A1A1A",
        padding: "72px 88px",
        fontFamily: font ? "Noto Serif KR" : "serif",
        borderTop: "12px solid #1A1A1A",
      }}
    >
      <div style={{ fontSize: 30, color: "#4A4A4A" }}>{SITE_NAME}</div>
      <div
        style={{
          fontSize: shown.length > 36 ? 60 : 72,
          fontWeight: 700,
          lineHeight: 1.3,
          letterSpacing: "-0.01em",
        }}
      >
        {shown}
      </div>
      <div style={{ fontSize: 28, color: "#6B6B6B" }}>{meta}</div>
    </div>,
    {
      ...OG_SIZE,
      ...(font
        ? {
            fonts: [
              {
                name: "Noto Serif KR",
                data: font,
                weight: 700 as const,
                style: "normal" as const,
              },
            ],
          }
        : {}),
    },
  );
}
