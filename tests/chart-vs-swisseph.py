"""Accuracy check: compares lib/chart.ts with Swiss Ephemeris (Lahiri, mean node, sidereal) on random births.
Run: python3 tests/chart-vs-swisseph.py   (needs: pip install pyswisseph; Swiss Ephemeris is only used here, never shipped)"""
import json, random, subprocess, sys
import swisseph as swe

random.seed(7)
swe.set_sid_mode(swe.SIDM_LAHIRI)
BODIES = {"Sun": swe.SUN, "Moon": swe.MOON, "Mars": swe.MARS, "Mercury": swe.MERCURY,
          "Jupiter": swe.JUPITER, "Venus": swe.VENUS, "Saturn": swe.SATURN, "Rahu": swe.MEAN_NODE}
N = int(sys.argv[1]) if len(sys.argv) > 1 else 300

cases = []
for _ in range(N):
    y = random.randint(1930, 2030)
    cases.append({"year": y, "month": random.randint(1, 12), "day": random.randint(1, 28),
                  "hour": random.randint(0, 23), "minute": random.randint(0, 59),
                  "lat": round(random.uniform(-50, 60), 3), "lng": round(random.uniform(-170, 170), 3), "tz": "UTC"})

res = subprocess.run(["npx", "tsx", "scripts/chart-json.ts"], input=json.dumps(cases), capture_output=True, text=True, check=True)
ours = json.loads(res.stdout)

def diff(a, b):
    return abs((a - b + 180) % 360 - 180)

worst = {k: 0.0 for k in list(BODIES) + ["Ketu", "Lagna"]}
sign_mismatch = 0
retro_mismatch = 0
for c, o in zip(cases, ours):
    jd = swe.julday(c["year"], c["month"], c["day"], c["hour"] + c["minute"] / 60)
    for name, b in BODIES.items():
        xx, _ = swe.calc_ut(jd, b, swe.FLG_SIDEREAL | swe.FLG_SPEED)
        d = diff(o["planets"][name], xx[0])
        worst[name] = max(worst[name], d)
        if int(o["planets"][name] // 30) != int(xx[0] // 30):
            sign_mismatch += 1
        if name not in ("Sun", "Moon", "Rahu") and (xx[3] < 0) != o["retro"][name] and abs(xx[3]) > 0.01:
            retro_mismatch += 1
        if name == "Rahu":
            worst["Ketu"] = max(worst["Ketu"], diff(o["planets"]["Ketu"], (xx[0] + 180) % 360))
    if abs(c["lat"]) < 60:
        _, ascmc = swe.houses_ex(jd, c["lat"], c["lng"], b"W", swe.FLG_SIDEREAL)
        worst["Lagna"] = max(worst["Lagna"], diff(o["lagna"], ascmc[0]))

print(f"{N} random births, worst difference from Swiss Ephemeris (degrees):")
for k, v in worst.items():
    print(f"  {k:8s} {v:.4f}  ({v * 60:.2f} arcmin)")
print("sign mismatches:", sign_mismatch, "| retrograde mismatches:", retro_mismatch)
ok = all(v < 0.05 for v in worst.values())
print("PASS" if ok else "FAIL")
sys.exit(0 if ok else 1)
