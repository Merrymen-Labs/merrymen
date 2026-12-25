"use client";
/** WHAT THE SCOUT READ. A machine looks at young coins and says which it likes and why. Whoever may not see that sees how many there are, and what is missing: signing in, holding more, or our own reading. */
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { count } from "@/lib/format";
import { useFrame, useOwner, useWorld } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { Big, Fold, Gold, Mist, Plate, Say, Trouble } from "../../kit";
import type { CoinRow } from "../../logic/market-rows";
import { coinHref } from "../../logic/place";
import { useAlpha, type Item, type Wire } from "../../logic/useAlpha";
import { agoWords, msOf } from "../../logic/when";
import { useWords } from "../../words";
import { rowsOf } from "./coin-read";
import type { Light } from "./lantern";
import { CoinLine, Heads } from "./rows";
import { siteSaid } from "./site";
import { Sky, SKY, type Thing } from "./Sky";
import { Sure } from "./sure";
import { thingsOf } from "./things";
import { leaveTrail } from "./trail";
import { useMarket } from "./useMarket";
import { MARKET } from "./words";
import { SCOUT } from "./words-scout";

type Shut = Extract<Wire, { locked: true }>;
type Open = Extract<Wire, { locked: false }>;
type Read = { row: CoinRow; raw: Item };
/** The longer it burns, the surer the scout. What it passed on hangs unlit. */
const lightOf = (sure: number | null): Light => (sure === null ? 2 : sure >= 4 ? 3 : sure >= 3 ? 2 : 1);

export function Scouted() {
  const say = useWords("scout", SCOUT), names = useWords("market", MARKET), world = useWorld(), { wide } = useFrame(), { state, refresh, revision } = useAlpha(), { market, holds, nowMs } = useMarket();
  // While somebody has it looked up again, what was known stays where it is.
  const had = useRef<Wire | null>(null); if (state.kind !== "loading") had.current = state.kind === "ok" ? state.wire : null; const wire = state.kind === "ok" ? state.wire : had.current, busy = state.kind === "loading";
  useEffect(() => { world.go("market", ""); }, [world]);
  // Names are judged against everything we know of, so a coin that took somebody else's name says so here too.
  const read = useMemo(() => {
    if (!wire || wire.locked) return null; const rows = new Map(rowsOf([...wire.picks, ...wire.passed], nowMs).map((r) => [r.id, r])), known = new Map(market.trending.rows.map((r) => [r.id, r])), of = (all: Item[]): Read[] => all.flatMap((raw) => { const id = raw.token.toLowerCase(), row = rows.get(id); return row ? [{ row: { ...row, sharedName: known.get(id)?.sharedName ?? row.sharedName }, raw }] : []; });
    return { picks: of(wire.picks), passed: of(wire.passed) };
  }, [wire, market.trending.rows, nowMs]);
  useEffect(() => { if (read) leaveTrail([...read.picks, ...read.passed].map((r) => r.row.id)); }, [read]);

  const sky = useMemo((): Thing[] | null => {
    if (!wire) return null; const most = wide ? SKY.wide : SKY.phone;
    // Behind the lock there is only how many: lanterns without a name, as many lit as it likes.
    if (wire.locked) { const lit = Math.min(wire.picks, most), dark = Math.min(wire.passed, most - lit); return Array.from({ length: lit + dark }, (_, i) => ({ id: `scout:${i}`, name: "", tag: "", seed: `scout${i * 7}`, kind: "coin", up: null, size: i < lit ? 3 : 1, light: i < lit ? 3 : 0 }) as Thing); }
    const all = [...read!.picks, ...read!.passed].slice(0, most), sure = new Map(read!.picks.map((r) => [r.row.id, lightOf(r.raw.verdict?.conviction ?? null)])); return thingsOf(all.map((r) => r.row), "h24", holds, names("noName")).map((t) => ({ ...t, light: sure.get(t.id) ?? 0 }));
  }, [wire, read, wide, holds, names]);
  const n = wire ? (wire.locked ? wire.picks + wire.passed : read!.picks.length + read!.passed.length) : 0, likes = wire ? (wire.locked ? wire.picks : read!.picks.length) : 0, looked = wire && !wire.locked && wire.verdictsWhy === null || wire?.locked;

  return <>
    <Sky things={sky} lit={!!wire} above={null} top={300} />
    <OnHill label={say("title")} title={say("title")} top={300} className="mk mk-scouted">
      {!wire ? (busy ? <Mist>{say("reading")}</Mist> : <Trouble onRetry={refresh} retry={say("again")}>{say("failed")}</Trouble>) : <>
        {n > 0 && looked ? <Say as="h1" size="l">{n === 1 ? say("readOne") : say("read", { n })} {n === 1 ? say(likes ? "likesIt" : "likesNot") : likes === 0 ? say("likesNone") : likes === 1 ? say("likesOne") : say("likes", { n: likes })}</Say> : <Say as="h1" size="l">{say("idle")}</Say>}
        {wire.locked ? <Gate wire={wire} say={say} refresh={refresh} busy={busy} twice={revision > 0} /> : <Desk wire={wire} read={read!} nowMs={nowMs} say={say} names={names} />}
      </>}
      <End say={say} />
    </OnHill>
  </>;
}
type Words = ReturnType<typeof useWords<typeof SCOUT>>;
function End({ say }: { say: Words }) { const { back } = useFrame(); return <p className="mk-back"><Gold onPress={back}>{say("back")}</Gold></p>; }

/** Three different reasons, each with its own way on. Only one of them is about what they hold, and ours is never said as theirs. */
function Gate({ wire, say, refresh, busy, twice }: { wire: Shut; say: Words; refresh: () => void; busy: boolean; twice: boolean }) {
  const { mine } = useOwner(), exact = count(wire.need.tokens);
  return <>
    <section className="mk-gate" aria-label={say("forWho")}>
      <p>{say("forWho")}</p>
      <div className="mk-need"><Big size={52} tone="name" label={exact}>{exact}</Big><Gold href={coinHref(wire.token.address.toLowerCase())}>{say("token")}</Gold></div>
      <p aria-live="polite">{say(wire.why === "sign-in" ? "signIn" : wire.why === "unreachable" ? "unread" : twice && !busy ? "lessStill" : "less")} <i>{say("together")}</i></p>
      <div className="mk-gate-do">{wire.why === "sign-in" ? <Plate href="/create">{say("connect")}</Plate> : <Plate onPress={refresh} busy={busy}>{say(wire.why === "unreachable" ? "again" : "look")}</Plate>}{wire.why === "balance" && mine ? <Gold small href="/settings#holder">{say("other")}</Gold> : null}</div>
    </section>
    <h2 className="mk-part">{say("inside")}</h2><ul className="mk-in">{(["inA", "inB", "inC"] as const).map((k) => <li key={k}>{say(k)}</li>)}</ul>
    <p className="mk-small">{say("note")}</p>
  </>;
}

function Desk({ wire, read, nowMs, say, names }: { wire: Open; read: { picks: Read[]; passed: Read[] }; nowMs: number; say: Words; names: ReturnType<typeof useWords<typeof MARKET>> }) {
  const at = msOf(wire.fetchedAt), judged = wire.verdictsWhy === null, told = [at === null || !judged ? "" : say("ago", { ago: agoWords(at, nowMs) }), wire.indexUnreachable ? say("noIndex") : wire.truncated || wire.degraded ? say("cut") : "", wire.researched ? "" : say("noSites")].filter(Boolean), heads = <Heads cols={[names("colValue"), names("colPool"), names("colTraded")]} last={names("colAddress")} />;
  const line = ({ row, raw }: Read, liked: boolean): ReactNode => { const n = raw.verdict?.conviction ?? null, site = siteSaid(raw.research, say); return <CoinLine key={row.id} row={row} order="traded" span="h24" light={liked ? lightOf(n) : 0} nowMs={nowMs} say={names} more={(liked && row.opinion) || site ? <div className="mk-take">{liked && n !== null ? <Sure n={n} said={say("sureSaid", { n })} /> : null}{liked && row.opinion ? <p>{row.opinion.reason}</p> : null}{site ? <p className="mk-site">{site}</p> : null}</div> : null} />; };
  return <>
    {told.length ? <p className="mk-old">{told.join(" ")}</p> : null}
    {read.picks.length ? <>{heads}<ul className="mk-rows mk-takes">{read.picks.map((r) => line(r, true))}</ul></> : <Say as="h2" size={judged ? "s" : "m"}>{say(wire.verdictsWhy === "no-model" ? "noModel" : wire.verdictsWhy === "model-failed" ? "modelFailed" : "nonePicked")}</Say>}
    {judged && read.passed.length ? <Fold label={read.passed.length === 1 ? say("passedOne") : say("passed", { n: read.passed.length })}>{heads}<ul className="mk-rows mk-takes">{read.passed.map((r) => line(r, false))}</ul></Fold> : null}
    {read.picks.length || (judged && read.passed.length) ? <p className="mk-small">{say("note")}</p> : null}
  </>;
}
