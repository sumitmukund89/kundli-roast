/** Birth place search over data/cities.json (built by scripts/build-cities.ts). Server-side only. */
import data from "../data/cities.json";

type Row = [name: string, region: string, lat: number, lng: number, tz: string, pop: number];
const ROWS = data as unknown as Row[];

// Old and alternate names people still type
const ALIASES: Record<string, string> = {
  bombay: "mumbai", calcutta: "kolkata", madras: "chennai", bangalore: "bengaluru", gurugram: "gurgaon",
  benares: "varanasi", banaras: "varanasi", kashi: "varanasi", prayagraj: "allahabad", poona: "pune",
  baroda: "vadodara", trivandrum: "thiruvananthapuram", kochi: "cochin", mysuru: "mysore", mangaluru: "mangalore",
  belagavi: "belgaum", kalaburagi: "gulbarga", shimoga: "shivamogga", pondicherry: "puducherry", orissa: "odisha",
  cawnpore: "kanpur", simla: "shimla", "new york": "new york city", nyc: "new york city", dehradun: "dehra dun",
};

export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const FOLDED = ROWS.map((r) => fold(r[0]));

export type Place = { id: number; name: string; region: string; lat: number; lng: number; tz: string };

export function getPlace(id: number): Place | null {
  const r = ROWS[id];
  return r ? { id, name: r[0], region: r[1], lat: r[2], lng: r[3], tz: r[4] } : null;
}

/** Best matches for what the person typed: exact name, then names starting with it, then any word starting with it. Bigger places first. */
export function searchPlaces(q: string, limit = 8): Place[] {
  let f = fold(q);
  if (f.length < 2) return [];
  f = ALIASES[f] ?? f;
  const exact: number[] = [], prefix: number[] = [], word: number[] = [];
  for (let i = 0; i < FOLDED.length; i++) {
    const n = FOLDED[i];
    if (n === f) exact.push(i);
    else if (n.startsWith(f)) prefix.push(i);
    else if (n.includes(" " + f)) word.push(i);
    if (exact.length + prefix.length >= limit * 3) break; // rows are sorted by population already
  }
  return [...exact, ...prefix, ...word].slice(0, limit).map((i) => getPlace(i)!);
}
