"use client";
/**
 * THE RANKING. The table comes first and says everything: who is ranked with real money, who only shows a return, who has
 * none yet and why. Over it the field shows the same distances, one flag for each, from the chalk line of nought.
 */
import { useCallback, useMemo, useState, type SyntheticEvent } from "react";
import { useWired } from "@/components/WiredProvider";
import type { Seat } from "../../engine/api";
import { useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { Face, Fold, Gold, Mist, Row, Rows, Say as Head, Trouble } from "../../kit";
import { HOW_RETURNS_ARE_MEASURED, readRanking, type RankingRow, type RetiredRow } from "../../logic/board-rows";
import { useLooks } from "../../logic/looks";
import { agentHref } from "../../logic/place";
import { useBoard } from "../../logic/useBoard";
import { lookOf, type Look } from "../../look";
import { useSpoken, useWords, Spoken } from "../../words";
import { comma } from "../../logic/line";
import { useAlone } from "./alone";
import { useCalled } from "./called";
import { Edge } from "./edge";
import { Field } from "./field";
import { knownNone } from "./heed";
import { WORD_HREF } from "./last-word";
import { Tied } from "./tied";
import { AGENTS } from "./words";

const FIRST = 25;
/** The figure alone goes to the right. A reason instead of a figure is a sentence, and stands under the name. Without a page there is no address to grow a face from, only a place in the table: that face would change with the table, so it grows from the name. */
function Ranked({ r, look, place, called }: { r: RankingRow; look: (slug: string) => Look; place: number | null; /** What the others call it, where several bear its name. */ called: string | null }) {
  const say = useWords("agents", AGENTS), spoken = useSpoken(), { wired } = useWired(), n = r.displayedReturn, how = [r.mine ? say("yours") : called ?? "", r.owner ?? "", r.how ?? "", n === null && r.words === r.trades ? "" : r.trades.split(", ").map(spoken).join(", ").replace(/(\d) /g, "$1\u00a0")].filter(Boolean).join(", "), now = r.stamp === "Paper" ? say("nowPractice") : r.stamp === "Inactive" ? say("notRunning") : "", words = spoken(r.words), brief = n === null && !!how && !now && words.length < 25;
  return <Row title={r.a.name} current={r.mine} tone={n === null || n === 0 ? undefined : n > 0 ? "more" : "less"} href={r.opens ? agentHref(r.a.slug) : undefined} art={<span className="ag-r-art" data-slug={r.a.slug}>{place !== null && <b className="ag-r-place">{place}</b>}<Tied on={!r.mine && wired.includes(r.a.slug)}>{r.opens ? <Face slug={r.a.slug} look={look(r.a.slug)} size={48} /> : <Face slug={r.a.name} look={lookOf(r.a.name)} size={48} />}</Tied></span>}
    under={<>{how}{now && <span className="ag-r-now">{now}</span>}{n === null && (brief ? <>, <span className="ag-wood">{`${words[0]!.toLowerCase()}${words.slice(1)}`.replaceAll(" ", "\u00a0")}</span></> : <span className="ag-r-now">{words}</span>)}</>} right={n === null ? undefined : r.words} rightUnder={n !== null && r.practice ? <span className="ag-wood">{say("practice")}</span> : undefined} />;
}
function Retired({ r }: { r: RetiredRow }) {
  const say = useWords("agents", AGENTS); return <Row title={r.name} under={<Counted>{r.trades}</Counted>} right={<Spoken>{r.words}</Spoken>} rightUnder={r.practice ? <span className="ag-wood">{say("practice")}</span> : r.pnl ?? undefined} href={r.slug ? agentHref(r.slug) : undefined} tone="quiet" note={undefined} />;
}

/** "3 trades, 2 practice trades": each count by itself, so that every language can say it. */
function Counted({ children }: { children: string }) { const spoken = useSpoken(); return <>{children.split(", ").map(spoken).join(comma())}</>; }

export function Ranking() {
  const say = useWords("agents", AGENTS), spoken = useSpoken(), { live, mine, mineSlug, clockShell, account, owner } = useOwner(), { wired } = useWired(), board = useBoard({ agents: live.agents, mine: mine ?? null, retired: live.retired }), [long, setLong] = useState(FIRST), [old, setOld] = useState(FIRST);
  const ranking = useMemo(() => readRanking({ rows: board.rows, folded: board.folded, mineSlug: mineSlug ?? null, nowSec: board.nowSec, read: live.reads.board, retiredAgents: live.retiredAgents }), [board.rows, board.folded, mineSlug, board.nowSec, live.reads.board, live.retiredAgents]);
  const none = knownNone(account, owner.kind);
  const slugs = useMemo(() => ranking.groups.flatMap((g) => g.rows.map((r) => r.a.slug)), [ranking.groups]), look = useLooks(slugs), called = useCalled(live.agents), flags = ranking.strip?.flags ?? NONE, own = flags.find((f) => f.mine) ?? null;
  const seat = useMemo<Seat | null>(() => (mineSlug && slugs.includes(mineSlug) ? { id: mineSlug, look: look(mineSlug), doing: "awake", mine: true } : null), [mineSlug, slugs, look]); useAlone("field", seat);
  // The table and the field point at each other: the flag of the row under the finger says whose it is.
  const [near, setNear] = useState<string | null>(null), point = (e: SyntheticEvent) => setNear((e.target as HTMLElement).closest(".mw-row")?.querySelector<HTMLElement>("[data-slug]")?.dataset.slug ?? null), leave = () => setNear(null);
  const toMine = useCallback(() => { setLong((n) => Math.max(n, (own?.place ?? 0) + 3)); setTimeout(() => document.querySelector(".ag-rank [data-current]")?.scrollIntoView({ block: "center", behavior: "smooth" }), 60); }, [own]);
  return <>
    <Field flags={flags} look={look} near={near} />
    <OnHill label={say("ranking")} title={say("ranking")} top={306} className="ag ag-rank">
      <Edge value="ranking" />
      {ranking.state === "unread" ? <Mist>{ranking.words}</Mist> : ranking.state === "refused" ? <Trouble onRetry={() => clockShell.refreshReads("board")}>{ranking.words}</Trouble> : <>
        {ranking.words && <Head as="h2" size="m">{ranking.words}</Head>}
        {ranking.state === "empty" && <p className="ag-none"><Gold href={none ? "/create" : WORD_HREF.now}>{say(none ? "makeYours" : "toNow")}</Gold></p>}
        {ranking.groups.map((g) => <section key={g.id} className="ag-rank-g" aria-label={spoken(g.caption)} onPointerOver={point} onPointerLeave={leave} onFocus={point} onBlur={leave}>
          <p className="ag-cap"><b><Spoken>{g.caption}</Spoken></b>{g.id === "ranked" && own && own.place > 3 && <Gold small onPress={toMine}>{say("iAm", { place: own.place, of: g.rows.length })}</Gold>}</p>
          <Rows label={spoken(g.caption)}>{g.rows.slice(0, long).map((r, i) => <Ranked key={r.a.slug} r={r} look={look} place={g.id === "ranked" ? i + 1 : null} called={called(r.a.slug, r.a.name)} />)}</Rows>
          {g.rows.length > long && <p className="ag-more"><Gold onPress={() => setLong((n) => n + 40)}>{say("showMore")}</Gold></p>}
        </section>)}
        <div className="ag-rank-foot">
          {slugs.some((x) => x !== mineSlug && wired.includes(x)) && <p className="ag-small">{say("tiedWho")}</p>}
          <Fold label={say("howMeasured")}><p className="ag-long"><Spoken>{HOW_RETURNS_ARE_MEASURED}</Spoken></p></Fold>
          {ranking.retired && <Fold label={spoken(ranking.retired.caption)}>{ranking.retired.rows.length ? <><Rows label={spoken(ranking.retired.caption)}>{ranking.retired.rows.slice(0, old).map((r, i) => <Retired key={`${r.slug ?? r.name}.${i}`} r={r} />)}</Rows>{ranking.retired.rows.length > old && <p className="ag-more"><Gold onPress={() => setOld((n) => n + 40)}>{say("showMore")}</Gold></p>}</> : <p className="ag-long">{say("retiredOnlyCount")}</p>}</Fold>}
          {ranking.foot && <p className="ag-small"><Spoken>{ranking.foot}</Spoken></p>}
        </div>
      </>}
    </OnHill>
  </>;
}
const NONE: never[] = [];
