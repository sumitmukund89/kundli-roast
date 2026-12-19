import { NextRequest, NextResponse } from "next/server";
import { computeChart } from "../../../lib/chart";
import { getPlace } from "../../../lib/cities";
import { headline, writeRoast, type Lang } from "../../../lib/roast";
import { packCard } from "../../../lib/sign";

// Birth details are used for this one request and never stored or logged.
export const dynamic = "force-dynamic";

const MODEL = process.env.ROAST_MODEL || "claude-haiku-5-5";
let client: any = null;
async function claude() {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    client = new Anthropic();
  }
  return client;
}

// Simple per-instance limit so one person can't run up the API bill.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60e3);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 12;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(ip)) return NextResponse.json({ error: "Too many roasts. Take a chai break and try again in a few minutes." }, { status: 429 });

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(body.date ?? ""));
  const tm = body.time ? /^(\d{2}):(\d{2})$/.exec(String(body.time)) : null;
  const place = getPlace(Number(body.placeId));
  if (!m || !place || (body.time && !tm)) return NextResponse.json({ error: "Enter your birth date and pick a place from the list." }, { status: 400 });
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (year < 1900 || year > new Date().getFullYear()) return NextResponse.json({ error: "Enter a birth year between 1900 and this year." }, { status: 400 });
  const lang: Lang = body.lang === "hinglish" ? "hinglish" : "en";

  let chart;
  try {
    chart = computeChart({ year, month, day, hour: tm ? Number(tm[1]) : null, minute: tm ? Number(tm[2]) : null, lat: place.lat, lng: place.lng, tz: place.tz });
  } catch {
    return NextResponse.json({ error: "That date doesn't look right. Check it and try again." }, { status: 400 });
  }

  const { cards, source } = await writeRoast(chart, lang, await claude(), MODEL);
  const h = headline(chart);
  const moon = chart.planets.find((p) => p.planet === "Moon")!;
  return NextResponse.json({
    headline: h,
    moonSignCertain: chart.moonSignCertain,
    summary: { lagna: chart.lagna?.signName ?? null, moon: moon.signName, nakshatra: moon.nakshatra, sun: chart.planets[0].signName },
    source,
    cards: cards.map((c) => ({ ...c, share: packCard({ h, t: c.title, x: c.text }) })),
  });
}
