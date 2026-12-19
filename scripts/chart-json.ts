// Reads birth cases as JSON on stdin, prints computed charts as JSON. Used by tests/chart-vs-swisseph.py.
import { computeChart } from "../lib/chart";
let raw = "";
process.stdin.on("data", (d) => (raw += d));
process.stdin.on("end", () => {
  const cases = JSON.parse(raw);
  const out = cases.map((c: any) => {
    const ch = computeChart(c);
    return { lagna: ch.lagna?.longitude ?? null, planets: Object.fromEntries(ch.planets.map((p) => [p.planet, p.longitude])),
             retro: Object.fromEntries(ch.planets.map((p) => [p.planet, p.retrograde])), ayanamsa: ch.ayanamsa, utc: ch.utc };
  });
  process.stdout.write(JSON.stringify(out));
});
