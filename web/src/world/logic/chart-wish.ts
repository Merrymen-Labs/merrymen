/**
 * WHICH CHART SOMEBODY ASKED FOR, spoken or written alike. Pure: from here no word goes to an agent and no money moves.
 *
 * "Show me the chart of Bitcoin" shows it. "Where would you go long, where short?" shows it with what the agent would do.
 * An order ("long Bitcoin with $20") is neither: it stays an order and goes the way of every order.
 *
 * Asked twice: first against whole sentences people say, then by the loose rules that only look for a chart or a side in
 * the words. Both leave alone what names two markets, an amount, a coin we do not know, or an order in the same breath.
 */
export type ChartWish = { market: string; asks: "chart" | "sides" };

/** What people call a market, and how our venue calls it. */
const NAMES: Record<string, string> = {
  bitcoin: "BTC", btc: "BTC", ethereum: "ETH", ether: "ETH", eth: "ETH", solana: "SOL", sol: "SOL", hyperliquid: "HYPE", hype: "HYPE", dogecoin: "DOGE", doge: "DOGE", pepe: "PEPE", "1000pepe": "PEPE", ripple: "XRP", xrp: "XRP", zcash: "ZEC", zec: "ZEC", chainlink: "LINK", link: "LINK", near: "NEAR", aave: "AAVE", bnb: "BNB", sui: "SUI", worldcoin: "WLD", wld: "WLD",
  gold: "XAU", xau: "XAU", silver: "XAG", xag: "XAG", oil: "WTI", "s&p": "SPY", spy: "SPY", nasdaq: "QQQ", qqq: "QQQ", nvidia: "NVDA", nvda: "NVDA", apple: "AAPL", aapl: "AAPL", tesla: "TSLA", tsla: "TSLA", google: "GOOGL", alphabet: "GOOGL", googl: "GOOGL", amazon: "AMZN", amzn: "AMZN", microsoft: "MSFT", msft: "MSFT", meta: "META", facebook: "META",
};
/** Words that are names of markets only beside a chart: "link", "near" and "apple" are ordinary words too. The first three stay ordinary beside another market, unless they are named like one. */
const ORDINARY = new Set(["link", "near", "hype", "apple", "meta", "gold", "silver", "oil", "ether"]), LOOSE = new Set(["link", "near", "hype"]);

/** "Robin, show me …": the greeting is taken off for this one look. A name that is a coin, an order or a no is left where it stands. */
export function viewRequest(text: string, name: string | null): string {
  const own = name?.normalize("NFKC").trim().toLowerCase() ?? ""; if (!/^[\p{L}\p{M}]+$/u.test(own) || Object.hasOwn(NAMES, own) || text.length > 180) return text;
  if (/^(no|not|never|dont|avoid|skip|stop|cancel|ignore|without|if|when|unless|why|yes|buy|sell|short|long|open|close|send|withdraw|deposit|transfer|pay|and|or)$/.test(own)) return text;
  const line = text.normalize("NFKC").toLowerCase(), m = /^(?:(?:hi|hello|hey)[,\s]+)?([\p{L}\p{M}]+)[,:\s–—-]+(?=(?:what|where|how|which|can|could|would|please|show|read|tell|take|bring|pull|open|go|say|repeat|same|do|is)\b)/u.exec(line);
  return m?.[1] === own ? line.slice(m[0].length) : text;
}

/** "B T C", "b.t.c.": only these letters, one after the other. */
const spelled = (s: string) => s.replace(/(?<!['’‘])\b[besdp](?:(?:\s*\.\s*|\s+)[a-z]\b){2,3}/gi, (g) => { const one = g.replace(/[.\s]/g, "").toLowerCase(); return /^(btc|eth|sol|doge|pepe)$/.test(one) ? one : g; });
/** The sentence with an @ where a market stands. Every other word stays in its place, so that nothing in it is overheard. */
function read(text: string) {
  const plain = spelled(text.normalize("NFKC")).toLowerCase().replace(/[’‘`´]/g, "'").replace(/\b(what|where|how)'s\b/g, "$1 is").replace(/\b(you|i)'d\b/g, "$1 would").replace(/\blet's\b/g, "lets").replace(/'s\b/g, "").replace(/\bs&p 500\b/g, "s&p").replace(/\b(bit|doge) coin\b/g, "$1coin").replace(/(\p{L})[/-](usdt?|usdc|perp)\b/gu, "$1");
  const words = plain.replace(/[^\p{L}\p{M}\p{N}&%$]+/gu, " ").trim().split(" "), beside = /\b(chart|charts|graph|candles|candlesticks|price|long|short|doing|looking|trading|worth|moving|levels|setup)\b/.test(plain);
  const all = words.map((word) => { const name = word.replace(/^\$/, ""); return Object.hasOwn(NAMES, name) && (beside || word !== name || !ORDINARY.has(name)) ? { word, name, market: NAMES[name]! } : { word, name, market: null }; });
  const others = all.filter((w) => w.market && !LOOSE.has(w.name)).length;
  const at = all.map((w, i) => { if (!w.market || !others || !LOOSE.has(w.word)) return w; const before = words[i - 1] ?? "", after = words[i + 1] ?? ""; return /^(and|or|vs|versus|of|for|on|to)$/.test(before) || /^(chart|charts|graph|candles|price|and|or|vs|versus)$/.test(after) ? w : { ...w, market: null }; });
  const found = [...new Set(at.flatMap((w) => w.market ?? []))];
  return { t: at.map((w) => (w.market ? "@" : w.word)).join(" "), found, twice: at.filter((w) => w.market).length > 1, ordinary: at.some((w) => w.market && ORDINARY.has(w.word)), bundle: words.includes("1000pepe") || words.includes("$1000pepe") };
}
export function marketIn(text: string): string | null { const { found } = read(text); return found.length === 1 ? found[0]! : null; }

// ── whole sentences ──────────────────────────────────────────────────────────
const INTRO = /^(?:(?:so|and|ok|okay|hey|now|then|please|lets|can you|could you|can i|could i) )+/, END = /(?: (?:please|for me|aloud|out loud|say it out loud|right now|today|now))+$/;
const VIEW = /^(?:(?:i would like to|i would like|would you) )?(?:(?:see|show me|show|look at|open|pull up|bring up|read|read me|read out|talk me through) )?(?:(?:a|the) )?(?:@ (?:price )?(?:chart|charts|graph|candles|candlesticks)|(?:chart|charts|graph|candles|candlesticks) (?:(?:of|for|on) )?@)(?: again)?$/;
const PRICE = [
  /^(?:what is @ doing|how (?:is|are) @ (?:doing|looking|going|moving|trading)|what does @ look like|how about @|what about @)$/,
  /^(?:what is (?:happening|going on) with @|where is @ trading|what is @ at|is @ up or down)$/,
  /^(?:(?:what is|tell me|show me|read me) )?(?:the )?(?:current )?(?:price (?:of|for) @|@ price)$/,
  /^(?:how much is @(?: worth| trading for)?|(?:show|tell) me (?:out loud )?how @ is doing|say what you see on @)$/,
];
const ONE = /^(?:how much is (?:a|a single|one|1) @(?: coin)?(?: worth| trading for)?|what is (?:a|a single|one|1) @(?: coin)? worth|(?:what is |show me |tell me )?(?:the )?price of (?:a|a single|one|1) @(?: coin)?)$/;
/** "Today" and "this week" stay in it: they would ask for another count than the one we have. */
const COUNT = /^(?:tell me )?how (?:often|many times) (?:were you right|(?:you got|did you get) (?:it|that) right)(?: (?:on|about|for) @)?(?: (?:please|for me|aloud|out loud|say it out loud))*$/;
const LEVELS = [
  /^what do you think of @$/, /^on @ would you go (?:long or short|short or long)$/, /^what are your (?:long and short|short and long) levels (?:for|on) @$/,
  /^(?:what is (?:your|the) (?:take|long setup|short setup)|where are the (?:long|short) levels|show me both sides) (?:for|on) @$/, /^what about the (?:long|short) side of @$/, /^(?:long or short|short or long)(?: (?:on |for )?@)?$/,
  /^(?:where (?:would you|might you|you would|are you going to)|would you|should we|where to) (?:(?:go|enter|open|get) )?(?:a )?(?:long|short)(?: (?:or|and) (?:short|long))?(?: (?:on |for )?@| here)?(?: where (?:are you going to )?(?:short|long))?$/,
];

// ── the loose rules ──────────────────────────────────────────────────────────
const CHART = / (chart|charts|graph|candles|candlesticks) /, SIDES = / (go|going|be|get|enter|open|to|you|would|should|we|i) (a )?(long|short) | (long|short) or (long|short) | (longs?|shorts?) (here|now) /;
const ASKS = /^ (so |and |ok |okay |hey |now |then |please )*(where|when|what|which|would|should|are you|do you|tell me|show me|if you)\b/, AMOUNT = / \$ ?\d| \d+([.,]\d+)? ?(usd|dollars?|usdg|bucks?|x) /;
/** "Can you buy it" is an order, put politely (talk/wish.ts says the same). "Would you go long" asks. */
const POLITE = /^(?:(?:so|and|then|now|ok|okay|hey|please|just|um|uh|well|can you|could you) )+/, ORDER = /^(?:buy|sell|purchase|snipe|ape|invest|dump|close|(?:go|open|enter|get|take) (?:a )?(?:long|short)|(?:long|short) (?:@|it|that|some))\b/, QUESTION = /\b(?:where|when|what|which|would|should|if|how|whether|are you)\b/;
const NEVER = /^(?:(?:so|and|ok|okay|hey|now|then|please) )*(?:don t|dont|do not|never|stop|i don t|i do not) /, OWN = /\b(?:my|your|our) (?:long|short|position|trade|bag)s?\b(?! (?:levels?|setup|side|zone|range|and|or)\b)/;
/** Coins that only begin like one of ours. */
const OTHER = /@ (?:cash|classic|sv|inu|killer|name service)\b|\b(?:baby|wrapped|staked) @/;
/** After "of", "on" and "for" and beside "chart", "long" or "short" stands a name. These are no names. */
const PLAIN = new Set(("a an the my your our this that these those it its one ones them all any some each every other others another both me you us him her we i he they here there now today tonight tomorrow yesterday again too also instead then once more next last week weeks month months day days year hour hours minute moment monday tuesday wednesday thursday friday saturday sunday morning evening "
  + "chart charts graph candles candlesticks candle price prices market markets coin coins token trade trades trading position positions side sides level levels point points line lines picture page screen phone app long longs short shorts term run time average general total fact case view opinion place bull bear dip top bottom high low safety fun sure real certain right left full whole big bigger small large live new old latest current daily hourly weekly monthly same good better best nice first second money cash account own book "
  + "and or but so if as at by in on of for to from up down out over off back with without about into than because while until when where what which who why how is are was were be been do does did would should could can will may might must have has had see show showing look looking at open bring pull give get go going let read draw drawing tell say want like need please thanks thank ok okay hey hi hello um uh well just still only even very really much many lot bit yet not no yes think thinking enter entering put think "
  + "after before during until till since against between around above below under through except unless whether everything anything someone everyone everybody few couple little bigger smaller tight wide savings salary rent capital leverage margin collateral risk profit profits loss losses gain gains crypto stock stocks stop stops limit news weekend weekends holiday holidays christmas easter january february march april june july august september october november december spring summer autumn winter noon midnight night bounce breakout pullback retest rally crash correction trend swing scalp honestly frankly actually probably maybe perhaps personally seriously generally ideally given based according depending overnight quick kids family retirement myself yourself somewhere anywhere friend mate buddy example instance reason reasons starters beginner beginners").split(" "));
/** A name in the sentence that belongs to no market of ours, or null. */
function stranger(t: string, raw: string): string | null {
  const other = OTHER.exec(t); if (other) return other[0]; const priced = /(?:^| )\$(\p{L}[\p{L}\p{N}]*)/u.exec(t); if (priced) return priced[1]!; if (t.includes("@")) return null;
  const words = t.split(" "), name = (w: string | undefined) => (w && !PLAIN.has(w) && !/^\d+$/.test(w) ? w : null), said = raw.normalize("NFKC").toLowerCase().replace(/\s+/g, " "), after = (i: number) => { let k = i; while (/^(a|an|the|my|your|our|this|that|some|any)$/.test(words[k] ?? "")) k++; return name(words[k]); };
  // "Go long, honestly?": behind that comma no coin is named any more.
  const next = (i: number) => (said.includes(`${words[i]}, ${words[i + 1]}`) ? null : name(words[i + 1]));
  for (let i = 0; i < words.length; i++) { const w = words[i]!, n = /^(of|on|for)$/.test(w) || (w === "about" && /^(what|how)$/.test(words[i - 1] ?? "")) ? after(i + 1) : /^(chart|charts|graph|candles|candlesticks)$/.test(w) ? name(words[i - 1]) ?? name(words[i + 1]) : /^(long|short)$/.test(w) ? next(i) : null; if (n) return n; }
  return null;
}
/** An order in the same breath: "show me the chart, then go long". */
const orders = (raw: string) => { let asked = false; for (const part of raw.split(/[.,;:!?…—–]+|\band\b|\bthen\b/i)) { const t = read(part).t; if (!t) continue; if (!asked && ORDER.test(t.replace(POLITE, ""))) return true; asked ||= QUESTION.test(t); } return false; };

/** Did these words ask to see something we have no chart of? Then "where would you go long?" right after them is not about Bitcoin. */
export function strangeMarket(text: string): boolean {
  const { t: all, found } = read(text), t = all.replace(INTRO, "").replace(END, "");
  if (stranger(t, text) && (CHART.test(` ${t} `) || SIDES.test(` ${t} `) || PRICE.some((rule) => rule.test(t.replace(OTHER, "@").replace(/\$[\p{L}\p{N}]+/gu, "@"))))) return true;
  // The same questions about a price, with one unknown word where the market would stand.
  return !found.length && t.split(" ").some((w, i, a) => !PLAIN.has(w) && !/^(price|worth|doing|happening)$/.test(w) && PRICE.some((rule) => rule.test(a.map((x, k) => (k === i ? "@" : x)).join(" "))));
}

/** `last`: the chart that was shown last, for "and where would you go short?". `direct`: it was the last thing that happened, so "say that again" and "the same for Ether" mean it. `pending`: a question is open, and "it" may be that. `strange`: the words before asked for a market we do not have. */
export function chartWishOf(text: string, last: ChartWish | string | null = null, o: { direct?: boolean; pending?: boolean; strange?: boolean } = {}): ChartWish | null {
  if (!text || text.length > 180) return null; const raw = text.normalize("NFKC"), { t: all, found, twice, ordinary, bundle } = read(text), market = found[0] ?? null;
  // A sign that is dropped would change what was asked: "-1 Pepe", "Chart BTC + ETH", "$20".
  if (found.length > 1 || AMOUNT.test(` ${all} `) || /[\p{Sm}]|[^\P{Sc}$]|(?:^|\s)-(?=[\p{L}\p{N}$])|[@#](?![\p{L}])/u.test(raw)) return null;
  const prior: ChartWish | null = typeof last === "string" ? { market: last, asks: "chart" } : last, seen = o.strange ? null : prior, now = o.direct === false ? null : seen, bare = o.strange ? null : prior?.market ?? "BTC";
  const intro = all.match(INTRO)?.[0] ?? "", rest = all.slice(intro.length), t = rest.replace(END, "");
  if (!twice && !/(?:^|\s)-|-(?:\s|$)|\/(?:\s|$)|\p{Extended_Pictographic}/u.test(raw)) {
    if (market && ONE.test(t)) return bundle || ordinary || /[\p{Pd}/]/u.test(raw) || (/\b1\b/.test(t) && (/[.,]\s*1\b/.test(raw) || !/\s1\s+\$?\p{L}/u.test(raw))) ? null : { market, asks: "chart" };
    const view = t.startsWith("read ") ? t.replace(/ to me$/, "") : t; if (market && (VIEW.test(view) || PRICE.some((rule) => rule.test(t)))) return { market, asks: "chart" };
    if (now && !o.pending) {
      const same = /^(?:(?:do|show me) the )?same for (@|ether)$/.exec(t), next = same && !ordinary ? (same[1] === "ether" ? "ETH" : market) : null; if (next) return { market: next, asks: now.asks };
      if (!market && /^how often (?:did you get the direction right|was that direction right)(?: please)?$/.test(rest)) return { market: now.market, asks: "sides" };
      if (!market && /^(?:say|read|repeat) (?:that|it)(?: out)?(?: to me| again)?$/.test(t)) return { ...now };
    }
    if (COUNT.test(rest)) { const of = market ?? now?.market; return of ? { market: of, asks: "sides" } : null; }
    if (!market && seen && /^(?:(?:show me|read me|bring up|open) )?(?:(?:the|that|this) )?chart(?: again)?$/.test(t)) return { market: seen.market, asks: "chart" };
    if (LEVELS.some((rule) => rule.test(t.replace(/^(?:if you are the one|read out|tell me) /, "")))) { const of = market ?? bare; return of ? { market: of, asks: "sides" } : null; }
  }
  const s = ` ${all} `, sides = SIDES.test(s) && (ASKS.test(s) || /\?\s*$/.test(text) || CHART.test(s)); if (!sides && !CHART.test(s) && !(market && / how (is|are) .* (doing|looking|going) /.test(s))) return null;
  if (NEVER.test(all) || OWN.test(all) || stranger(all, raw) || orders(raw)) return null;
  // Where a coin could stand, "it" is the chart that stands there: without one the agent knows better what was meant. In "is it a good time" it is nothing.
  if (sides) { const it = / ((long|short|on|of|for|about|with|buy|sell|hold) it|that one|this one) /.test(s) && !market && (o.pending || !seen), of = it ? null : market ?? bare; return of ? { market: of, asks: "sides" } : null; }
  return market ? { market, asks: "chart" } : seen && all.split(" ").length < 8 ? { market: seen.market, asks: "chart" } : null;
}
