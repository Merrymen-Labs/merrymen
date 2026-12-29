/**
 * WHICH SENTENCE HE SAYS, AND THE GOLDEN WORD IN IT. Out of what stands (typed over saved over default) and nothing
 * else: no fetching, no drawing, so every state can be asked for in a test. What was not read is never told as "off".
 */
import { levelOf, type RiskLevel, type RiskSettings } from "@merrymen/core";
import type { Look } from "../../look";
import type { LiveHold } from "@/lib/live-trading-words";
import type { TelegramRow } from "@/terminal/agent-status";
import { figureText, hereHour, hourText, list, money, percent, type Speak } from "./figures";
import { HUNT, huntBuyUsdg, isWay, onlyGuards, WAYS } from "./reads";
import { lineOf, type LineId, type ThingId } from "./table";
import type { Word } from "./words";

export type Tale = { word: Word; gold: string; vars?: Record<string, string | number> };
/** A first sentence may have two golden words; each opens a line of its own. */
export type First = { word: Word; golds: Record<string, { text: string; line: LineId | null; href?: string }>; vars?: Record<string, string | number> };

export interface Facts {
  /** Every setting as it would stand once kept. */
  v: Readonly<Record<string, unknown>>;
  /** The settings as the server has them, for sentences about what holds now. */
  saved: Readonly<Record<string, unknown>>;
  /** Merrymen's service, where the server drops what is only for an own computer. */
  hosted: boolean;
  hold: LiveHold;
  /** Merrymen's lock on real money: open, shut, or not read. */
  theirs: boolean | null;
  telegram: TelegramRow;
  /** The agent is known to be down and nobody has been heard listening to its bot since: whoever is linked gets no answer. */
  deaf?: boolean;
  secrets: Readonly<Record<string, { set: boolean; hint: string | null } | undefined>>;
  listed: readonly string[];
  /** The AI's name and its own model, and whether it needs a key. */
  mind: { name: string; model: string | null; own: string; needsKey: boolean; keyField: string };
  look: Look | null;
  /** What the signed permission allows for one buy and for a day. "none": nothing is signed. Null: not read. Left out: it is being read. */
  signed?: { each: number; day: number } | "none" | null;
  /** Minutes this browser's clock is behind UTC (Date.getTimezoneOffset). */
  offsetMin: number;
}

/** On a machine of one's own nobody lends the AI a key: a way that thinks each trade through then trades nothing. */
export const keyless = (f: Facts): boolean => !f.hosted && f.mind.needsKey && wayOf(f.v) === "llm-strategist" && f.secrets[f.mind.keyField]?.set === false;

const num = (f: Facts, key: string): number => Number(f.v[key] ?? 0);
const yes = (f: Facts, key: string): boolean => f.v[key] === true;
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);
/** The level whose six numbers are all set, or none of them when somebody set one by hand. */
export const levelNow = (v: Readonly<Record<string, unknown>>): RiskLevel | null => levelOf(v as Partial<RiskSettings>);
export const wayOf = (v: Readonly<Record<string, unknown>>): string => (typeof v.strategy === "string" && v.strategy ? v.strategy : "steady-basket");
/** A quote of his standing orders that ends at a word. */
export const opening = (text: string, most = 64): string => { const flat = text.replace(/\s+/g, " ").trim(); return flat.length <= most ? flat : `${flat.slice(0, most).replace(/[\s,.;:]+\S*$/, "")}…`; };
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const WAY_WORD: Record<string, "trencher" | "steady" | "ai" | "gap" | "even" | "dip"> = { trencher: "trencher", "steady-basket": "steady", "llm-strategist": "ai", "weekend-gap": "gap", "even-keel": "even", "dip-hunter": "dip" };

const NAMES: [Word, number, number, number][] = [["c_red", 200, 62, 58], ["c_orange", 226, 124, 58], ["c_gold", 235, 190, 90], ["c_green", 80, 150, 80], ["c_teal", 60, 150, 150], ["c_blue", 70, 110, 190], ["c_violet", 122, 82, 170], ["c_pink", 232, 140, 170], ["c_brown", 120, 78, 50], ["c_black", 38, 32, 42], ["c_grey", 140, 138, 146], ["c_white", 240, 236, 228]];
/** The everyday name of a dye: the nearest of twelve. */
export function colour(hex: string): Word {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255] as [number, number, number]; let best: Word = "c_grey", d = Infinity;
  for (const [word, R, G, B] of NAMES) { const m = (r + R) / 2, k = (2 + m / 256) * (r - R) ** 2 + 4 * (g - G) ** 2 + (2 + (255 - m) / 256) * (b - B) ** 2; if (k < d) { d = k; best = word; } } return best;
}
export const lookWords = (look: Look, say: Speak): string => say("me_look", { hair: say(colour(look.dyes.hair)), coat: say(colour(look.dyes.cloth)) });

const onoff = (f: Facts, line: LineId, key: string, say: Speak): Tale => { const on = yes(f, key); return { word: `${line}_s${on ? 1 : 0}` as Word, gold: say(`${line}_v${on ? 1 : 0}` as Word) }; };
function figure(f: Facts, line: LineId, say: Speak): Tale {
  const { figure: fig, keys } = lineOf(line), n = num(f, keys[0]!); if (n === 0 && `${line}_s0` in WITH_ZERO) return { word: `${line}_s0` as Word, gold: `${line}_v0` in WITH_ZERO ? say(`${line}_v0` as Word) : figureText(fig!, 0, say) };
  return { word: `${line}_s` as Word, gold: figureText(fig!, n, say) };
}
/** Figures whose zero is another sentence. */
const WITH_ZERO: Record<string, true> = { profit_s0: true, profit_v0: true, loss_s0: true, loss_v0: true, launchmax_s0: true, impact_s0: true, pool_s0: true, raised_s0: true, smallest_s0: true, fee_s0: true };

const SWITCH: Partial<Record<LineId, string>> = { book: "publicBook", official: "officialCoinsEnabled", chatmay: "telegramControlEnabled", chatsend: "telegramTransferEnabled", notify: "telegramNotifyEnabled", groups: "telegramGroupsEnabled", groupcoins: "telegramGroupCoinsEnabled", xwallet: "xPublicWalletIntro", xaddresses: "xTokenAddresses", xresults: "xTradeResults", huntlive: "trencherLiveEnabled", fast: "trencherFastEnabled", scan: "discoveryEnabled", scout: "scoutEnabled", launches: "classSnipeEnabled", fomo: "fomoDataAccess", fomowatch: "fomoMonitoringEnabled", fomoact: "fomoFollowEnabled", desk: "deskEnabled", practice: "paperTradingEnabled", streams: "virtualsEnabled", computer: "telegramPcControlEnabled" };

/** The sentence of one line. Lines that know themselves (posting on X, who can talk to him, the hut) say theirs where they are drawn. */
export function tell(line: LineId, f: Facts, say: Speak): Tale | null {
  const l = lineOf(line); if (SWITCH[line]) return onoff(f, line, SWITCH[line]!, say); if (l.figure && !["desksteps"].includes(line)) return figure(f, line, say);
  switch (line) {
    case "name": return { word: "name_s", gold: String(f.v.agentName || "") || say("me_nameless") };
    case "look": return { word: "look_s", gold: f.look ? lookWords(f.look, say) : say("picture_v0") };
    case "real": return real(f, say);
    case "way": { const w = wayOf(f.v), k = WAY_WORD[w]; return { word: "way_s", gold: k ? say(`o_${k}`) : w }; }
    case "assets": { const m = String(f.v.assetMode ?? "all"); return { word: "assets_s", gold: say(m === "stocks" ? "assets_stocks" : m === "crypto" ? "assets_crypto" : "assets_all") }; }
    case "basket": { const names = strings(f.v.basketSymbols); return names.length > 4 ? { word: "basket_sN", gold: say("basket_vN", { n: names.length }) } : { word: "basket_s", gold: list(names, say) }; }
    case "token": { const own = (Array.isArray(f.v.customTokens) ? f.v.customTokens : []) as { symbol: string }[]; return own.length ? { word: "token_s1", gold: own.length > 3 ? say("basket_vN", { n: own.length }) : list(own.map((t) => t.symbol), say) } : { word: "token_s0", gold: say("token_v0") }; }
    case "chats": { const n = Array.isArray(f.v.telegramAllowlist) ? f.v.telegramAllowlist.length : 0; return n === 0 ? { word: "chats_s0", gold: say("chats_v0") } : { word: "chats_s1", gold: n === 1 ? say("chats_v1") : say("chats_vN", { n }) }; }
    case "level": { const at = levelNow(f.v); return at ? { word: "level_s", gold: say(`level_${at}` as Word) } : { word: "level_s0", gold: say("level_hand") }; }
    case "every": { const n = num(f, "telegramNotifyEveryMin"); return n > 0 ? { word: "every_s", gold: say("every_v", { n }) } : { word: "every_s0", gold: say("every_v0") }; }
    case "digest": return { word: "digest_s", gold: hourText(f.hosted ? hereHour(num(f, "telegramDigestHour"), f.offsetMin) : num(f, "telegramDigestHour")) };
    case "chatty": { const k = String(f.v.telegramGroupsChattiness ?? "normal"); return { word: "chatty_s", gold: say(k === "quiet" ? "chatty_quiet" : k === "chatty" ? "chatty_chatty" : "chatty_normal") }; }
    case "xvoice": return { word: "xvoice_s", gold: say(f.v.xVoice === "dry" ? "xvoice_dry" : "xvoice_default") };
    case "telegram": return telegram(f, say);
    case "orders": { const t = String(f.v.agentBrief ?? "").trim(); return t ? { word: "orders_s1", gold: `“${opening(t)}”` } : { word: "orders_s0", gold: say("orders_v0") }; }
    case "hunt": { if (wayOf(f.v) !== "trencher") return { word: "hunt_s0", gold: say("hunt_v0") }; if (!yes(f, "liveTradingEnabled") || !yes(f, "trencherLiveEnabled")) return { word: "hunt_sP", gold: say("hunt_vP") }; return { word: f.hold === "sells-only" ? "hunt_sS" : f.theirs === null ? "hunt_sU" : f.theirs ? "hunt_s1" : "hunt_sH", gold: say("hunt_v1") }; }
    case "focus": return f.v.discoveryFocus === "new-projects" ? { word: "focus_s1", gold: say("focus_v1") } : { word: "focus_s0", gold: say("focus_v0") };
    case "ai": return { word: "ai_s", gold: f.mind.name };
    case "aikey": { const s = f.secrets[f.mind.keyField]; return !f.mind.needsKey ? { word: "aikey_s0", gold: say("aikey_vNone") } : s?.set ? { word: "aikey_s1", gold: say("aikey_v1", { hint: s.hint ?? "" }) } : { word: "aikey_s0", gold: say(f.hosted ? "aikey_v0" : "aikey_vMine") }; }
    case "model": return { word: "model_s", gold: f.mind.model || say("model_v0", { name: f.mind.own }) };
    case "holder": { const h = f.v.holderAddress; return { word: "holder_s", gold: typeof h === "string" && h ? short(h) : say("holder_v0") }; }
    case "desksteps": { const n = num(f, "deskMaxSteps"); return { word: "desksteps_s", gold: n === 1 ? say("desksteps_v1") : say("desksteps_v", { n }) }; }
    case "venue": return { word: "venue_s", gold: f.v.swapVenue === "rialto" ? "Rialto" : "Uniswap" };
    case "vault": case "breaker": case "v4": case "pons": { const a = f.v[l.keys[0]!]; return typeof a === "string" && a ? { word: `${line}_s1`, gold: short(a) } : { word: `${line}_s0`, gold: say(`${line}_v0`) }; }
    case "chainkeys": return f.secrets.bundlerApiKey?.set ? { word: "chainkeys_s1", gold: say("chainkeys_v1") } : { word: "chainkeys_s0", gold: say("chainkeys_v0") };
    case "minekeys": return { word: "minekeys_s", gold: say("minekeys_v") };
    case "voicenotes": return { word: f.secrets.telegramTranscribeKey?.set ? "voicenotes_s1" : "voicenotes_s0", gold: say(f.secrets.telegramTranscribeKey?.set ? "voicenotes_v1" : "voicenotes_v0") };
    case "signed": return { word: "signed_s0", gold: say("signed_v0") };
    case "connect": return { word: "connect_s", gold: say("connect_v") };
    case "downloads": return { word: "downloads_s", gold: say("downloads_v") };
    case "xproof": return { word: "xproof_s", gold: say("xproof_v") };
    case "selftest": return { word: "selftest_s", gold: say("selftest_v") };
    case "tour": return { word: "tour_s", gold: say("tour_v") };
    case "solana": return { word: "solana_s", gold: say("solana_v") };
    case "leave": return { word: "leave_s", gold: say("leave_v") };
    default: return null;
  }
}

/** Real money: two locks, and what holds with both of them. Said for what is kept; a turned key that nobody kept has its own words. */
export function real(f: Facts, say: Speak): Tale {
  if (f.saved.liveTradingEnabled !== true) return { word: "real_s0", gold: say("real_v0") }; if (f.hold === "sells-only") return { word: "real_sS", gold: say("real_vS") };
  if (f.theirs === null) return { word: "real_sU", gold: say("real_vU") }; return f.theirs ? { word: "real_s1", gold: say("real_v1") } : { word: "real_sH", gold: say("real_vH") };
}

/** Telegram's next step, in the order `telegramRow` settled: what the process that listens has measured goes first. */
export function telegram(f: Facts, say: Speak): Tale {
  const t = say("telegram_v"); switch (f.telegram.kind) {
    case "unread": return { word: "telegram_sUnread", gold: t }; case "no-token": return { word: "telegram_sNone", gold: t }; case "off": return { word: "telegram_sOff", gold: say("telegram_vOff") };
    case "elsewhere": return { word: "telegram_sElse", gold: say("telegram_vElse") }; case "linked": return { word: f.deaf ? "telegram_sDeaf" : "telegram_sLinked", gold: t };
    case "unverified": case "held": case "not-listening": return { word: "telegram_sDeaf", gold: t };
    default: return { word: "telegram_sCode", gold: say("telegram_vCode") };
  }
}

/** What one buy is set to, the way he really trades, and the line that says so. Null for a way somebody wrote. */
function oneBuy(f: Facts): { set: number; line: LineId } | null {
  const way = wayOf(f.v); if (!isWay(way)) return null; const fast = yes(f, "trencherFastEnabled"), ai = num(f, "llmMaxActionUsdg");
  return way === "trencher" ? { set: huntBuyUsdg(fast, ai), line: "fast" } : way === "llm-strategist" ? { set: ai, line: "aisize" } : way === "weekend-gap" ? { set: num(f, "gapEnterBudgetUsdg"), line: "gap" } : { set: num(f, "buyPerTickUsdg"), line: "size" };
}
/** What was signed, as far as it was read. */
const wall = (f: Facts) => (f.signed && f.signed !== "none" ? f.signed : null);
/** The most that can come of it: a buy gets past neither limit; the money for one shut market is several buys. */
const least = (b: { set: number; line: LineId }, w: { each: number; day: number }) => Math.min(b.set, w.day, b.line === "gap" ? Infinity : w.each);
const LIMITS = { line: "signed", href: "/limits" } as const;

/** How much he puts into one buy, the most for a day, and how bold he is. A figure is the smaller of what is set and what was signed; where that was not read, only what is set is said. */
export function much(f: Facts, say: Speak): First {
  const way = wayOf(f.v), b = oneBuy(f), w = wall(f), day = w && { text: money(w.day), ...LIMITS };
  if (!b) { const v = { text: say("much_fileV"), line: "size" as const }; return w ? { word: "much_fileS", golds: { v, a: { text: money(Math.min(w.each, w.day)), ...LIMITS }, day: day! } } : { word: "much_file", golds: { v } }; }
  if (!w || !day) return { word: b.line === "gap" ? "gap_s" : "size_s", golds: { v: { text: money(b.set), line: b.line } } };
  const golds = { a: { text: money(least(b, w)), line: b.line }, day }; if (b.line === "gap") return { word: "much_gap", golds }; if (onlyGuards(way)) return { word: "much_plain", golds };
  const at = levelNow(f.v); return { word: at ? "much_bold" : "much_hand", golds: { ...golds, level: { text: say(at ? (`level_${at}` as Word) : "level_hand"), line: "level" } } };
}
/** Whose word a limit is, in half a sentence: what was signed is changed by signing. */
export function limited(f: Facts, say: Speak): First | null {
  if (f.signed === undefined) return null; const b = oneBuy(f), w = wall(f); if (!w) return f.signed === "none" ? { word: "much_new", golds: {} } : { word: "much_unread", golds: { v: { text: say("much_unreadV"), ...LIMITS } } };
  return b && least(b, w) < b.set ? { word: "much_held", golds: { v: { text: money(least(b, w)), ...LIMITS } }, vars: { set: money(b.set) } } : { word: "much_day", golds: {} };
}
/** How this way sells where no line of its own says it. `loud`: it leaves something to whoever owns it, so it is said without being asked. */
export function sells(f: Facts, say: Speak): (First & { loud?: true }) | null {
  const way = wayOf(f.v); if (!isWay(way)) return null; const up = num(f, "takeProfitBps") > 0, down = num(f, "strategistStopLossBps") > 0;
  switch (WAYS[way].sells) {
    case "up": return up ? null : { word: "much_upNever", golds: {}, loud: true }; case "both": return up || down ? null : { word: "much_aiNone", golds: {}, loud: true }; case "never": return { word: "much_dip", golds: {}, loud: true };
    case "own": { const h = yes(f, "trencherFastEnabled") ? HUNT.fast : HUNT.slow; return { word: "much_own", golds: { v: { text: say("much_two", { up: percent(h.upPct, say), down: percent(h.downPct, say) }), line: "fast" } } }; }
    case "open": return { word: "much_opens", golds: {} }; default: return { word: "much_trim", golds: {} };
  }
}
/** What he settles by himself, and out of what: true for the way he trades. The golden word leads to where that is set. */
export function decides(f: Facts, say: Speak): First {
  const way = wayOf(f.v); if (!isWay(way)) return { word: "does_file", golds: { v: { text: say("does_fileV"), line: "way" } } }; if (way === "trencher") return { word: "does_hunt", golds: { v: { text: say("does_huntV"), line: "way" } } };
  return { word: way === "llm-strategist" ? "does_ai" : "does_list", golds: { v: { text: say(strings(f.v.basketSymbols).length ? "does_mine" : "does_theirs"), line: "basket" } } };
}

export function buys(f: Facts, say: Speak): First {
  const way = wayOf(f.v), k = WAY_WORD[way]; return k ? { word: `buys_${k}`, golds: { v: { text: say(`buys_${k}_v`), line: "way" } } } : { word: "buys_own", golds: { v: { text: way, line: "way" } } };
}

/** The one sentence that stands under a thing. */
export function first(thing: ThingId, f: Facts, say: Speak): First | null {
  const one = (line: LineId): First | null => { const t = tell(line, f, say); return t && { word: t.word, golds: { v: { text: t.gold, line } }, vars: t.vars }; };
  switch (thing) {
    case "me": { const name = String(f.v.agentName ?? ""), n = { text: name || say("me_nameless"), line: "name" as const }; return f.look ? { word: name ? "me_s" : "me_noname", golds: { name: n, look: { text: lookWords(f.look, say), line: "look", href: "/wardrobe" } } } : { word: "me_unread", golds: { name: n } }; }
    case "buys": return buys(f, say); case "much": return much(f, say);
    case "box": return { word: "box_s", golds: { every: { text: figureText(lineOf("lookevery").figure!, num(f, "tickSeconds"), say), line: "lookevery" }, slip: { text: figureText(lineOf("slip").figure!, num(f, "slippageBps"), say), line: "slip" } } };
    case "real": return one("real"); case "birds": return one("telegram"); case "orders": return one("orders"); case "coins": return one("hunt"); case "mind": return one("ai"); case "solana": return { word: "solana_s", golds: { v: { text: say("solana_v"), line: "solana", href: "/solana" } } };
    default: return null;
  }
}
/** The lines a first sentence already says; they are not said twice. */
export const saidIn = (one: First | null): LineId[] => (one ? Object.values(one.golds).flatMap((g) => (g.line ? [g.line] : [])) : []);
/** A plain sentence for the ear, the ribbon and his nod: the words with their golden word in place. */
export const plainly = (t: { word: Word; gold?: string; golds?: First["golds"]; vars?: Record<string, string | number> }, say: Speak): string => say(t.word, { ...t.vars, ...(t.gold === undefined ? {} : { v: t.gold }), ...Object.fromEntries(Object.entries(t.golds ?? {}).map(([k, g]) => [k, g.text])) });
