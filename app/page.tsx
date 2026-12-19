"use client";
import { useEffect, useRef, useState } from "react";

type Place = { id: number; name: string; region: string };
type Card = { type: string; title: string; text: string; share: { d: string; s: string } };
type Result = { headline: string; moonSignCertain: boolean; summary: { lagna: string | null; moon: string; nakshatra: string; sun: string }; cards: Card[] };

const cardUrl = (c: Card, f: "square" | "story") => `/api/card?d=${c.share.d}&s=${c.share.s}&f=${f}`;
const shareUrl = (c: Card) => `${location.origin}/c?d=${c.share.d}&s=${c.share.s}`;

export default function Home() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [noTime, setNoTime] = useState(false);
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [place, setPlace] = useState<Place | null>(null);
  const [lang, setLang] = useState<"en" | "hinglish">("en");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (place && q === `${place.name}, ${place.region}`) return;
    setPlace(null);
    if (q.trim().length < 2) { setPlaces([]); return; }
    const t = setTimeout(async () => {
      const r = await fetch(`/api/cities?q=${encodeURIComponent(q)}`).then((x) => x.json()).catch(() => ({ places: [] }));
      setPlaces(r.places);
    }, 180);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  function pick(p: Place) { setPlace(p); setQ(`${p.name}, ${p.region}`); setPlaces([]); }

  async function roast(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!date) return setErr("Enter your birth date.");
    if (!noTime && !time) return setErr("Enter your birth time, or tick “I don't know my birth time”.");
    if (!place) return setErr("Start typing your birth place and pick it from the list.");
    setBusy(true);
    try {
      const r = await fetch("/api/roast", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, time: noTime ? null : time, placeId: place.id, lang }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Something went wrong.");
      setRes(j);
      setTimeout(() => top.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function share(c: Card) {
    const url = shareUrl(c);
    try {
      const blob = await fetch(cardUrl(c, "story")).then((r) => r.blob());
      const file = new File([blob], `kundli-roast-${c.type}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: `My kundli roast. Get yours: ${url}` }); return; }
      if (navigator.share) { await navigator.share({ url, text: "My kundli roast" }); return; }
      await navigator.clipboard.writeText(url);
      alert("Link copied. Paste it anywhere.");
    } catch { /* the person closed the share sheet */ }
  }

  return (
    <main>
      <section className="hero">
        <div className="wrap">
          <div className="kicker">KUNDLI ROAST</div>
          <h1>Your birth chart, <em>brutally honest.</em></h1>
          <p className="lede">Enter your birth details. We read your real Vedic chart, then roast it. Five cards, ready for your story.</p>

          {!res && (
            <form className="panel" onSubmit={roast}>
              <div className="row2">
                <div className="field">
                  <label htmlFor="d">Birth date</label>
                  <input id="d" className="input" type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="t">Birth time</label>
                  <input id="t" className="input" type="time" value={time} disabled={noTime} onChange={(e) => setTime(e.target.value)} />
                </div>
              </div>
              <label className="check" style={{ marginTop: -8, marginBottom: 12 }}>
                <input type="checkbox" checked={noTime} onChange={(e) => setNoTime(e.target.checked)} /> I don&apos;t know my birth time
              </label>
              <div className="field">
                <label htmlFor="p">Birth place</label>
                <input id="p" className="input" placeholder="Start typing, e.g. Lucknow" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
                {places.length > 0 && !place && (
                  <div className="menu" role="listbox">
                    {places.map((p) => (
                      <button type="button" key={p.id} onClick={() => pick(p)} role="option" aria-selected={false}>
                        {p.name}<span>{p.region}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="field">
                <span className="lbl">Roast language</span>
                <div className="seg" role="group" aria-label="Roast language">
                  <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
                  <button type="button" aria-pressed={lang === "hinglish"} onClick={() => setLang("hinglish")}>Hinglish</button>
                </div>
              </div>
              <button className="go" disabled={busy}>{busy ? "Reading your stars…" : "Roast my kundli"}</button>
              {err && <p className="err" role="alert">{err}</p>}
              <p className="fine">We use your birth details once to draw your chart, then forget them. Nothing is saved.</p>
            </form>
          )}
        </div>
      </section>

      {res && (
        <section className="wrap result" ref={top}>
          <div className="kicker">YOUR CHART</div>
          <h2>{res.summary.lagna ? `${res.summary.lagna} rising, ${res.summary.moon} moon` : `${res.summary.moon} moon`}</h2>
          <div className="chips">
            {res.summary.lagna && <span>Lagna <b>{res.summary.lagna}</b></span>}
            <span>Moon <b>{res.summary.moon}</b>{res.moonSignCertain ? "" : " (approx.)"}</span>
            <span>Nakshatra <b>{res.summary.nakshatra}</b></span>
            <span>Sun <b>{res.summary.sun}</b></span>
          </div>
          <div className="grid">
            {res.cards.map((c) => (
              <article className="card" key={c.type}>
                <img src={cardUrl(c, "square")} alt={`${c.title}: ${c.text}`} loading="lazy" width={1080} height={1080} />
                <div className="actions">
                  <button className="btn pri" onClick={() => share(c)}>Share</button>
                  <a className="btn" href={cardUrl(c, "story")} download={`kundli-roast-${c.type}.png`}>Save</a>
                  <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(`My kundli roast: ${shareUrl(c)}`)}`} target="_blank" rel="noreferrer">WhatsApp</a>
                </div>
              </article>
            ))}
          </div>
          <button className="again" onClick={() => { setRes(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Roast someone else</button>
        </section>
      )}

      <footer className="wrap foot">
        Kundli Roast is for fun, not a prediction or advice. Charts use the sidereal zodiac with Lahiri ayanamsa. Place data from GeoNames (CC BY 4.0).
      </footer>
    </main>
  );
}
