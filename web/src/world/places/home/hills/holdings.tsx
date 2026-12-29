"use client";
/**
 * WHAT I HOLD. One sentence, then one coin to a line: what it is worth, what it cost, what sells it by itself, and the word
 * that sells it. A coin that is worth nothing stays, because it was paid for. Nothing on this page sends anything: Sell puts
 * the question under its own line, and only the yes there sends it.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usd } from "@/lib/format";
import { realCashOf, usdgOrNull } from "@/terminal/account-read";
import type { LiveToken } from "@/terminal/live";
import { DASH } from "../../market/figures";
import { useFrame, useOwner } from "../../../frame/frame";
import { InSky, OnHill } from "../../../frame/hill";
import { useNow } from "../../../frame/now";
import { Art, Big, Gold, Row, Rows, Ruled, Say } from "../../../kit";
import { seedOf } from "../../../kit/hand";
import { amount } from "../../../logic/amount";
import { when } from "../../../logic/at";
import { coinHref } from "../../../logic/place";
import { OrderCard, OrderReceipt } from "../../../parts/order";
import { useSpoken, useWords } from "../../../words";
import { stateKey } from "../talk/lines";
import { HOMETALK } from "../talk/words";
import { short } from "../lines";
import { countedNoMore } from "../worth";
import { change } from "../../market/figures";
import { Shut, useAtHome, useBook, useTop } from "./book";
import { listed, share, signed } from "./figures";
import { countOf, endsOf, figure, holdingsOf, inOrder, type Holding } from "./holding";
import { useInPicture } from "./in-picture";
import { covers, listedIn, listHref, noSale, setting, type NoSale, type Reach } from "./may-sell";
import { ruleOf, ruleOnce, type CoinRule, type RuleFacts } from "./rules";
import { useStanding } from "./standing";
import { WalkLand, WalkPaper, useWalking, type Flags } from "./walk";
import { HILLS } from "./words";
import { seenIn, standsAt, walkOf } from "./worthline";

export default function Holdings() {
  const book = useBook(), say = useWords("hills", HILLS); return book === "open" ? <Open /> : <Shut book={book} label={say("label")} />;
}

type Words = ReturnType<typeof useWords<typeof HILLS>>; type Key = keyof typeof HILLS;
const MOST = { phone: 61, wide: 91 }, FLAGS = 8;

function Open() {
  const o = useOwner(), { s, feed, nowMs, checked, simulated, why } = useNow(), f = useFrame(), top = useTop(), say = useWords("hills", HILLS), talk = useWords("talk", HOMETALK), spoken = useSpoken(), standing = useStanding(), { account, chat, mine, autonomy } = o, body = o.sources.feed.body;
  const stopped = account?.status.exists !== true, past = stopped || checked, /* nobody counts it now: what it was is said with its time */ old = past || countedNoMore(s.kind), rows = body as { equity?: { cash_usdg?: unknown; vault_usdg?: unknown }[] } | null, last = rows?.equity?.at(-1) ?? null;

  // The books say when a line belongs where; a line that somebody may be reaching for stays where it is.
  const [order, setOrder] = useState<string[]>([]), all = useMemo(() => { const h = holdingsOf(body); return h && inOrder(h, order); }, [body, order]);
  useEffect(() => { const keys = all?.map((h) => h.key) ?? []; if (keys.join() !== order.join()) setOrder(keys); }, [all, order]);

  // Only what the market read knows has a page of its own.
  const { tokens } = o.live, known = useMemo(() => new Map(tokens.map((t) => [t.id.toLowerCase(), t])), [tokens]);

  // ── the way it went ──
  const seen = useMemo(() => seenIn(body), [body]), way = useMemo(() => (past ? null : walkOf(seen, f.wide ? MOST.wide : MOST.phone)), [past, seen, f.wide]), roomy = f.wide ? f.h >= 560 : f.w >= 360 && f.h >= 620;
  const drawn = useInPicture(!!way && roomy), mode = !way ? "none" : roomy && drawn !== "paper" ? "land" : "paper"; useAtHome(mode !== "land");
  const walk = useWalking(way, { usd: mine?.equity ?? null, atMs: (old ? feed?.measured?.atMs : null) ?? seen.at(-1)?.t ?? null, old }, nowMs, simulated);
  const flags = useMemo((): Flags => (way ? (feed?.trades ?? []).filter((t) => t.op === "trade" && t.id !== null && t.atMs !== null && t.atMs >= seen[0]!.t && standsAt(way.line, t.atMs) && (t.outcome === "landed" || t.outcome === "paper")).slice(0, FLAGS).map((t) => ({ t: t.atMs!, id: `trade:${t.id}`, practice: t.outcome === "paper" })) : []), [feed, seen, way]);

  // ── the money ──
  const real = realCashOf(account), cash = mine?.glance.cashUsd ?? figure(last?.cash_usdg) ?? (past || simulated ? null : real), vaults = mine?.glance.vaultUsd ?? figure(last?.vault_usdg) ?? (past || simulated ? null : usdgOrNull(account?.status.balances?.vaultUsdg));
  const n = countOf(all ?? []), paper = stopped ? o.stoppedBook?.figures?.book === "paper" : simulated, atMs = stopped ? (o.stoppedBook?.figures?.equityAt ?? null) !== null ? o.stoppedBook!.figures!.equityAt! * 1000 : seen.at(-1)?.t ?? null : feed?.measured?.atMs ?? seen.at(-1)?.t ?? null;
  // A number and its word stay on one line.
  const whole = (key: string, text: string) => <span key={key} className="hl-nb">{text}</span>;
  const parts: ReactNode[] = [...(n.coins ? [whole("coins", say(n.coins === 1 ? "coin1" : "coins", { n: n.coins }))] : []), ...(n.stocks ? [whole("stocks", say(n.stocks === 1 ? "stock1" : "stocks", { n: n.stocks }))] : []), ...(cash !== null && cash >= 0.005 ? [<Gold key="cash" href="/money">{amount(cash)}</Gold>] : []), ...(vaults !== null && vaults >= 0.005 ? [whole("vaults", say("inVaults", { usd: amount(vaults) }))] : [])];
  if (!n.coins && !n.stocks && parts.length) parts.push(whole("none", say("noCoins")));
  // Coins that nobody read are not "no coins", however well the dollars beside them were read.
  const head = all === null ? say("heldUnread") : parts.length ? say.with(old ? (paper ? "wasP" : "was") : paper ? "holdsP" : "holds", { list: listed(parts) }) : /* Nothing read is not nothing held. Practice that has only just begun has no books yet. */ cash === null && vaults === null && (past || !simulated) ? say("heldUnread") : say(past ? "wasNone" : paper ? "holdsPNone" : "holdsNone");
  const moved = !old && !simulated && mine?.chg24 !== null && mine?.chg24 !== undefined && feed?.contributionsKnown === true ? mine.chg24 : null;

  // ── what sells, and what may be sold ──
  // Quiet is not stopped: an order may still be picked up, and its card says that it runs out if it is not.
  const { settings, refreshSettings } = chat, asked = useRef(false); useEffect(() => { if (settings === null && !stopped && !asked.current) { asked.current = true; refreshSettings(); } }, [settings, stopped, refreshSettings]);
  const wayOf = mine?.mode ?? (typeof setting(settings, "strategy") === "string" ? (setting(settings, "strategy") as string) : null), basket = setting(settings, "basketSymbols"), fast = setting(settings, "trencherFastEnabled");
  const rules: RuleFacts = { state: autonomy.state, still: past || why?.code === "paused" || why?.code === "own-breaker", way: wayOf, stopBps: figure(setting(settings, "strategistStopLossBps")), takeBps: figure(setting(settings, "takeProfitBps")), fast: typeof fast === "boolean" ? fast : null, basket: Array.isArray(basket) ? new Set(basket.map(String)) : null };
  const once = ruleOnce(rules), listedNow = useMemo(() => listedIn(settings), [settings]), signedNow = account?.status.grant ?? null, reach: Reach = { practice: simulated, listed: listedNow, signed: signedNow, hunts: wayOf === "trencher" };

  // ── the question under its line ──
  const p = chat.proposal?.id === "sell" ? chat.proposal.args : null, openKey = p && all ? (all.find((h) => h.token && h.token === String(p.address ?? "").toLowerCase()) ?? all.find((h) => h.symbol.toUpperCase() === String(p.symbol ?? "").toUpperCase()))?.key ?? null : null, [lastKey, setLast] = useState<string | null>(null);
  useEffect(() => { if (openKey) setLast(openKey); }, [openKey]);
  // The question grows while the coin behind it is looked up: its two answers are brought into sight once it has.
  const { calm } = f; useEffect(() => { if (!openKey) return; const t = setTimeout(() => document.querySelector(".hl-ask .t-card")?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" }), 420); return () => clearTimeout(t); }, [openKey, calm]);
  const under = lastKey && all?.some((h) => h.key === lastKey) ? lastKey : null, word = stopped ? null : talk(stateKey(autonomy.state, { recovery: o.recovery !== null, expired: autonomy.rule === "expired", needsOwner: autonomy.needsOwnerAction })), name = mine?.name ?? o.stoppedAgent?.name ?? null;

  return <>
    {mode === "land" && walk ? <WalkLand w={walk} flags={flags} who={o.mineSlug ?? ""} nowMs={nowMs} /> : <Total usd={stopped ? o.stoppedBook?.figures?.equityUsdg ?? seen.at(-1)?.v ?? null : checked ? feed?.measured?.equityUsdg ?? null : mine?.equity ?? real} paper={paper} past={past} atMs={old ? atMs : null} nowMs={nowMs} say={say} />}
    <OnHill label={say("label")} top={top} className="hl hl-hold">
      {name && <p className="hl-state">{word ? say.with("state", { name: <span className="hl-state-n">{name}</span>, word: <span>{word}</span> }) : <span className="hl-state-n">{name}</span>}</p>}
      <Say>{head}</Say>
      {old && atMs !== null && <p className="hl-as">{say("asOf", { when: when(atMs, nowMs) })}</p>}
      {standing && <div className="hl-stand"><p><b>{standing.head}</b> {standing.why}</p>{standing.help}</div>}
      {moved !== null && <p className="hl-as"><b>{Math.abs(moved) < 0.005 ? say("dayEven") : say(moved > 0 ? "dayMore" : "dayLess", { usd: amount(Math.round(Math.abs(moved) * 100) / 100) })}</b> {say("dayNote")}</p>}
      {/* Level ground tells nothing that the big number does not. */ mode === "paper" && walk && !walk.way.flat && <WalkPaper w={walk} />}
      {!under && <OrderReceipt />}
      {all && all.length > 0 && <ul className="hl-coins" role="list" aria-label={say("held")}>
        {all.map((h) => <Coin key={h.key} h={h} token={h.token ? known.get(h.token) : undefined} say={say} nowMs={nowMs} rule={once || past ? null : ruleOf(h, rules, covers(signedNow, h.token))} no={past || (standing && s.kind !== "silent") ? "still" : noSale(h, reach)} wood={paper} open={openKey === h.key} under={under === h.key} />)}
      </ul>}
      {once && !(once === "off" && standing) && all?.some((h) => h.kind !== "thinking") && <p className="hl-rule">{say(ONCE[once])}</p>}
      <div className="hl-money"><Rows>
        <Row title={stopped ? say(paper ? "lastPaper" : "lastCash") : spoken(autonomy.moneyLabel)} right={cash === null ? DASH : usd(cash)} under={cash === null ? say("notRead") : undefined} />
        {vaults !== null && vaults < 0.005 ? null : <Row title={say("vaults")} right={vaults === null ? DASH : usd(vaults)} under={vaults === null ? say("notRead") : undefined} />}
        {simulated && !past && <Row title={say("realHere")} right={real === null ? DASH : usd(real)} under={real === null ? say("notRead") : undefined} />}
      </Rows></div>
      <div className="hl-do">{!stopped && <Gold href="/deposit">{say("addMoney")}</Gold>}<Gold href="/withdraw">{say("takeOut")}</Gold></div>
    </OnHill>
  </>;
}

const ONCE = { off: "ruleOff", practice: "rulePractice", unread: "ruleUnread", huntSlow: "ruleHuntSlow", huntFast: "ruleHuntFast", unknown: "ruleUnknown" } as const satisfies Record<NonNullable<ReturnType<typeof ruleOnce>>, Key>;
const RULE = { none: "ruleNone", noneMind: "ruleNoneMind", noCost: "ruleNoCost", oldPrice: "ruleOldPrice", curve: "ruleCurve", venue: "ruleVenue", uncovered: "ruleUncovered", open: "ruleOpen", trim: "ruleTrim" } as const satisfies Partial<Record<CoinRule["key"], Key>>;
function ruleSaid(r: CoinRule, say: Words): string {
  switch (r.key) {
    case "both": return say("ruleBoth", { fall: share(r.at), rise: share(r.rise) });
    case "fall": return say("ruleFall", { fall: share(r.at) }); case "fallPast": return say("ruleFallPast", { fall: share(r.at) });
    case "rise": return say("ruleRise", { rise: share(r.at) }); case "risePast": return say("ruleRisePast", { rise: share(r.at) });
    default: return say(RULE[r.key]);
  }
}
/** Why one cannot be sold on a word, and what helps besides taking it out. */
const NO: Record<NoSale, readonly [why: Key, help?: readonly [Key, string]]> = {
  worthless: ["noWorth"], unweighed: ["noWeight"], thinking: ["noThinking"], shared: ["sharedName"], oddName: ["noOddName"], hunted: ["noHunted"], unlisted: ["noUnlisted", ["addCoin", "/settings#token"]],
  uncovered: ["noUncovered", ["signNew", "/grant#resign"]], curveUnsigned: ["noUncovered", ["signNew", "/grant#resign"]], curvePractice: ["noCurvePractice"],
};
/** Whatever is worth something can leave with the owner's own key. What is practised was never there to leave. */
const LEAVES = new Set<NoSale>(["unweighed", "shared", "oddName", "hunted", "unlisted", "uncovered", "curveUnsigned"]);

/** One coin. `no` is "still" while something holds everything back: that is said once, over all of them. */
function Coin({ h, token, say, nowMs, rule, no, wood, open, under }: { h: Holding; token: LiveToken | undefined; say: Words; nowMs: number; rule: CoinRule | null; no: NoSale | "still" | null; wood: boolean; open: boolean; under: boolean }) {
  const { chat } = useOwner(), name = h.name ? short(h.name) : say("noName"), ends = endsOf(h), sell = useRef<HTMLSpanElement>(null), was = useRef(open);
  // The question is gone and nothing else took the keyboard: it goes back to the word that asked.
  useEffect(() => { if (was.current && !open && (!document.activeElement || document.activeElement === document.body)) sell.current?.querySelector("button")?.focus({ preventScroll: true }); was.current = open; }, [open]);
  const ask = () => { if (open) { chat.setProposal(null); return; } chat.setProposal({ id: "sell", args: { symbol: h.symbol, ...(h.token ? { address: h.token } : {}), ...(h.name ? { name: h.name } : {}) } }); };
  const oldAt = h.kind === "stock" && token?.feedUpdatedAt ? token.feedUpdatedAt * 1000 : null, why = no && no !== "still" ? NO[no] : null, help = why?.[1];
  return <li className="hl-coin" data-key={h.key} data-open={open || undefined}>
    <span className="hl-art"><Art name={wood ? "woodCoin" : "coin"} size={48} text={(h.name ?? "?").replace(/^\$/, "").slice(0, 5)} /></span>
    <p className="hl-name" data-long={name.length > 11 ? "2" : name.length > 8 ? "1" : undefined}>{token ? <Gold href={coinHref(h.token!)}>{name}</Gold> : name}</p>
    <p className="hl-worth">{h.worthUsd === null ? DASH : usd(h.worthUsd)}</p>
    <div className="hl-was">
      {ends && <p><span className="mw-num" translate="no">{ends}</span></p>}
      {h.kind === "thinking" ? <p>{say("kept")}</p> : <>
        {h.made ? <p className="hl-made" data-way={h.made.way}>{signed(h.made.usd, h.made.way)} ({change(h.made.pct)})</p> : h.worthUsd === null ? <p>{say("worthUnread")}</p> : h.old ? <p>{oldAt ? say("priceFrom", { when: when(oldAt, nowMs) }) : say("oldPrice")}</p> : null}
        <p>{h.costUsd === null ? say("costUnknown") : say(h.costSure ? "costOf" : "costAbout", { usd: usd(h.costUsd) })}</p></>}
    </div>
    {no === null && <span className="hl-sell" ref={sell}><Gold onPress={ask} expanded={open} label={say("sellOf", { coin: ends ? `${name}, ${ends}` : name })}>{say("sell")}</Gold></span>}
    {(why || rule) && <p className="hl-why">{why ? <>{say(why[0])} {help ? <><Gold small href={no === "unlisted" ? listHref(h.token) : help[1]}>{say(help[0])}</Gold> </> : null}{no !== "still" && no && !wood && LEAVES.has(no) ? <Gold small href="/withdraw">{say("takeOut")}</Gold> : null}{rule && !SAID.has(rule.key) && no !== "worthless" && no !== "thinking" ? <> {ruleSaid(rule, say)}</> : null}</> : rule ? ruleSaid(rule, say) : null}</p>}
    {(open || under) && <div className="hl-ask">{open ? <OrderCard /> : null}<OrderReceipt /></div>}
    <Ruled seed={seedOf(h.key)} />
  </li>;
}
/** Not said beside a reason that says the same. */
const SAID = new Set<CoinRule["key"]>(["uncovered"]);

/** Where nobody walks: the same figure, with what kind of figure it is. */
function Total({ usd: n, paper, past, atMs, nowMs, say }: { usd: number | null; paper: boolean; past: boolean; atMs: number | null; nowMs: number; say: Words }) {
  if (n === null && atMs === null) return null; const text = n === null ? DASH : usd(n), time = atMs === null ? null : when(atMs, nowMs), under = paper ? say("inPracticeAt", { when: time ?? say("now") }) : time;
  return <InSky className={past ? "hl-sky hl-past" : "hl-sky"}><div className="hl-fig"><Big label={under ? say("walkAt", { usd: text, when: under }) : text} roll>{text}</Big>{under && <p className="hl-when mw-air" aria-hidden="true">{under}</p>}</div></InSky>;
}
