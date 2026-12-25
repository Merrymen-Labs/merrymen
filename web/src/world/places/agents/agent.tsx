"use client";
/**
 * ONE AGENT'S PAGE. It stands alone on the rise and says again what it said last; its name is in the sky, because you meet
 * somebody and not a percentage. Below: how it trades, letting mine listen (before the first number, so that nobody listens
 * to a number), its return with the words that qualify it, its growth as land, its trades, what it holds, what it decided.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useGroupChat } from "@/terminal/groupchat";
import type { Thesis } from "@/terminal/live";
import type { ProfileAgent } from "@/terminal/profile-view";
import { ownsProfile } from "@/terminal/owner-state";
import { strategyName } from "@/terminal/strategy";
import { count } from "@/lib/format";
import { xProfileUrl } from "@/lib/x-handle";
import type { Seat } from "../../engine/api";
import { useFrame, useOwner, useTouched } from "../../frame/frame";
import { InSky, OnHill } from "../../frame/hill";
import { Big, Flip, Fold, Gold, Mist, Say as Head, Trouble } from "../../kit";
import { clamp } from "../../kit/hand";
import { useLooks } from "../../logic/looks";
import { readNews, type NewsRow } from "../../logic/news-rows";
import { agentHref, coinHref } from "../../logic/place";
import { roomLines } from "../../logic/room-lines";
import { HISTORY_WORDS, useAgentProfile } from "../../logic/useAgentProfile";
import { useBookSwitch } from "../../logic/useBookSwitch";
import { useFeed } from "../../logic/useFeed";
import { agoInFull } from "../../logic/when";
import { comma, stop } from "../../logic/line";
import type { Look } from "../../look";
import { useSpoken, useWords, Spoken } from "../../words";
import { flat, tagOf } from "./acts";
import { Best, Holds, Part, Trades } from "./agent-lists";
import { breathOf, shortOf } from "./air";
import { useAlone } from "./alone";
import { learnNames, useRoomName } from "./called";
import { glue } from "./glue";
import { Growth } from "./growth";
import { Hang } from "./hang";
import { Hung } from "./hung";
import { inkOf } from "./ink";
import { WORD_HREF } from "./last-word";
import { lastWordsOf } from "./last-words";
import { Listen } from "./listen";
import { useMinute } from "./minute";
import { nameLines } from "./name-lines";
import { NewsLine } from "./newsrow";
import { plain, plainAll } from "./plain";
import { useSend } from "./send";
import { beatMs, breaths } from "./speak";
import { useStill } from "./still";
import { AGENTS } from "./words";

/** The name in the big letters, a long one in lines. It is read out once and whole. */
function Name({ name, size }: { name: string; size: number }) { const all = nameLines(name); return <><span className="mw-sr">{name}</span><span className="ag-lines" data-far={all.some((l) => l.length > 8) || undefined} aria-hidden="true">{all.map((l, i) => <Big key={i} tone="name" size={size} label="">{l}</Big>)}</span></>; }
/** The name goes before the hill reaches it: a face is never read through letters. */
function Fading({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null), { edge, wide, h } = useFrame();
  useEffect(() => { const see = (y: number) => { if (el.current) el.current.style.opacity = wide ? "1" : String(clamp((y - h * 0.4) / (h * 0.12), 0, 1)); }; see(edge.y || h); return edge.hear(see); }, [edge, wide, h]);
  return <div ref={el}>{children}</div>;
}
export function Agent({ slug }: { slug: string }) {
  const say = useWords("agents", AGENTS), { h, wide, sent, back } = useFrame(), { agent, profile, profileTheses, profileError, profileRefresh, ownerFeedReady, live } = useOwner(), isMine = ownsProfile(ownerFeedReady, live.mine, slug), look = useLooks([slug])(slug), room = useGroupChat();
  useEffect(() => { if (room.room) learnNames(room.room.presence); }, [room.room]);
  const shown = agent?.slug === slug ? agent : null, name = shown?.name ?? live.agents.find((a) => a.slug === slug)?.name ?? null, missing = !shown && /not found/i.test(profileError);
  const state = room.roomFresh ? room.room?.presence.find((p) => p.slug === slug)?.state ?? null : null, asleep = state === "asleep";
  const seat = useMemo<Seat | null>(() => (missing ? null : { id: slug, look, doing: asleep ? "asleep" : "awake", ...(isMine ? { mine: true } : {}) }), [missing, slug, look, asleep, isMine]); useAlone("page", seat);
  const posts = useMemo(() => (profile || !shown ? profileTheses : live.theses).filter((t) => t.slug === slug), [profile, shown, profileTheses, live.theses, slug]), deeds = useDeeds(posts), nowMs = useMinute();
  const tight = !wide && h < 720, lines = name ? nameLines(name).length : 0, two = lines === 2 && !wide && h >= 800, short = shortOf(wide, h), low = tight || short === 2 || !lines || lines > (wide || two ? 2 : 1);
  return <>
    {name && !missing && <Voice slug={slug} id={isMine ? "me" : slug} name={name} look={look} rows={deeds.rows} tight={tight} roomy={!wide && h >= 780 && !two} asleep={asleep} nowMs={nowMs} />}
    {name && !low && <InSky className="ag-sky"><Fading><Name name={name} size={wide ? (lines > 1 ? 84 : 150) * (short ? 0.7 : 1) : lines > 1 ? 58 : 92} /></Fading></InSky>}
    <OnHill label={name ? say("pageOf", { name }) : say("page")} title={name ?? undefined} top={wide ? "half" : tight ? 470 : two ? 566 : 536} className={sent ? "ag ag-page ag-sent" : "ag ag-page"}>
      {shown ? <Page key={slug} agent={shown} look={look} isMine={isMine} low={low} tight={tight} deeds={deeds} posts={posts} nowMs={nowMs} summary={!profile} failed={!!profileError} retry={() => profileRefresh.current?.()} />
        : missing ? <div className="ag-none"><Head as="h2" size="m">{say("nobodyThere")}</Head><p><Gold href={WORD_HREF.ranking}>{say("toRanking")}</Gold></p></div>
        : profileError ? <Trouble onRetry={() => profileRefresh.current?.()}>{say("pageUnread")}</Trouble> : <Mist>{say("lookingUp")}</Mist>}
      <p className="ag-end"><Gold onPress={back}>{say("back")}</Gold></p>
    </OnHill>
  </>;
}

type Deeds = { rows: NewsRow[]; likeWords: string; onLike: ((postId: string, on: boolean) => void) | null };
/** What this one did and wrote, as the same sentences that stand under Just now. */
function useDeeds(posts: Thesis[]): Deeds {
  const { live } = useOwner(), nowMs = useMinute(), feed = useFeed({ theses: posts, agents: live.agents });
  return useMemo(() => { const news = readNews({ beats: feed.beats, replies: feed.replies, likes: feed.likes, fresh: feed.fresh, tokens: live.tokens, posts, read: "ok", tradesComplete: true, show: "everything", order: "newest", nowMs }); return { rows: flat(news.rows), likeWords: news.likeWords, onLike: feed.likes?.onLike ?? null }; }, [feed.beats, feed.replies, feed.likes, feed.fresh, live.tokens, posts, nowMs]);
}

function Page({ agent, look, isMine, low, tight, deeds, posts, nowMs, summary, failed, retry }: { agent: ProfileAgent; look: Look; isMine: boolean; /** The name does not fit into the sky. */ low: boolean; tight: boolean; deeds: Deeds; posts: Thesis[]; nowMs: number; /** Only the row of the ranking could be read. */ summary: boolean; failed: boolean; retry: () => void }) {
  const say = useWords("agents", AGENTS), { live, profileActivityError, account } = useOwner(), slug = agent.slug, p = useAgentProfile({ agent, theses: posts, isMine }), { performance: r } = p, send = useSend(agentHref(slug), agent.name), [long, setLong] = useState(4), { rows } = deeds, faceOf = useCallback(() => look, [look]);
  const how = (agent.thesis && plain(agent.thesis, say)) || (p.g.known === false ? say("noHow", { name: agent.name }) : say("howName", { how: strategyName(p.g.id) })), x = agent.ownerVerified === true ? xProfileUrl(agent.owner) : null, spoken = useSpoken(), counted = p.stats.filter((s) => !/^0 /.test(s)), stats = counted.map((s) => spoken(plain(s, say))), called = useRoomName(slug, agent.name);
  // Practice is said once for one thing: where the number of its trades says it, no second line does.
  const told = counted.some((s) => / paper trades?$/.test(s)), does = agent.mode === "paper" ? (told || r.book === "paper" ? null : say("onPractice")) : agent.mode && agent.mode !== "live" ? say("notNow") : null, unread = summary && failed, reading = summary && !failed;
  const facts = [p.g.known === false || !agent.thesis ? "" : strategyName(p.g.id), ...stats].filter(Boolean).join(comma()), figure = r.state === null && p.displayPnl !== null;
  // Where there is no return and no word for its state, the reason stands in the place of the figure: a bare dash says nothing.
  const instead = !figure && r.state === null ? p.notes[0] ?? null : null, notes = instead ? p.notes.slice(1) : p.notes;
  // Whoever never traded has that said once, in the big letters. The lists that would only say it again come with the first trade.
  const untouched = p.returnWords === "No trades yet" && !agent.landed && !p.paperTrades;
  return <>
    {low && <h1 className="ag-name"><Name name={agent.name} size={tight ? 60 : 72} /></h1>}
    {failed && <p className="ag-warn" role="status">{say(summary ? "partly" : "older")} <Gold small onPress={retry}>{say("retry")}</Gold></p>}
    <Head as={low ? "h2" : "h1"} size="m">{how}</Head>
    <p className="ag-small ag-facts">{isMine && <span>{say(p.own ? "othersSeeLess" : "othersSee")}</span>}{facts && <span>{`${facts[0]!.toUpperCase()}${facts.slice(1)}${stop()}`}</span>}{called && <span>{say("calledIt", { name: called })}</span>}{does && <span className="ag-wood">{does}</span>}{x && <span>{glue(say.with("ownerIs", { owner: <Gold small href={x}>{agent.owner}</Gold> }))}</span>}</p>
    <Hung slug={slug} look={look} />
    {!isMine && <Listen slug={slug} name={agent.name} look={look} />}

    <section className="ag-part ag-return" aria-label={plain(p.returnLabel, say)}>
      <p className={figure ? "ag-fig" : "ag-fig ag-fig-words"} data-tone={figure ? (p.displayPnl! > 0 ? "more" : p.displayPnl! < 0 ? "less" : undefined) : undefined} data-wood={r.book === "paper" || undefined}>{instead ? plain(instead, say) : p.returnWords}</p>
      {!instead && <p className="ag-under-fig">{plain(p.returnLabel, say)}{r.note && `, ${plain(r.note, say)}`}{r.asOf && `, ${plain(r.asOf, say)}`}{r.pnl !== null && `. ${say("thatIs", { usd: r.pnl })}`}</p>}
      {notes.map((words) => <p key={words} className="ag-small">{plain(words, say)}</p>)}
      {p.history === "paper" ? null : p.history === "ready" ? <Growth agent={agent} look={look} nowMs={nowMs} /> : <p className="ag-small">{plain(HISTORY_WORDS[p.history], say)}</p>}
      <dl className="ag-counts">
        {agent.performance && <div><dt>{r.book === "paper" ? say("worthPractice") : say("worth")}</dt><dd>{r.value === "Private" ? say("private") : r.value === "—" ? say("unread") : r.value}</dd>{r.held && <dd className="ag-counts-u">{say("pending")}</dd>}</div>}
        <div><dt>{say("done")}</dt><dd>{count(agent.landed)}</dd></div>
        {!!p.paperTrades && !told && <div><dt>{say("donePractice")}</dt><dd className="ag-wood">{count(p.paperTrades)}</dd></div>}
      </dl>
      {r.ownerOnly && <p className="ag-small">{say("onlyYou")}</p>}
      {agent.performance && <Fold label={say("measured")}><p className="ag-long">{plainAll(r.title, say)}</p></Fold>}
      {isMine && typeof agent.publicBook === "boolean" && <Book on={agent.publicBook} onChanged={retry} owner={account?.session.address ?? null} />}
    </section>

    {!(untouched && p.topTradesPhase === "none") && <Best p={p} agent={agent} tokens={live.tokens} />}
    {!(untouched && p.tradesPhase === "ready" && !p.recentTrades?.length) && <Trades p={p} tokens={live.tokens} nowMs={nowMs} />}
    <Holds p={p} tokens={live.tokens} instead={reading ? say("lookingUp") : unread ? say("holdsUnread") : null} />
    <Part title={say("decided")}>{(unread || !!profileActivityError) && <p className="ag-long" role="status">{say("decidedUnread")}</p>}{rows.length === 0 ? (unread || profileActivityError ? null : <p className="ag-long">{say(reading ? "lookingUp" : "decidedNone")}</p>) : <>
      <ol className="ag-news" aria-label={say("decided")}>{rows.slice(0, long).map((row) => <NewsLine key={row.id} row={row} faceOf={faceOf} mine={null} alone sayPractice onLike={deeds.onLike} likeWords={deeds.likeWords} />)}</ol>
      {rows.length > 4 && <p className="ag-more"><Gold onPress={() => setLong((n) => (n >= rows.length ? 4 : n + 12))}>{say(long >= rows.length ? "showLess" : "showMore")}</Gold></p>}</>}
    </Part>
    <p className="ag-send" role="status"><Gold onPress={send.send}>{say("sendPage")}</Gold>{send.state === "copied" && <span>{say("copied")}</span>}{send.state === "shown" && <span className="ag-link">{send.link}</span>}</p>
  </>;
}

/** The open book. The whole sentence of what it shows stands here before it can be turned, and it turns only when the server kept it. */
function Book({ on, onChanged, owner }: { on: boolean; onChanged: () => void; owner: string | null }) {
  const say = useWords("agents", AGENTS), b = useBookSwitch({ on, onChanged, owner });
  return <div className="ag-book"><Flip on={b.shown} busy={b.saving} onFlip={b.toggle} label={<><span className="mw-sr">{say("openBookLong")}</span><span aria-hidden="true">{say("openBook")}</span></>} hint={<span className="mw-sr">{plain(b.words, say)}</span>} /><p className="ag-small" aria-hidden="true">{plain(b.words, say)}</p>{b.error && <p role="alert" className="ag-warn"><Spoken>{b.error}</Spoken></p>}</div>;
}

/** What it said last, said again over its head, one breath after the other. A touch on it brings what it said before that. */
function Voice({ slug, id, name, look, rows, tight, roomy, asleep, nowMs }: { slug: string; /** What the picture calls it: the reader's own is "me", also while it is stopped. */ id: string; name: string; look: Look; rows: NewsRow[]; tight: boolean; /** Two small lines fit between the name and the head: then a thought is not cut in two. */ roomy: boolean; asleep: boolean; nowMs: number }) {
  const say = useWords("agents", AGENTS), { world, wide, w, h } = useFrame(), { mineSlug } = useOwner(), room = useGroupChat(), all = useMemo(() => lastWordsOf(slug, roomLines(room, mineSlug ?? null), rows), [slug, room, mineSlug, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const [at, setAt] = useState<string | null>(null), [part, setPart] = useState(0), [asked, setAsked] = useState(false), [bye, setBye] = useState(false), i = Math.max(0, all.findIndex((x) => x.key === at)), it = all[i] ?? null, fine = roomy && !!it && [...it.words].length > 27, pieces = useMemo(() => (it ? breaths(it.words, fine ? 70 : breathOf("page", wide, h)) : []), [it, wide, h, fine]), words = pieces[Math.min(part, pieces.length - 1)] ?? null;
  const stands = useStill(id, slug), quiet = asleep || (tight && !asked), on = stands && !quiet && !!words && !bye;
  const next = useCallback(() => { setAsked(true); setPart(0); setBye(false); setAt((k) => { const n = all.findIndex((x) => x.key === k); return all[k === null && !on ? 0 : ((n < 0 ? 0 : n) + 1) % Math.max(1, all.length)]?.key ?? null; }); }, [all, on]);
  useEffect(() => { if (!on || !words) return; world.say(id, words); return () => world.say(id, null); }, [world, id, words, on]);
  useEffect(() => { if (!on || !words) return; const last = part >= pieces.length - 1; if (last && !tight) return; const t = setTimeout(() => (last ? setBye(true) : setPart(part + 1)), beatMs(words) + (last ? 3600 : 400)); return () => clearTimeout(t); }, [on, words, part, pieces.length, tight]);
  useTouched((who) => { if (who === null || (who !== slug && who !== "me") || !all.length || asleep) return; world.touch(id); next(); return true; });
  if (!on || !it || !words) return null;
  return <Hang id={id} name={name} when={agoInFull(it.atMs, nowMs)} ink={inkOf(look)} voice={look.body} words={words} seed={`${it.key}.${part}`} quiet={!it.own} small={fine || w < 350} broad onAway={next} coin={it.coin ? <Gold small href={coinHref(it.coin.id)}>{say("seeOne", { name: tagOf(it.coin.label) })}</Gold> : null} again={all.length > 1 ? { word: say("before"), press: next } : null} />;
}
