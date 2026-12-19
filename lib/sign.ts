/** Share links carry the card text, signed so nobody can make a fake card under our name. */
import crypto from "node:crypto";

const secret = () => process.env.CARD_SECRET || "dev-only-secret-change-me";
export type SharedCard = { h: string; t: string; x: string };

export function packCard(c: SharedCard): { d: string; s: string } {
  const d = Buffer.from(JSON.stringify(c)).toString("base64url");
  return { d, s: crypto.createHmac("sha256", secret()).update(d).digest("base64url").slice(0, 22) };
}

export function unpackCard(d: string | null, s: string | null): SharedCard | null {
  if (!d || !s || d.length > 2000) return null;
  const want = crypto.createHmac("sha256", secret()).update(d).digest("base64url").slice(0, 22);
  if (want.length !== s.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(s))) return null;
  try { return JSON.parse(Buffer.from(d, "base64url").toString("utf8")); } catch { return null; }
}
