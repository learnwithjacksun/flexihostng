import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "FlexiHost: the all-in-one digital hub for foreign numbers, social media boosting and accounts";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social share card: the brand mesh gradient, logo and tagline. */
export default async function OpengraphImage() {
  const icon = await readFile(join(process.cwd(), "public/brand/icon-white.png"));
  const iconSrc = `data:image/png;base64,${icon.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          color: "white",
          backgroundColor: "#090b11",
          backgroundImage:
            "radial-gradient(circle at 0% 0%, rgba(126,0,230,0.9) 0%, rgba(9,11,17,0) 55%), radial-gradient(circle at 100% 0%, rgba(143,0,255,0.75) 0%, rgba(9,11,17,0) 50%), radial-gradient(circle at 0% 100%, rgba(122,0,230,0.7) 0%, rgba(9,11,17,0) 50%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={iconSrc} width={66} height={73} alt="" />
          <span style={{ fontSize: 46, fontWeight: 700, letterSpacing: -1 }}>FlexiHost</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>The all-in-one digital hub</span>
          <span style={{ marginTop: 24, fontSize: 32, color: "rgba(255,255,255,0.75)" }}>
            Foreign Numbers · Social media boosting · Accounts
          </span>
        </div>
        <span style={{ fontSize: 22, color: "rgba(255,255,255,0.5)", letterSpacing: 4 }}>
          FLEXIBILITY • SPEED • TRUST • GROWTH
        </span>
      </div>
    ),
    size,
  );
}
