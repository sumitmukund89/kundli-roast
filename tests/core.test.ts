import { test } from "node:test";
import assert from "node:assert/strict";
import { computeChart, toUtc, SIGNS } from "../lib/chart";
import { searchPlaces, getPlace } from "../lib/cities";
import { CARD_TITLES, buildPrompt, fallbackCards, headline, isSafe, parseCards, writeRoast } from "../lib/roast";

// A public reference chart: 1 Jan 2000, 12:00 in New Delhi. Sidereal Sun is in Sagittarius (about 16 deg).
const DELHI = { year: 2000, month: 1, day: 1, hour: 12, minute: 0, lat: 28.6139, lng: 77.209, tz: "Asia/Kolkata" };

test("chart: sidereal Sun and ayanamsa for a known date", () => {
  const c = computeChart(DELHI);
  const sun = c.planets.find((p) => p.planet === "Sun")!;
  assert.equal(sun.signName, "Sagittarius");
  assert.ok(sun.degree > 15 && sun.degree < 17, `Sun degree ${sun.degree}`);
  assert.ok(c.ayanamsa > 23.85 && c.ayanamsa < 23.87, `ayanamsa ${c.ayanamsa}`); // Lahiri ~23.86 deg in 2000
  assert.equal(c.planets.length, 9);
  assert.ok(c.lagna);
});

test("chart: Rahu and Ketu are opposite and always retrograde", () => {
  const c = computeChart(DELHI);
  const r = c.planets.find((p) => p.planet === "Rahu")!, k = c.planets.find((p) => p.planet === "Ketu")!;
  assert.equal(Math.round(((k.longitude - r.longitude + 360) % 360) * 1000) / 1000, 180);
  assert.ok(r.retrograde && k.retrograde);
});

test("chart: houses count from the lagna sign", () => {
  const c = computeChart(DELHI);
  for (const p of c.planets) assert.equal(p.house, ((p.sign - c.lagna!.sign + 12) % 12) + 1);
});

test("chart: unknown birth time gives no lagna or houses", () => {
  const c = computeChart({ ...DELHI, hour: null, minute: null });
  assert.equal(c.lagna, null);
  assert.ok(c.planets.every((p) => p.house === null));
  assert.equal(c.timeKnown, false);
});

test("time zones: India's historical offsets", () => {
  const at = (y: number) => toUtc({ ...DELHI, year: y, month: 6, day: 1 }).toISOString();
  assert.equal(at(1943), "1943-06-01T05:30:00.000Z"); // war time, IST + 1 hour
  assert.equal(at(1990), "1990-06-01T06:30:00.000Z");
});

test("time zones: invalid input is rejected", () => {
  assert.throws(() => computeChart({ ...DELHI, tz: "Mars/Olympus" }));
});

test("places: search by name, old name and diacritics", () => {
  assert.equal(searchPlaces("Lucknow")[0].region, "Uttar Pradesh, India");
  assert.equal(searchPlaces("bombay")[0].name, "Mumbai");
  assert.equal(searchPlaces("calcutta")[0].name, "Kolkata");
  assert.equal(searchPlaces("surat")[0].name, "Surat");
  assert.ok(searchPlaces("gore").some((p) => p.name === "Goregaon"));
  assert.deepEqual(searchPlaces("a"), []);
  const p = searchPlaces("Kathmandu")[0];
  assert.equal(getPlace(p.id)!.tz, "Asia/Kathmandu");
});

test("roast: filter blocks banned topics", () => {
  for (const bad of ["You will die rich", "A big loss in March", "Your manglik dosha", "Divorce vibes", "hospital visit", "caste ka scene"])
    assert.equal(isSafe(bad), false, bad);
  assert.ok(isSafe("You will find parking in Bandra on the first try."));
  assert.ok(isSafe("A Cancer moon with feelings"));
  assert.equal(isSafe("fighting cancer"), false);
});

test("roast: every fallback card for every moon and rising sign is safe and short", () => {
  const base = computeChart(DELHI);
  for (const s of SIGNS.keys())
    for (const lang of ["en", "hinglish"] as const) {
      const c = { ...base, lagna: { ...base.lagna!, sign: s, signName: SIGNS[s] },
                  planets: base.planets.map((p) => (p.planet === "Moon" ? { ...p, signName: SIGNS[s] } : p)) };
      for (const card of fallbackCards(c, lang)) {
        assert.ok(isSafe(card.text), card.text);
        assert.ok(card.text.length <= 300, card.text);
      }
    }
});

test("roast: without a birth time the fallback never claims a rising sign", () => {
  const c = computeChart({ ...DELHI, hour: null, minute: null });
  for (const lang of ["en", "hinglish"] as const) assert.ok(fallbackCards(c, lang).every((x) => !/rising/.test(x.text)));
  assert.ok(!/rising/.test(headline(c)));
});

test("roast: parses Claude's JSON, with or without code fences", () => {
  const j = '{"cards":[{"type":"linkedin","text":"Hello"},{"type":"nope","text":"x"}]}';
  assert.deepEqual(parseCards(j), { linkedin: "Hello" });
  assert.deepEqual(parseCards("```json\n" + j + "\n```"), { linkedin: "Hello" });
  assert.deepEqual(parseCards("sorry, no"), {});
});

test("roast: unsafe or missing Claude cards are replaced, safe ones kept", async () => {
  const c = computeChart(DELHI);
  const client = { messages: { create: async () => ({ content: [{ type: "text", text: JSON.stringify({ cards: [
    { type: "linkedin", text: "Proud Libra rising. Chose a restaurant in 40 minutes." },
    { type: "year", text: "2027 brings a huge loss." },
  ] }) }] }) } };
  const { cards, source } = await writeRoast(c, "en", client, "test");
  assert.equal(source, "claude");
  assert.equal(cards.length, 5);
  assert.equal(cards[0].text, "Proud Libra rising. Chose a restaurant in 40 minutes.");
  assert.notEqual(cards.find((x) => x.type === "year")!.text, "2027 brings a huge loss.");
  assert.ok(cards.every((x) => x.title === CARD_TITLES[x.type]));
});

test("roast: works with no API key and when the API fails", async () => {
  const c = computeChart(DELHI);
  assert.equal((await writeRoast(c, "en", null, "m")).source, "fallback");
  const broken = { messages: { create: async () => { throw new Error("down"); } } };
  assert.equal((await writeRoast(c, "en", broken, "m")).cards.length, 5);
});

test("roast: prompt carries the chart and the safety rules", () => {
  const { system, user } = buildPrompt(computeChart(DELHI), "hinglish");
  assert.match(system, /Never mention or hint at: health/);
  assert.match(system, /Hinglish/);
  assert.match(user, /Moon sign/);
  assert.match(headline(computeChart(DELHI)), / moon · /);
});
