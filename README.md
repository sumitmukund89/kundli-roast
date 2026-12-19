# Kundli Roast

Your birth chart, brutally honest. Enter a birth date, time and place, get your real Vedic chart, then five funny cards to share on Instagram stories and WhatsApp. For fun, not a prediction.

## How it works

| Part | Where | What it does |
| --- | --- | --- |
| Chart engine | `lib/chart.ts` | Sidereal chart with Lahiri ayanamsa: 9 grahas, mean Rahu/Ketu, lagna, nakshatra and pada, whole-sign houses, exalted/debilitated/own sign, retrograde. Built on astronomy-engine (MIT). |
| Birth places | `lib/cities.ts`, `data/cities.json` | 3,466 Indian towns (1,000+ people) and 4,001 world cities (100,000+), each with its historical time zone, so old births (for example India's +6:30 war time, 1942 to 1945) convert correctly. Old names like Bombay, Calcutta and Banaras work. |
| Roast writer | `lib/roast.ts` | Claude writes 5 cards from the chart. Every card passes a topic filter (no health, death, money loss, marriage timing, caste, doshas, looks). Anything missing or unsafe falls back to hand-written cards, so the site works even with no API key. |
| Share cards | `app/api/card` | 1080×1920 story and 1080×1080 square images. Links are signed, so nobody can make a fake card under the site's name. |
| Website | `app/page.tsx`, `app/c` | Form, results, Share (native share sheet on phones), Save, WhatsApp. `/c` is the share page with a preview image. |

**Privacy:** birth details are used for one request to draw the chart and are never stored or logged.

## Accuracy

`tests/chart-vs-swisseph.py` compares the chart with Swiss Ephemeris on 300 random births (1930 to 2030, worldwide). Worst difference: 0.33 arcminutes (Venus), lagna under 0.01 arcminutes, zero sign mismatches. Swiss Ephemeris is only used for this check and is not part of the site.

```bash
pip install pyswisseph
python3 tests/chart-vs-swisseph.py 300
```

## Run it

```bash
npm install
cp .env.example .env.local     # add your Anthropic key and a CARD_SECRET
npm test                       # 14 tests
npm run dev                    # http://localhost:3000
```

Deploy: import the repo in Vercel, add the variables from `.env.example`, deploy.

To rebuild the place list: `npx tsx scripts/build-cities.ts` (needs the dev packages all-the-cities and geo-tz).

## Costs

Hosting fits Vercel's free tier at the start. Each roast is one short Claude call on a small model. `app/api/roast` limits each visitor to 12 roasts per 10 minutes so nobody can run up the bill.

## Credits

Place data: GeoNames (CC BY 4.0) via all-the-cities. Time zones: geo-tz. Fonts: Instrument Serif and Inter (SIL Open Font License).
