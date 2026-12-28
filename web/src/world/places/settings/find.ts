/**
 * FINDING A SETTING BY WHATEVER WORD SOMEBODY HAS FOR IT: its name here, what the old page called it, the words the
 * catalogue knows, and a few of our own for what is no setting. Every word typed must be found somewhere in a line, so
 * two words find fewer things than one. Figures are left out: "stop loss 8%" is about the stop loss.
 */
import { buildProposal, SETTINGS_CATALOG, understandSettingsText, type CatalogEntry } from "@merrymen/core";
import type { ArtName } from "../../kit";
import type { Speak } from "./figures";
import { LINE_IDS, LINES, lineHref, lineOf, ropeOf, type Line, type LineId, type ThingId } from "./table";
import type { Word } from "./words";

/** What is kept elsewhere and looked for here. */
export const ELSEWHERE = {
  putin: { art: "chest", href: "/deposit", words: "deposit add money fund top up put in" }, takeout: { art: "sack", href: "/withdraw", words: "withdraw send money cash out take out transfer close" },
  renew: { art: "lantern", href: "/grant", words: "renew permission signature re-sign resign expiry expires key days sign again" }, limits: { art: "belt", href: "/limits", words: "limits per trade daily limit cap most loss breaker drawdown" },
  stop: { art: "rope", href: "/home#stop", words: "stop pause halt kill switch emergency freeze end quit trading now", first: "stop pause kill switch" }, wallets: { art: "key", href: "/profile", words: "wallets old wallet recovery key recover export private key account profile energy" }, ledger: { art: "note", href: "/home#trades", words: "trades history ledger download my trades records" },
} as const satisfies Record<string, { art: ArtName; href: string; words: string; /** Whoever types one of these finds it before any setting. */ first?: string }>;
export type ElseId = keyof typeof ELSEWHERE;

/** Words for lines whose keys the catalogue does not hold, or that people call otherwise. */
const EXTRA: Partial<Record<LineId, string>> = {
  size: "each time at a time amount per buy order size", level: "risk level risky careful cautious balanced bold aggressive",  look: "face avatar character hair hat glasses skin eyes clothes coat outfit wardrobe friend fox owl wings", picture: "photo picture image avatar banner profile picture upload", book: "public private privacy holdings dollars hide show see seen sees amounts", real: "live trading real money paper on off switch gate", signed: "limits caps permission per trade daily limit",
  assets: "crypto memecoins equities", token: "custom token contract address add coin", hunt: "trencher memecoins gems snipe", apps: "claude chatgpt gemini mcp assistant connected apps revoke disconnect token", connect: "claude chatgpt cursor codex mcp connector connect assistant", downloads: "export download csv file alerts webhook",
  telegram: "bot botfather token telegram link code", every: "pings trade messages notifications how often", notify: "notifications alerts messages pings mute", digest: "daily report summary hour time utc", xposting: "twitter tweet tweets post posting x", xproof: "prove verify x twitter name claim",
  orders: "brief standing instructions always remember preferences prompt", ai: "llm brain provider groq anthropic openai claude gpt", aikey: "api key groq anthropic openai", model: "model gpt llama claude", holder: "merrymen tokens holder merry circle tier wallet energy linked", sound: "sound sounds volume mute noise audio", calm: "motion animation still reduce movement",
  language: "language english español espanol français francais português portugues deutsch русский tiếng việt ไทย 中文 日本語 한국어 translate", tour: "tour help tutorial guide show me around", perps: "perps perpetual leverage futures long short", solana: "solana sol jupiter", signin: "sign in login email account wallet owner", leave: "sign out log out logout disconnect leave",
  practice: "paper practice simulated pretend demo test money", practicemoney: "paper balance practice pretend money", selftest: "test path self test try real transaction check", venue: "uniswap rialto venue swap", chats: "allowlist chat id allowed chats who may tell you what to do command", xvoice: "voice tone style dry", computer: "pc control screenshots shell remote computer agent mode",
};
/** What is meant by a word that several lines know: whoever types "claude" wants to let it talk to him. */
const MEANT: Partial<Record<LineId, string>> = { connect: "claude chatgpt gemini cursor codex", loss: "stop loss", profit: "take profit", practice: "paper", tour: "help" };
/** Catalogue entries that no line keeps, and the line they are found under. */
export const UNDER: Readonly<Record<string, LineId>> = { perTradeCap: "signed", dailyCap: "signed", drawdownBreaker: "signed", expiry: "signed", xPosting: "xposting" };
/** Which line answers for a catalogue key. */
export const lineForKey = (key: string): LineId | null => UNDER[key] ?? LINE_IDS.find((id) => id !== "level" && id !== "hunt" && (LINES[id].keys as readonly string[]).includes(key)) ?? null;

const flat = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const IDLE = new Set("a an the my your i you to of at is it be set make change turn please want for and with on off yes no how what which should can could would do does much many when where who me".split(" "));
/** The words that name something: no figures, no "please set my". */
export function wanted(text: string): string[] { const all = flat(text.replace(/\$?\d[\d.,]*\s*(%|percent|usdg?|dollars?|k|m|h|hours?|min(ute)?s?|s(ec(ond)?s?)?|days?)?(?=\s|$)/gi, " ")).split(" ").filter(Boolean), few = all.filter((w) => !IDLE.has(w)); return few.length ? few : all; }

export interface Entry { id: LineId | ElseId; line: LineId | null; thing: ThingId | null; art: ArtName; href: string; name: string; fields: readonly [text: string, weight: number][] }
const ENTRIES = new Map<string, CatalogEntry>(SETTINGS_CATALOG.map((e) => [e.key, e]));
/** Everything that can be found, for these settings. What this install does not have is not in it. */
export function indexOf(say: Speak, has: (id: LineId) => boolean): Entry[] {
  const out: Entry[] = []; for (const id of LINE_IDS) {
    if (!has(id)) continue; const l: Line = lineOf(id), name = say(`${id}_n` as Word), old = `${id}_o` as Word, cat = l.keys.map((k) => ENTRIES.get(k)).concat(Object.entries(UNDER).filter(([, at]) => at === id).map(([k]) => ENTRIES.get(k))).filter((e): e is CatalogEntry => !!e), many = id === "level" || id === "hunt";
    out.push({ id, line: id, thing: l.thing, art: l.art, href: id === "look" ? "/wardrobe" : lineHref(id), name, fields: [[flat(name), 9], [flat(MEANT[id] ?? ""), 10], [flat(OLD_NAMES.has(old) ? say(old) : ""), 7], ...(many ? [] : cat.map((e): [string, number] => [flat(e.label), 7])), ...(many ? [] : cat.flatMap((e) => e.words.map((w): [string, number] => [flat(w), 8]))), [flat(EXTRA[id] ?? ""), 5], ...(many ? [] : cat.map((e): [string, number] => [flat(e.help), 1])), [flat(say(l.thing)), 2], [ropeOf(l.thing) === "experts" ? flat(say("experts")) : "", 1]] });
  }
  for (const id of Object.keys(ELSEWHERE) as ElseId[]) { const e: { art: ArtName; href: string; words: string; first?: string } = ELSEWHERE[id], name = say(`go_${id}` as Word); out.push({ id, line: null, thing: null, art: e.art, href: e.href, name, fields: [[flat(name), 8], [flat(e.words), 5], [flat(e.first ?? ""), 12]] }); } return out;
}
/** Lines that had another name on the old page. */
const OLD_NAMES: ReadonlySet<string> = new Set(["name", "book", "real", "way", "assets", "basket", "token", "official", "level", "size", "aisize", "gap", "profit", "loss", "idle", "chatsize", "telegram", "chatmay", "chatsend", "chatday", "chats", "notify", "every", "digest", "groups", "groupcoins", "chatty", "xposting", "xvoice", "apps", "orders", "hunt", "huntlive", "fast", "scan", "scanevery", "focus", "scout", "scoutall", "scouteach", "launches", "launchsize", "launchmax", "launchhold", "launchexit", "fomo", "fomowatch", "fomoact", "ai", "aikey", "model", "aievery", "holder", "lookevery", "slip", "impact", "pool", "jump", "raised", "smallest", "desk", "desksteps", "venue", "fee", "vault", "breaker", "v4", "pons", "practice", "practicemoney", "streams", "chainkeys", "minekeys", "voicenotes", "computer"].map((id) => `${id}_o`));
export const hasOldName = (id: LineId): boolean => OLD_NAMES.has(`${id}_o`);

/** How well one word fits a text: a whole word, the beginning of one, or a piece from the inside. */
function fits(word: string, text: string): number { if (!text) return 0; const at = ` ${text} `; if (at.includes(` ${word} `)) return 1; if (at.includes(` ${word}`)) return 0.8; return word.length > 3 && text.includes(word) ? 0.4 : 0; }
export function find(index: readonly Entry[], text: string, most = 5): Entry[] {
  // Several wishes in one line are looked for one by one: "each buy $20, stop loss 8%" is about two settings.
  const parts = text.split(/[,;\n]+|\s+and\s+/i).filter((p) => /[\p{L}]/u.test(p)); if (parts.length > 1) { const each = [...new Set(parts.flatMap((p) => find(index, p, parts.length > 2 ? 1 : 2)))]; if (each.length) return each.slice(0, most); }
  const words = wanted(text); if (!words.length) return []; const whole = words.join(" "), hits: { e: Entry; s: number; i: number }[] = [];
  index.forEach((e, i) => {
    let s = 0, missed = 0; for (const w of words) { let best = 0; for (const [t, k] of e.fields) best = Math.max(best, fits(w, t) * k); if (!best) missed++; s += best; }
    // One word too many may be left out of a long question, never out of a short one.
    if (missed > (words.length > 2 ? 1 : 0)) return; if (words.length > 1) for (const [t, k] of e.fields) if (fits(whole, t)) { s += k * 1.5; break; } hits.push({ e, s: s / words.length - missed * 3, i });
  });
  return hits.sort((a, b) => b.s - a.s || a.i - b.i).slice(0, most).map((h) => h.e);
}
/** The lines a wish is about that is already granted: understood, and nothing in it would change anything. */
export function already(text: string, now: Readonly<Record<string, unknown>>, ctx: { symbols: readonly string[]; hosted: boolean }): LineId[] {
  const asked = text.trim() ? understandSettingsText(text) : []; if (!asked.length) return []; const { rows, refused } = buildProposal(asked, now, ctx);
  return rows.length || refused.length ? [] : [...new Set(asked.map((c) => lineForKey(c.key)).filter((x): x is LineId => !!x))];
}
