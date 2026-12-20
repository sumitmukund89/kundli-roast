/**
 * Turns a chart into five funny, safe, shareable cards.
 * Claude writes them; every card passes a topic filter; a hand-written fallback is used if anything fails.
 */
import type { Chart } from "./chart";
import { chartFacts, SIGNS } from "./chart";

export type CardType = "linkedin" | "flags" | "year" | "cricket" | "superpower";
export type Card = { type: CardType; title: string; text: string };
export type Lang = "en" | "hinglish";

export const CARD_TITLES: Record<CardType, string> = {
  linkedin: "Your kundli as a LinkedIn post",
  flags: "Your green flag and red flag",
  year: "Your 2027 in one line",
  cricket: "Your role in the gully cricket team",
  superpower: "Your desi superpower",
};
const ORDER: CardType[] = ["linkedin", "flags", "year", "cricket", "superpower"];

/** Topics the roast must never touch. Matching cards are replaced by the fallback. */
const BANNED = [
  /\b(die|dies|died|death|dead|dying|kill|murder|suicide)\b/i,
  /\b(cancer|disease|illness|sick|hospital|surgery|accident|injur\w*)\b/i,
  /\b(divorce|widow\w*|breakup|cheat\w*|affair)\b/i,
  /\b(caste|dowry|manglik|dosha|curse[ds]?|black magic)\b/i,
  /\b(loss|lose|losing|bankrupt\w*|debt|poverty|poor)\b/i,
  /\b(fat|ugly|stupid|dumb|idiot)\b/i,
];
// "Cancer" with a capital C is the zodiac sign (Karka), not the illness.
export const isSafe = (s: string) => { const t = s.replace(/\bCancer\b/g, "Karka"); return !BANNED.some((r) => r.test(t)); };

// One playful trait per sign, used by the fallback cards. Written for this app.
const TRAIT: Record<string, { vibe: string; flag: string; red: string; role: string; power: string }> = {
  Aries: { vibe: "starts three projects before breakfast", flag: "Fearless first mover", red: "Replies 'k' and means war", role: "Opener who wants to hit the first ball for six", power: "Can overtake an auto in a traffic jam on foot" },
  Taurus: { vibe: "has strong opinions about the right kind of chai", flag: "Loyal till the last samosa", red: "Will not share the last samosa", role: "Wicketkeeper who never moves but never misses", power: "Can nap through a baraat" },
  Gemini: { vibe: "is in 14 WhatsApp groups and active in all of them", flag: "Can talk to anyone about anything", red: "Has 37 unread voice notes, all theirs", role: "Commentator who also somehow bowls", power: "Can hold two phone calls and a family argument at once" },
  Cancer: { vibe: "has saved every birthday card since 2009", flag: "Remembers your mother's name and your dog's", red: "Brings up something you said in 2016", role: "Twelfth man who carries everyone's water and feelings", power: "Can tell from one 'hmm' that something is wrong" },
  Leo: { vibe: "has a ring light and is not afraid to use it", flag: "Hypes friends like a stadium crowd", red: "Needs a standing ovation for making Maggi", role: "Captain, obviously, whether picked or not", power: "Can make any group photo about themselves" },
  Virgo: { vibe: "has a spreadsheet for the spreadsheet", flag: "Will fix your CV at midnight", red: "Corrects grammar in the family WhatsApp group", role: "Scorer who finds the umpire's mistakes", power: "Can spot a typo from across the room" },
  Libra: { vibe: "has spent 40 minutes choosing a restaurant", flag: "Peacemaker of every family group", red: "Says 'kuch bhi' and then rejects everything", role: "Umpire everyone trusts and nobody thanks", power: "Can make Chachaji and Mamaji agree for five minutes" },
  Scorpio: { vibe: "has read your last seen and drawn conclusions", flag: "Will go to war for their people", red: "Remembers who didn't like their story", role: "Fast bowler who stares more than bowls", power: "Can find anyone's Instagram in under a minute" },
  Sagittarius: { vibe: "has booked a Goa trip that will never happen", flag: "Turns any Tuesday into a plan", red: "Says 'five minutes away' from home", role: "Fielder who chases the ball into the next colony", power: "Can make friends at a toll booth" },
  Capricorn: { vibe: "had a five-year plan at age nine", flag: "Shows up early with a power bank", red: "Answers 'how are you' with a quarterly update", role: "Number 3 batter who blocks for two hours and wins", power: "Can bargain at a fixed-price store" },
  Aquarius: { vibe: "has a theory about everything, including this app", flag: "Weird in the best way", red: "Leaves the group chat to 'find themselves'", role: "Coach with a strategy nobody understands", power: "Can explain crypto at a wedding and not get bored" },
  Pisces: { vibe: "has cried at a Kurkure ad", flag: "Feels everything for everyone", red: "Gets lost on the way to the washroom", role: "Spinner who bowls from the heart", power: "Can fall asleep and dream an entire web series" },
};

export function fallbackCards(chart: Chart, lang: Lang = "en"): Card[] {
  const moon = chart.planets.find((p) => p.planet === "Moon")!;
  const sun = chart.planets.find((p) => p.planet === "Sun")!;
  const rising = chart.lagna ? chart.lagna.signName : sun.signName;
  const label = chart.lagna ? `${rising} rising` : `${rising} sun`; // without a birth time there is no lagna
  const m = TRAIT[moon.signName], r = TRAIT[rising];
  const hi = lang === "hinglish";
  const text: Record<CardType, string> = {
    linkedin: hi
      ? `Excited to share: main ${label} hoon. Matlab? Main woh insaan hoon who ${r.vibe}. Aur ${moon.signName} moon ka bonus: ${m.vibe}. #Blessed #Kundli`
      : `Thrilled to announce that I am a ${label} who ${r.vibe}. Grateful to my ${moon.signName} moon, which ${m.vibe}. Open to opportunities. #Blessed #Kundli`,
    flags: `Green flag: ${m.flag}.\nRed flag: ${m.red}.`,
    year: hi ? `2027: ${moon.nakshatra} wali energy, ${r.vibe}, bas thoda zyada.` : `2027: peak ${moon.nakshatra} energy. Same ${rising} you, just with better Wi-Fi.`,
    cricket: r.role + ".",
    superpower: m.power + ".",
  };
  return ORDER.map((t) => ({ type: t, title: CARD_TITLES[t], text: text[t] }));
}

export function buildPrompt(chart: Chart, lang: Lang) {
  const system = `You write "Kundli Roast": short, funny, warm roasts based on a person's Vedic birth chart, made to be shared on Instagram stories and WhatsApp. It is entertainment, not prediction.

Rules, all strict:
- Tease gently, like a witty friend, never cruel. The person should laugh and want to share it.
- Use the chart facts given (lagna, moon sign, nakshatra, notable placements). Mention at least one real placement per card so it feels personal.
- Never mention or hint at: health, illness, death, accidents, money loss or debt, marriage timing, divorce or breakups, caste, religion, manglik or doshas, curses, remedies, appearance or weight, intelligence. No predictions of anything bad.
- Indian everyday humour: chai, traffic, family WhatsApp groups, aunties, cricket, office life, weddings, Mumbai locals. No celebrities or real people.
- ${lang === "hinglish" ? "Write in natural Hinglish (Hindi in Roman letters mixed with English), the way friends text." : "Write in English. A Hindi word here and there is fine."}
- Each card: 1 to 3 short sentences, at most 220 characters. No hashtags except in the LinkedIn card (max 2). No emoji.

Return only JSON, exactly: {"cards":[{"type":"linkedin","text":"..."},{"type":"flags","text":"Green flag: ...\\nRed flag: ..."},{"type":"year","text":"..."},{"type":"cricket","text":"..."},{"type":"superpower","text":"..."}]}

Card meanings:
- linkedin: their chart written as a smug LinkedIn announcement post.
- flags: one green flag and one red flag, from the moon sign and nakshatra.
- year: their 2027 in one funny, harmless line.
- cricket: which role they'd play in a gully cricket team, and why.
- superpower: one oddly specific desi superpower.`;
  const user = `Chart facts:\n${chartFacts(chart).map((f) => "- " + f).join("\n")}${chart.timeKnown ? "" : "\n(Birth time unknown: don't mention lagna or houses.)"}${lang === "hinglish" ? "\n\nWrite every card in Hinglish: Hindi words in Roman letters mixed with English, like \"Bhai, tera Saturn toh full corporate mode mein hai\". Not plain English." : ""}`;
  return { system, user };
}

export function parseCards(raw: string): Partial<Record<CardType, string>> {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return {};
  try {
    const j = JSON.parse(m[0]);
    const out: Partial<Record<CardType, string>> = {};
    for (const c of j.cards ?? []) {
      if (ORDER.includes(c.type) && typeof c.text === "string") out[c.type as CardType] = c.text.trim().slice(0, 300);
    }
    return out;
  } catch {
    return {};
  }
}

type Client = { messages: { create: (args: any) => Promise<{ content: { type: string; text?: string }[] }> } };

/** Claude writes the cards; anything missing or unsafe falls back to the hand-written version. */
export async function writeRoast(chart: Chart, lang: Lang, client: Client | null, model: string): Promise<{ cards: Card[]; source: "claude" | "fallback" }> {
  const fb = fallbackCards(chart, lang);
  if (!client) return { cards: fb, source: "fallback" };
  try {
    const { system, user } = buildPrompt(chart, lang);
    const res = await client.messages.create({ model, max_tokens: 2000, system, messages: [{ role: "user", content: user }] });
    const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const got = parseCards(text);
    if (!Object.keys(got).length) console.warn("roast: Claude reply had no usable cards", JSON.stringify({ stop: (res as any).stop_reason, blocks: res.content.map((b) => b.type), len: text.length, starts: text.slice(0, 12) }));
    let used = 0;
    const cards = fb.map((c) => {
      const t = got[c.type];
      if (t && isSafe(t) && t.length <= 300) { used++; return { ...c, text: t }; }
      return c;
    });
    return { cards, source: used ? "claude" : "fallback" };
  } catch (e: any) {
    // Log only the error type, never the chart or birth details.
    console.warn("roast: Claude call failed", e?.status ?? "", e?.error?.error?.type ?? e?.name ?? "", String(e?.error?.error?.message ?? e?.message ?? "").slice(0, 200));
    return { cards: fb, source: "fallback" };
  }
}

export const headline = (c: Chart) => {
  const moon = c.planets.find((p) => p.planet === "Moon")!;
  return [c.lagna ? `${c.lagna.signName} rising` : null, `${moon.signName} moon`, moon.nakshatra].filter(Boolean).join(" · ");
};
export { SIGNS };
