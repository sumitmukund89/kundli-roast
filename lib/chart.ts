/**
 * Vedic (sidereal, Lahiri) birth chart: planets, Rahu/Ketu, lagna, nakshatras, whole-sign houses.
 * Built on astronomy-engine (MIT). Checked against Swiss Ephemeris in tests/chart-vs-swisseph.py.
 */
import * as A from "astronomy-engine";
import { DateTime } from "luxon";

export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"] as const;
export const RASHIS = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena"] as const;
export const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha",
  "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
] as const;
export const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"] as const;
export type Planet = (typeof PLANETS)[number];

// Sign index (0 = Aries) where each planet is exalted / debilitated.
const EXALTED: Partial<Record<Planet, number>> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const DEBILITATED: Partial<Record<Planet, number>> = { Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0 };
export const SIGN_LORD: Planet[] = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];

export type BirthInput = {
  year: number; month: number; day: number;
  hour?: number | null; minute?: number | null; // omit when the birth time is unknown
  lat: number; lng: number; tz: string;          // IANA zone, e.g. Asia/Kolkata
};

export type Placement = {
  planet: Planet; longitude: number; sign: number; signName: string; rashi: string;
  degree: number; nakshatra: string; pada: number; house: number | null;
  dignity: "exalted" | "debilitated" | "own sign" | null; retrograde: boolean;
};

export type Chart = {
  utc: string; timeKnown: boolean;
  ayanamsa: number;
  lagna: { longitude: number; sign: number; signName: string; rashi: string; nakshatra: string } | null;
  planets: Placement[];
  moonSignCertain: boolean; // false when the time is unknown and the Moon changes sign that day
};

const norm = (x: number) => ((x % 360) + 360) % 360;
const rad = Math.PI / 180;

/** Lahiri ayanamsa as Swiss Ephemeris defines it (SE_SIDM_LAHIRI), mean value, in degrees. */
export function lahiriMean(jdTT: number): number {
  const T = (jdTT - 2451545.0) / 36525;
  const T0 = (2435553.5 - 2451545.0) / 36525; // 1956-03-21, the Lahiri reference epoch
  // General precession in longitude, IAU 2006 (arcseconds)
  const pA = (t: number) => 5028.796195 * t + 1.1054348 * t ** 2 + 0.00007964 * t ** 3 - 0.000023857 * t ** 4;
  return 23.245524743 + (pA(T) - pA(T0)) / 3600;
}

function tropicalOfDate(body: A.Body, time: A.AstroTime): number {
  if (body === A.Body.Moon) return A.EclipticGeoMoon(time).lon;
  if (body === A.Body.Sun) return A.SunPosition(time).elon;
  const v = A.GeoVector(body, time, true);
  const ect = A.RotateVector(A.Rotation_EQJ_ECT(time), v);
  return A.SphereFromVector(ect).lon;
}

const BODY: Record<Exclude<Planet, "Rahu" | "Ketu">, A.Body> = {
  Sun: A.Body.Sun, Moon: A.Body.Moon, Mars: A.Body.Mars, Mercury: A.Body.Mercury,
  Jupiter: A.Body.Jupiter, Venus: A.Body.Venus, Saturn: A.Body.Saturn,
};

/** Mean lunar node (Rahu), tropical of date, degrees. */
function meanNode(jdTT: number): number {
  const T = (jdTT - 2451545.0) / 36525;
  return norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T ** 2 + T ** 3 / 467441 - T ** 4 / 60616000);
}

function siderealAt(time: A.AstroTime) {
  const jdTT = time.tt + 2451545.0;
  const tilt = A.e_tilt(time);
  const ayan = lahiriMean(jdTT) + tilt.dpsi / 3600; // true ayanamsa: mean + nutation in longitude
  const lon: Record<Planet, number> = {} as Record<Planet, number>;
  for (const p of Object.keys(BODY) as (keyof typeof BODY)[]) lon[p] = norm(tropicalOfDate(BODY[p], time) - ayan);
  // Mean node is referred to the mean equinox, so subtract the mean ayanamsa
  lon.Rahu = norm(meanNode(jdTT) - lahiriMean(jdTT));
  lon.Ketu = norm(lon.Rahu + 180);
  return { lon, ayan, tilt };
}

function ascendant(time: A.AstroTime, lat: number, lng: number, oblDeg: number): number {
  const ramc = norm(A.SiderealTime(time) * 15 + lng) * rad;
  const eps = oblDeg * rad, phi = lat * rad;
  const asc = Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps)));
  return norm(asc / rad);
}

const nak = (lon: number) => {
  const span = 360 / 27, i = Math.floor(lon / span);
  return { name: NAKSHATRAS[i], pada: Math.floor((lon - i * span) / (span / 4)) + 1 };
};

/** Converts the local birth moment to UTC, using the zone's historical offsets. */
export function toUtc(b: BirthInput): Date {
  const timeKnown = b.hour != null && b.minute != null;
  const dt = DateTime.fromObject(
    { year: b.year, month: b.month, day: b.day, hour: timeKnown ? b.hour! : 12, minute: timeKnown ? b.minute! : 0 },
    { zone: b.tz },
  );
  if (!dt.isValid) throw new Error(`Invalid date or timezone: ${dt.invalidExplanation ?? ""}`);
  return dt.toJSDate();
}

export function computeChart(b: BirthInput): Chart {
  const timeKnown = b.hour != null && b.minute != null;
  const utc = toUtc(b);
  const time = A.MakeTime(utc);
  const { lon, ayan, tilt } = siderealAt(time);

  let lagna: Chart["lagna"] = null;
  if (timeKnown) {
    const asc = norm(ascendant(time, b.lat, b.lng, tilt.tobl) - ayan);
    const s = Math.floor(asc / 30);
    lagna = { longitude: asc, sign: s, signName: SIGNS[s], rashi: RASHIS[s], nakshatra: nak(asc).name };
  }

  // Retrograde: longitude decreasing over the next 12 hours (nodes are always retrograde).
  const later = siderealAt(A.MakeTime(new Date(utc.getTime() + 12 * 3600e3))).lon;
  const planets: Placement[] = PLANETS.map((p) => {
    const l = lon[p], s = Math.floor(l / 30), n = nak(l);
    const delta = ((later[p] - l + 540) % 360) - 180;
    const dignity = EXALTED[p] === s ? "exalted" : DEBILITATED[p] === s ? "debilitated" : SIGN_LORD[s] === p ? "own sign" : null;
    return {
      planet: p, longitude: l, sign: s, signName: SIGNS[s], rashi: RASHIS[s], degree: l - s * 30,
      nakshatra: n.name, pada: n.pada, house: lagna ? ((s - lagna.sign + 12) % 12) + 1 : null,
      dignity, retrograde: p === "Rahu" || p === "Ketu" ? true : p === "Sun" || p === "Moon" ? false : delta < 0,
    };
  });

  let moonSignCertain = true;
  if (!timeKnown) {
    const start = toUtc({ ...b, hour: 0, minute: 0 }), end = toUtc({ ...b, hour: 23, minute: 59 });
    const m0 = Math.floor(siderealAt(A.MakeTime(start)).lon.Moon / 30), m1 = Math.floor(siderealAt(A.MakeTime(end)).lon.Moon / 30);
    moonSignCertain = m0 === m1;
  }

  return { utc: utc.toISOString(), timeKnown, ayanamsa: ayan, lagna, planets, moonSignCertain };
}

/** Short facts for the roast writer. */
export function chartFacts(c: Chart): string[] {
  const p = (name: Planet) => c.planets.find((x) => x.planet === name)!;
  const facts: string[] = [];
  if (c.lagna) facts.push(`Lagna (ascendant): ${c.lagna.signName} (${c.lagna.rashi}), ruled by ${SIGN_LORD[c.lagna.sign]}`);
  const moon = p("Moon");
  facts.push(`Moon sign (rashi): ${moon.signName} (${moon.rashi})${c.moonSignCertain ? "" : " (uncertain: birth time unknown)"}`);
  facts.push(`Birth nakshatra: ${moon.nakshatra}, pada ${moon.pada}`);
  facts.push(`Sun sign (sidereal): ${p("Sun").signName}`);
  for (const x of c.planets) {
    const bits = [`${x.planet} in ${x.signName}`];
    if (x.house) bits.push(`house ${x.house}`);
    if (x.dignity) bits.push(x.dignity);
    if (x.retrograde && x.planet !== "Rahu" && x.planet !== "Ketu") bits.push("retrograde");
    facts.push(bits.join(", "));
  }
  return facts;
}
