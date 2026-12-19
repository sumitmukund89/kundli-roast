import { NextRequest, NextResponse } from "next/server";
import { searchPlaces } from "../../../lib/cities";

export function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 60);
  const places = searchPlaces(q).map(({ id, name, region }) => ({ id, name, region }));
  return NextResponse.json({ places }, { headers: { "Cache-Control": "public, max-age=86400" } });
}
