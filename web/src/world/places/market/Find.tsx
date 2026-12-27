"use client";
/** FINDING. One line to write on, and under it whatever has that name or that address: coins, stocks and agents alike. Whatever stands first is in the glass, and Enter opens it. */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useFrame, useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { Art, Face, Gold, Mist, Quill, Say } from "../../kit";
import { Touch } from "../../kit/touch";
import { draftLook } from "../../logic/looks";
import type { FoundRow } from "../../logic/coins";
import type { AnyRow } from "../../logic/market-rows";
import { agentHref, coinHref } from "../../logic/place";
import { lookOf } from "../../look";
import { useWords } from "../../words";
import { Art as Drawn, doubts } from "./both";
import { ends, endsSaid, heaps } from "./figures";
import { idOf, nameOf, slugOf, type Agent, type Coin, type First, type Group } from "./found";
import { AgentLine, Elsewhere } from "./found-lines";
import { Glass, LooseString } from "./glass";
import { Lantern, type Light } from "./lantern";
import { PullWith } from "./pulls";
import { CoinLine, Heads, LaunchLine, Line, StockLine } from "./rows";
import { bring } from "./scroll";
import { addressesIn, agentIn, namesakes, tradeIn } from "./seek";
import { Sky, SKY } from "./Sky";
import { thingsOf } from "./things";
import { useFound } from "./useFound";
import { LISTS } from "./useMarket";
import { MARKET } from "./words";
import { BOTH } from "./words-both";
import { FIND } from "./words-find";

const FIRST = 12, MOST = 200, NONE: never[] = [], SCAN = "https://robinhoodchain.blockscout.com/tx/";
/** What was looked for last: for whoever comes back from a page they opened here, and for a page that is built anew under somebody's hands. */
let kept = "", open = false;

export function Find() {
  const say = useWords("find", FIND), names = useWords("market", MARKET), both = useWords("coins", BOTH), { world, wide, go, back, memory, tell, offered } = useFrame(), { mineSlug, clockShell } = useOwner();
  const [q, setQ] = useState(() => (memory.back || open ? kept : "")), [long, setLong] = useState<Group[]>([]), page = useRef<HTMLDivElement>(null), query = q.trim(), idle = query === "", field = () => page.current?.querySelector("input");
  const { here, nowMs, holds, found, close, first, stars, starred, busy, priced, knows, coinsWait, coinsOut, agentsWait, agentsOut } = useFound(query);
  useEffect(() => { kept = q; setLong([]); }, [q]);
  useEffect(() => { world.go("market", wide ? "" : "list"); }, [world, wide]);
  useEffect(() => { open = true; const f = field(); f?.setAttribute("enterkeyhint", "search"); if (f && f === document.activeElement) f.setSelectionRange(f.value.length, f.value.length); return () => { open = false; }; }, []);

  /** Pasted text brings a whole address or a link of ours along, and that opens at once. What is typed letter by letter waits for Enter. */
  const write = (next: string) => {
    const pasted = next.length - q.length > 20; setQ(next); if (!pasted) return; kept = next; const all = addressesIn(next, offered.finder), slug = agentIn(next);
    if (all.length === 1 && !tradeIn(next)) go(coinHref(all[0]!)); else if (!all.length && slug && knows(slug)) go(agentHref(slug));
  };
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const at = e.target as HTMLElement, line = field(), rows = [...(page.current?.querySelectorAll<HTMLElement>("a.mk-row-in") ?? [])], i = rows.indexOf(at), to = (el?: HTMLElement | null) => { if (!el) return; e.preventDefault(); el.focus({ preventScroll: true }); bring(el); };
    if (e.key === "ArrowDown" && (at === line || i >= 0)) to(rows[i + 1]); else if (e.key === "ArrowUp" && i >= 0) to(rows[i - 1] ?? line);
    // On a phone Enter only puts the keyboard away, so that what was found can be seen; a whole address opens.
    else if (e.key === "Enter" && at === line) { e.preventDefault(); if (first && (matchMedia("(pointer: fine)").matches || addressesIn(query, offered.finder).length)) { kept = q; go(first.href); } else line?.blur(); }
    // Escape leaves a page from everywhere but a line somebody writes on. This page is that line: what is written goes first, then the page.
    else if (e.key === "Escape" && at === line) { e.preventDefault(); if (q) setQ(""); else back(); }
    else if (i >= 0 && line && e.key.length === 1 && e.key !== " ") line.focus({ preventScroll: true });
  };

  // On a wide window whatever was found hangs in the evening, and nothing else does.
  const shown = useMemo(() => (idle ? [...stars, ...(busy.length ? busy : priced)] : [...found.stocks.map((h) => h.it), ...found.coins.flatMap((h) => h.it.row ?? [])]).slice(0, SKY.wide), [idle, stars, busy, priced, found]);
  const up = useMemo(() => (wide ? thingsOf(shown, "h24", holds, names("noName")) : NONE), [wide, shown, holds, names]);
  const lights = useMemo(() => new Map(heaps(shown.map((r) => (r.kind === "stock" ? null : r.kind === "launch" ? r.addresses : r.spans.h24.buyers)), 1).map((l, i) => [shown[i]!.id, l as Light])), [shown]);

  // The ear hears what was found once the writing has stopped.
  const counted = say("counted", { coins: found.coins.length === 1 ? say("oneCoin") : say("nCoins", { n: found.coins.length }), stocks: found.stocks.length === 1 ? say("oneStock") : say("nStocks", { n: found.stocks.length }), agents: found.agents.length === 1 ? say("oneAgent") : say("nAgents", { n: found.agents.length }) });
  useEffect(() => { if (idle) return; const t = setTimeout(() => tell(found.many ? counted : say("none")), 700); return () => clearTimeout(t); }, [idle, counted, found.many, tell, say, query]);

  /** A coin the finder sees: on which chain, and what is not certain about it. */
  const ofFinder = (r: FoundRow, light: Light) => { const no = doubts(r, both); return { art: <Drawn r={r} light={light} />, more: no.length ? <p className="mk-unsure">{no.join(", ")}</p> : undefined }; };
  const row = (r: AnyRow, by?: string): ReactNode => {
    const now = !!by && r.id === first?.id, light = lights.get(r.id) ?? 1;
    return r.kind === "stock" ? <StockLine key={r.id} row={r} nowMs={nowMs} say={names} q={by} current={now} /> : r.kind === "coin" ? <CoinLine key={r.id} row={r} order="traded" span="h24" light={light} nowMs={nowMs} say={names} q={by} current={now} {...("chain" in r ? ofFinder(r as FoundRow, light) : {})} /> : <LaunchLine key={r.id} row={r} light={light} nowMs={nowMs} say={names} q={by} current={now} />;
  };
  const heads = <Heads cols={[names("colValue"), names("colPool"), names("colTraded")]} last={names("colAddress")} />, cut = <T,>(id: Group, all: readonly T[]) => all.slice(0, long.includes(id) ? MOST : FIRST);
  const part = (id: Group, many: number, lines: ReactNode[], before: ReactNode = null) => (many ? <section key={id} aria-label={say(id)} className="mk-found"><h2 className="mk-part">{say(id)}</h2>{before}<ul className="mk-rows">{lines}</ul>
    {many > lines.length && !long.includes(id) ? <p className="mk-or"><Gold small onPress={() => setLong((l) => [...l, id])}>{say("more", { n: Math.min(many, MOST) - lines.length })}</Gold></p> : null}</section> : null);
  const parts: Record<Group, (all: { coins: readonly Coin[]; stocks: readonly AnyRow[]; agents: readonly Agent[] }) => ReactNode> = {
    coins: ({ coins }) => { const some = cut("coins", coins), same = namesakes(coins.map(nameOf)); return part("coins", coins.length, some.map((c) => (c.row ? row(c.row, query) : <Elsewhere key={c.id} coin={c} q={query} say={say} current={c.id === first?.id} />)), <>{same > 1 ? <p className="mk-old">{say("namesakes", { n: same })}</p> : null}{some.some((c) => c.row?.kind === "coin") ? heads : null}</>); },
    stocks: ({ stocks }) => part("stocks", stocks.length, cut("stocks", stocks).map((r) => row(r, query))),
    agents: ({ agents }) => part("agents", agents.length, cut("agents", agents).map((a) => <AgentLine key={`${a.live ? "" : "gone "}${slugOf(a)}`} a={a} q={query} say={say} current={slugOf(a) === first?.id} nowMs={nowMs} />)),
  };
  const hits = { coins: found.coins.map((h) => h.it), stocks: found.stocks.map((h) => h.it), agents: found.agents.map((h) => h.it) };
  const again = (what: "discoveries" | "board") => <Gold small onPress={() => clockShell.refreshReads(what)}>{say("again")}</Gold>;

  return <>
    {wide ? <Sky things={up} lit above={null} /> : null}
    <OnHill label={say("title")} title={say("title")} top="full" className="mk mk-find">
      <div ref={page} onKeyDown={keys}>
        <div className="mk-seek">
          <Glass id={idle ? "you" : first?.id ?? "none"}><Within idle={idle} first={first} slug={mineSlug ?? null} /></Glass>
          <div className="mk-seek-in"><Quill value={q} onChange={write} label={say("ask")} placeholder={say("hint")} autoFocus={!memory.back} name="search" hint={wide && first ? say("enter", { name: first.name }) : undefined} />
            {idle ? null : <Touch onPress={() => { setQ(""); field()?.focus({ preventScroll: true }); }} label={say("clear")} className="mk-clear"><Art name="close" size={26} /></Touch>}</div>
        </div>
        <PullWith here={here}>{idle ? <>
          {stars.length ? <section className="mk-found"><h2 className="mk-part">{say("stars")}{starred > stars.length ? <Gold small href={LISTS.starred}>{say("allStars", { n: starred })}</Gold> : null}</h2><ul className="mk-rows">{stars.map((r) => row(r))}</ul></section> : null}
          {coinsWait ? <Mist>{say("reading")}</Mist> : busy.length ? <section className="mk-found"><h2 className="mk-part">{say("busiest")}</h2>{heads}<ul className="mk-rows">{busy.map((r) => row(r))}</ul></section>
            : <>{coinsOut ? <p className="mk-old">{say("noCoins")} {again("discoveries")}</p> : null}{priced.length ? <section className="mk-found"><h2 className="mk-part">{say("stocks")}</h2><ul className="mk-rows">{priced.map((r) => row(r))}</ul></section> : null}</>}
        </> : <>
          {found.whole.length ? <ul className="mk-rows mk-found">{found.whole.map((a) => <Line key={a} id={a} href={coinHref(a)} said={say("openLabel", { address: endsSaid(a) })} current={a === first?.id} art={<Lantern seed={a} size={34} light={0} />} name={say("open", { address: ends(a) })} under={<span className="mk-who">{say("openWhy")}</span>} />)}</ul> : null}
          {found.order.map((id) => parts[id](hits))}
          {found.many || found.whole.length ? null : coinsWait || agentsWait ? <Mist>{say("reading")}</Mist> : <Nothing q={query} say={say}>{close && (close.coins.length || close.stocks.length || close.agents.length) ? <><p className="mk-close">{say("close")}</p>{(["coins", "stocks", "agents"] as const).map((id) => parts[id](close))}</> : null}</Nothing>}
          {coinsOut && !tradeIn(query) ? <p className="mk-old mk-short">{say("noCoins")} {again("discoveries")}</p> : null}{agentsOut ? <p className="mk-old mk-short">{say("noAgents")} {again("board")}</p> : null}
        </>}</PullWith>
      </div>
    </OnHill>
  </>;
}

/** Nothing has that name, and what to do then. It never says that there is no such coin: only that none of our lists has it. */
function Nothing({ q, say, children }: { q: string; say: ReturnType<typeof useWords<typeof FIND>>; children: ReactNode }) {
  const trade = /0x[0-9a-f]{64}/i.exec(q)?.[0] ?? null, begun = /^0x[0-9a-f]*$/i.test(q);
  return <div className="mk-nothing"><Say as="h2" size="m">{say(trade ? "aTrade" : begun ? "noneAddress" : "none")}</Say><p className="mw-why">{say(trade ? "aTradeWhy" : begun ? "noneAddressWhy" : "noneWhy")}{trade ? <> <Gold small href={SCAN + trade}>{say("onChain")}</Gold></> : null}</p>{children}</div>;
}
/** Who is in the glass. Before anything is written: the owner's agent, looking. */
function Within({ idle, first, slug }: { idle: boolean; first: First | null; slug: string | null }) {
  const [guest] = useState(() => draftLook() ?? lookOf(""));
  if (idle) return <Face slug={slug} look={slug ? undefined : guest} size={92} mood="wonder" drawn />;
  if (!first) return <LooseString />;
  return first.kind === "agents" ? <Face slug={first.id} size={92} mood="glad" /> : <Lantern seed={first.id} kind={first.kind === "stocks" ? "stock" : "coin"} size={56} light={3} ink={2.6} />;
}
