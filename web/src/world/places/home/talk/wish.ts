/**
 * WHAT A SENTENCE WANTS, before it goes to the agent, spoken or written alike. Pure.
 *
 * Three things never become a message. "Stop" opens the hill where stopping is asked, because it must work while no
 * answer comes. A yes to an open question is not taken from words. And an order that is to wait for a price or for a day
 * is not passed on at all: nobody here can wait, and an agent that hears "buy" would ask to buy now.
 *
 * The lists stand among the words of the talk and are written anew in every language; the English ones count in all.
 */
export const LISTS = ["wStop", "wYes", "wNo", "wBuy", "wSell", "wWhen", "wWhenNot", "wLater", "wAsk", "wCan", "wPolite"] as const;
export type Lists = Record<(typeof LISTS)[number], string>;
export type Wish = "send" | "stop" | "yes" | "no" | "wait-buy" | "wait-sell" | "later-buy" | "later-sell";

/** Small letters, one space between words, no stops and commas, a space at both ends. */
const tidy = (s: string) => ` ${s.normalize("NFKC").toLowerCase().replace(/[’‘`´]/g, "'").replace(/[^\p{L}\p{M}\p{N}'$%#]+/gu, " ").trim()} `;
/** Letters that are written without spaces between the words. */
const CLOSE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

type Phrase = { words: string; at: (from: "start" | "any" | "end") => RegExp };
const made = new Map<string, Phrase[]>();
/** "a|b c|in # days": each a phrase of its own, # is any number. */
function phrases(list: string): Phrase[] {
  let all = made.get(list); if (all) return all;
  all = list.split("|").map((p) => tidy(p).trim()).filter(Boolean).map((words): Phrase => {
    const body = words.replace(/\$/g, "\\$&").replace(/#/g, "\\d+"), close = CLOSE.test(words), a = close ? "" : " ", z = close ? "" : "(?= )";
    return { words, at: (from) => new RegExp(from === "start" ? `^ ${body}${z}` : from === "end" ? `${a}${body} $` : `${a}${body}${z}`, "gu") };
  }).sort((x, y) => y.words.length - x.words.length);
  made.set(list, all); return all;
}
const has = (t: string, lists: readonly string[]) => lists.some((l) => phrases(l).some((p) => p.at("any").test(t)));
const begins = (t: string, lists: readonly string[]) => lists.some((l) => phrases(l).some((p) => p.at("start").test(t)));
const is = (t: string, lists: readonly string[]) => lists.some((l) => phrases(l).some((p) => p.words === t.trim()));

/** Without the agent's name and the small polite words before and after it, as often as they stand there. */
function bare(t: string, polite: readonly string[], name: string | null): string {
  const own = name ? tidy(name).trim() : "", lists = own ? [...polite, own.replace(/[#|]/g, "")] : polite;
  for (let n = 0; n < 6; n++) { const was = t; for (const l of lists) for (const p of phrases(l)) { t = ` ${t.replace(p.at("start"), " ").trim()} `; t = ` ${t.replace(p.at("end"), " ").trim()} `; } if (t === was || !t.trim()) return t.trim() ? t : was; }
  return t;
}

/** Is something to happen only when a price moves, or on another day? Asked of any sentence, a question too. */
export function waitsFor(text: string, lists: readonly Lists[]): "price" | "day" | null {
  let t = tidy(text); for (const l of lists) for (const p of phrases(l.wWhenNot)) t = t.replace(p.at("any"), " ").replace(/ +/g, " ");
  return has(t, lists.map((l) => l.wLater)) ? "day" : has(t, lists.map((l) => l.wWhen)) ? "price" : null;
}

/** `asked`: a question with a yes is open. `name`: the agent's, so that "Robin, stop" is "stop". */
export function wishOf(text: string, lists: readonly Lists[], { asked, name }: { asked: boolean; name: string | null }): Wish {
  const all = (k: keyof Lists) => lists.map((l) => l[k]), t = tidy(text), core = bare(t, all("wPolite"), name);
  if (is(core, all("wStop")) || is(t, all("wStop"))) return "stop";
  if (asked && (is(core, all("wYes")) || is(t, all("wYes")))) return "yes";
  if (asked && (is(core, all("wNo")) || is(t, all("wNo")))) return "no";
  const buys = has(t, all("wBuy")), sells = has(t, all("wSell")); if (!buys && !sells) return "send";
  // A question about buying is a question. "Can you buy it when …" is not: it is an order, put politely.
  if (!begins(core, all("wCan")) && !begins(t, all("wCan")) && (/[?？؟]\s*$/.test(text) || begins(core, all("wAsk")) || begins(t, all("wAsk")))) return "send";
  const waits = waitsFor(text, lists); return !waits ? "send" : `${waits === "day" ? "later" : "wait"}-${sells && !buys ? "sell" : "buy"}`;
}
