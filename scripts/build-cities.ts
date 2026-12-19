/**
 * Builds data/cities.json: every Indian town of 1,000+ people and world cities of 100,000+,
 * each with its IANA timezone. Source: GeoNames via all-the-cities (CC BY 4.0), timezones via geo-tz (full historical zones).
 * Run: npx tsx scripts/build-cities.ts
 */
import fs from "node:fs";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const cities: any[] = require("all-the-cities");
import { find } from "geo-tz/all";

// GeoNames admin1 codes for India
const IN_STATES: Record<string, string> = {
  "01": "Andaman and Nicobar", "02": "Andhra Pradesh", "03": "Assam", "05": "Chandigarh", "06": "Dadra and Nagar Haveli",
  "07": "Delhi", "09": "Gujarat", "10": "Haryana", "11": "Himachal Pradesh", "12": "Jammu and Kashmir", "13": "Kerala",
  "14": "Lakshadweep", "16": "Maharashtra", "17": "Manipur", "18": "Meghalaya", "19": "Karnataka", "20": "Nagaland",
  "21": "Odisha", "22": "Puducherry", "23": "Punjab", "24": "Rajasthan", "25": "Tamil Nadu", "26": "Tripura",
  "28": "West Bengal", "29": "Sikkim", "30": "Arunachal Pradesh", "31": "Mizoram", "32": "Daman and Diu", "33": "Goa",
  "34": "Bihar", "35": "Madhya Pradesh", "36": "Uttar Pradesh", "37": "Chhattisgarh", "38": "Jharkhand",
  "39": "Uttarakhand", "40": "Telangana", "41": "Ladakh",
};
const COUNTRY = new Intl.DisplayNames(["en"], { type: "region" });
const ascii = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const pick = cities.filter((c) => (c.country === "IN" ? c.population >= 1000 : c.population >= 100000));
const out = pick
  .map((c) => {
    const [lng, lat] = c.loc.coordinates;
    const region = c.country === "IN" ? IN_STATES[c.adminCode] ?? "India" : COUNTRY.of(c.country) ?? c.country;
    return [ascii(c.name), c.country === "IN" ? `${region}, India` : region, +lat.toFixed(4), +lng.toFixed(4), find(lat, lng)[0], c.population];
  })
  .sort((a, b) => (b[5] as number) - (a[5] as number));
fs.mkdirSync("data", { recursive: true });
fs.writeFileSync("data/cities.json", JSON.stringify(out));
console.log(`${out.length} places written`);
