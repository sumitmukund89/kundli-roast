import type { Metadata } from "next";
import Link from "next/link";
import { unpackCard } from "../../lib/sign";

type SP = Promise<{ d?: string; s?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const { d, s } = await searchParams;
  const card = unpackCard(d ?? null, s ?? null);
  if (!card) return { title: "Kundli Roast" };
  const img = `/api/card?d=${d}&s=${s}&f=square`;
  return {
    title: `${card.t} · Kundli Roast`,
    description: card.x,
    openGraph: { title: card.t, description: card.x, images: [{ url: img, width: 1080, height: 1080 }] },
    twitter: { card: "summary_large_image", images: [img] },
  };
}

export default async function SharedCard({ searchParams }: { searchParams: SP }) {
  const { d, s } = await searchParams;
  const card = unpackCard(d ?? null, s ?? null);
  return (
    <main className="wrap" style={{ padding: "48px 20px", display: "grid", gap: 20, justifyItems: "center", textAlign: "center" }}>
      <div className="kicker">KUNDLI ROAST</div>
      {card ? (
        <img src={`/api/card?d=${d}&s=${s}&f=square`} alt={`${card.t}: ${card.x}`} width={1080} height={1080}
          style={{ width: "min(100%, 520px)", height: "auto", borderRadius: 20, border: "1px solid var(--line)" }} />
      ) : (
        <p className="lede">This card link isn&apos;t valid.</p>
      )}
      <h1 style={{ fontSize: "clamp(40px, 8vw, 64px)", margin: 0 }}>Get your own <em>roast.</em></h1>
      <Link href="/" className="go" style={{ display: "grid", placeItems: "center", textDecoration: "none", maxWidth: 360 }}>Roast my kundli</Link>
      <p className="fine">For fun, not a prediction.</p>
    </main>
  );
}
