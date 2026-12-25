"use client";
/**
 * JUST NOW: what everybody just did, as sentences, with the agent's own reason. Whoever did it walks in on the path and
 * holds up the coin; the page says every word of it. Practice lies folded and is never counted with real trades.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFrame, useOwner, useTouched } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { Fold, Gold, Mist, Say as Head, Trouble, useCalm } from "../../kit";
import { useLooks } from "../../logic/looks";
import { readNews, type NewsOrder, type NewsRow, type Show } from "../../logic/news-rows";
import { agentHref, coinHref } from "../../logic/place";
import { useFeed } from "../../logic/useFeed";
import { useWords, Spoken } from "../../words";
import { flat, tagOf } from "./acts";
import { breathOf, brow } from "./air";
import { useCalled } from "./called";
import { Edge } from "./edge";
import { Filter } from "./filter";
import { Hang } from "./hang";
import { inkOf } from "./ink";
import { WORD_HREF } from "./last-word";
import { useMinute } from "./minute";
import { NewsLine } from "./newsrow";
import { Tagged } from "./tagged";
import { useTied } from "./tied";
import { useWalkers } from "./useWalkers";
import { foldSaid, tagged } from "./deed";
import { AGENTS } from "./words";

const FIRST = 12;

export function Now() {
  const say = useWords("agents", AGENTS), { world, wide, h, w, edge, sent } = useFrame(), calm = useCalm(), { live, sources, mineSlug, clockShell } = useOwner(), nowMs = useMinute();
  const [show, setShow] = useState<Show>("everything"), [order, setOrder] = useState<NewsOrder>("newest"), [long, setLong] = useState(FIRST), feed = useFeed({ theses: live.theses, agents: live.agents });
  const body = sources.theses.body as { theses?: unknown; tradesComplete?: boolean } | null, asked = { beats: feed.beats, replies: feed.replies, likes: feed.likes, fresh: feed.fresh, tokens: live.tokens, posts: body?.theses, read: live.reads.theses, tradesComplete: body?.tradesComplete, nowMs };
  const news = useMemo(() => readNews({ ...asked, show, order }), [feed.beats, feed.replies, feed.likes, feed.fresh, live.tokens, body, live.reads.theses, show, order, nowMs]); // eslint-disable-line react-hooks/exhaustive-deps
  const look = useLooks(useMemo(() => [...new Set(flat(news.rows).flatMap((r) => r.people.map((p) => p.slug)))], [news.rows]));

  // ── who walks in on the path ──
  const [away, setAway] = useState(false), tight = h < 640 && !wide, walk = useWalkers({ rows: news.rows, look, mine: mineSlug ?? null, most: breathOf("path", wide, h), mute: tight, held: away }), { act, id, arrived, words } = walk;
  useEffect(() => (wide ? undefined : edge.hear((y) => setAway(y < Math.min(300, h * 0.36)))), [wide, edge, h]);
  const bring = useCallback((rowId: string) => { walk.bring(rowId); document.querySelector<HTMLElement>(".fhill")?.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); }, [calm, walk.bring]);
  useTouched((who) => { if (who === null || (who !== id && who !== "me")) return; world.touch(id ?? who); walk.next(); return true; });

  const tied = useTied(mineSlug), called = useCalled(live.agents), row = (r: NewsRow, sayPractice: boolean) => <NewsLine key={r.id} row={r} roomy={wide} called={r.people[0] ? called(r.people[0].slug, r.people[0].name) : null} faceOf={look} mine={mineSlug ?? null} now={act?.row.id === r.id} sayPractice={sayPractice} onLike={feed.likes?.onLike ?? null} likeWords={news.likeWords} onShow={bring} />;
  const allPractice = news.rows.length > 0 && news.words.startsWith("These are practice"), deed = act ? tagged(say, act.row, act.row.what ? tagOf(act.row.what.label) : null) : "", target = act?.row.what?.id;
  const bits = act && (target || (act.practice && act.coin)) ? <>{target && <Gold small href={coinHref(target)}>{say("seeOne", { name: tagOf(act.row.what!.label) })}</Gold>}{act.practice && act.coin && <i>{say("practice")}</i>}</> : null;
  return <>
    {act && id && arrived && words && <Hang key={act.row.id} id={id} name={act.who.name} when={deed} ink={inkOf(look(act.who.slug))} voice={look(act.who.slug).body} words={words} seed={`${act.row.id}.${walk.part}`} quiet={!act.own} small={w < 350 || (!wide && h <= 800)} onAway={walk.next} coin={bits} again={walk.many > 1 ? { word: say("next"), press: walk.next } : null} />}
    {act && id && arrived && !words && <Tagged id={id}><Gold href={agentHref(act.who.slug)}>{act.who.name}</Gold><i>{deed}</i>{act.practice && <i className="ag-wood">{say("practice")}</i>}</Tagged>}
    <OnHill label={say("now")} title={say("now")} top={wide ? 456 : (brow(h) / h) * 844} className={sent ? "ag ag-now ag-sent" : "ag ag-now"}>
      <Edge value="now" />
      {news.state === "unread" ? <Mist>{news.words}</Mist> : news.state === "refused" && !news.instead ? <Trouble onRetry={() => clockShell.refreshReads("theses")}>{news.words}</Trouble> : <>
        <Filter show={show} order={order} orders={feed.likes !== null} onShow={(s) => { setShow(s); setLong(FIRST); walk.clear(); }} onOrder={(o) => { setOrder(o); setLong(FIRST); }} />
        {news.rows.length === 0 ? <div className="ag-none"><Head as="h2" size="m">{news.words}</Head><p>{news.instead ? <Gold onPress={() => setShow(news.instead!.show)}><Spoken>{news.instead.words}</Spoken></Gold> : <Gold href={WORD_HREF.ranking}>{say("toRanking")}</Gold>}</p></div> : <>
          {news.words && <p className="ag-soft"><Spoken>{news.words}</Spoken></p>}
          <ol className="ag-news" aria-label={say("now")}>{news.rows.slice(0, long).map((r) => (r.kind === "practice" ? <li key={r.id} className="ag-w-fold"><Fold label={<>{foldSaid(say, r.told)}<span className="ag-w-when">{r.when}</span></>}><ol className="ag-news">{r.rows.slice(0, 40).map((x) => row(x, false))}</ol></Fold></li> : row(r, !allPractice)))}</ol>
          {news.rows.slice(0, long).some((r) => r.kind !== "practice" && r.people.length === 1 && tied.on(r.people[0]!.slug)) && <p className="ag-small">{say("tiedWho")}</p>}
          {news.rows.length > long && <p className="ag-more"><Gold onPress={() => setLong((n) => n + 20)}>{say("showMore")}</Gold></p>}
        </>}
      </>}
    </OnHill>
  </>;
}
