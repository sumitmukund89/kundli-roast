import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { unpackCard } from "../../../lib/sign";

export const runtime = "nodejs";

const NIGHT = "#14112e", INK = "#fbf3e4", GOLD = "#f2a93b", DIM = "#b7aed6";
let fonts: any[] | null = null;
async function loadFonts() {
  if (fonts) return fonts;
  const dir = path.join(process.cwd(), "assets", "fonts");
  const [serif, regular, semi] = await Promise.all(["InstrumentSerif-Regular.woff", "Inter-Regular.woff", "Inter-SemiBold.woff"].map((f) => fs.readFile(path.join(dir, f))));
  fonts = [
    { name: "Serif", data: serif, weight: 400, style: "normal" },
    { name: "Inter", data: regular, weight: 400, style: "normal" },
    { name: "Inter", data: semi, weight: 600, style: "normal" },
  ];
  return fonts;
}

/** A 12-house chart wheel drawn as SVG, for the card background. */
function wheel(size: number) {
  const c = size / 2, r1 = c - 4, r2 = c * 0.62;
  const spokes = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180;
    return `<line x1="${c + r2 * Math.cos(a)}" y1="${c + r2 * Math.sin(a)}" x2="${c + r1 * Math.cos(a)}" y2="${c + r1 * Math.sin(a)}" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="2"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${c}" cy="${c}" r="${r1}" fill="none" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="2"/><circle cx="${c}" cy="${c}" r="${r2}" fill="none" stroke="${GOLD}" stroke-opacity="0.25" stroke-width="2"/>${spokes}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const card = unpackCard(sp.get("d"), sp.get("s"));
  if (!card) return new Response("Not a valid card", { status: 400 });
  const story = sp.get("f") !== "square";
  const W = 1080, H = story ? 1920 : 1080;
  const site = process.env.NEXT_PUBLIC_SITE_LABEL || "Kundli Roast";
  const long = card.x.length > 160;

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, background: NIGHT, color: INK, display: "flex", flexDirection: "column", padding: story ? "140px 96px 120px" : "84px 84px 72px", fontFamily: "Inter", position: "relative" }}>
        <img src={wheel(story ? 900 : 760)} width={story ? 900 : 760} height={story ? 900 : 760} style={story ? { position: "absolute", right: -330, bottom: -330 } : { position: "absolute", right: -320, top: -300 }} />
        <div style={{ display: "flex", fontSize: 30, letterSpacing: 6, color: GOLD, fontWeight: 600 }}>KUNDLI ROAST</div>
        <div style={{ display: "flex", fontSize: story ? 34 : 28, color: DIM, marginTop: 18 }}>{card.h}</div>
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center" }}>
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: story ? 92 : 68, lineHeight: 1.02, color: GOLD, maxWidth: 860 }}>{card.t}</div>
          <div style={{ display: "flex", whiteSpace: "pre-wrap", fontSize: story ? (long ? 50 : 58) : long ? 38 : 44, lineHeight: 1.32, marginTop: story ? 56 : 36, maxWidth: 880 }}>{card.x}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 28, color: DIM, gap: 6 }}>
          <span style={{ color: INK, fontWeight: 600 }}>{site}</span>
          <span>For fun, not a prediction</span>
        </div>
      </div>
    ),
    { width: W, height: H, fonts: await loadFonts(), headers: { "Cache-Control": "public, max-age=31536000, immutable" } },
  );
}
