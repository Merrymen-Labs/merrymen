"use client";
/**
 * SOMEBODY WHO HAS NONE YET. A real agent of somebody else stands there, does again what it really did, and says why; the
 * page says in three short lines what this is, what it costs and that all of it can be lost. One board.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isAndroidAuthWebView } from "@/lib/android-auth";
import { shellOf } from "@/lib/shell";
import { OUR_LOOK } from "../../frame/early";
import { useFrame, useOwner, useTouched } from "../../frame/frame";
import { InSky, OnHill } from "../../frame/hill";
import { Aside, Bubble, Face, Gold, Plate, Say } from "../../kit";
import { draftLook, useLooks } from "../../logic/looks";
import { agentHref, coinHref, HREF } from "../../logic/place";
import { agoInFull } from "../../logic/when";
import { lookOf, type Look } from "../../look";
import { useWords } from "../../words";
import { AskMe } from "./ask-me";
import { askHref } from "./ask/address";
import { bring } from "./ask/bring";
import { Slip } from "./ask/slip";
import { Beside, Called, Under } from "./beside";
import { LYING, useFront } from "./front";
import { loadKept } from "./kept";
import { useFire, useReal, type Real } from "./others";
import { fetchBody, usePoof } from "./poof";
import { useDrawn, useOnce, useStands } from "./stand";
import { short } from "./short";
import { Tongues } from "./tongues";
import { showMeAround } from "./tour-call";
import { FIRST } from "./words";

/** The terms and the rest that is about the house stand on its own site. */
export const SITE = "https://merrymen.dev";
/** Nobody's name: one of our own stands there, because no real agent can be read. */
const OURS = " merrymen";
function useLate(ms: number): boolean { const [late, set] = useState(false); useEffect(() => { const t = setTimeout(() => set(true), ms); return () => clearTimeout(t); }, [ms]); return late; }
/** How high the row stands with the quill that leans on it: neither the board nor the first line after it lies under it. */
const QUILL = 128;
const sameOne = (a: { slug: string | null; name: string }, b: { slug: string | null; name: string }) => (a.slug ?? a.name) === (b.slug ?? b.name);
/** A clock for ages in minutes. */
function useMinutes(): number { const [n, set] = useState(() => Date.now()); useEffect(() => { const id = setInterval(() => set(Date.now()), 20_000); return () => clearInterval(id); }, []); return n; }

/** The older phone app opens this page for one thing only: somebody wants to sign in. There it leads to the door by itself, once. Whoever turns back at the door may look around. The new shell is the whole app and carries both marks: there this is the front page, as in a browser. */
const led = new WeakSet<object>();

export default function Visitor() {
  const say = useWords("first", FIRST), { wide, low: shape, w, h, sent, world, go } = useFrame(), { account, owner } = useOwner(), signedIn = !!account?.session.address, now = useMinutes();
  useEffect(() => { if (!account || signedIn || led.has(window) || !isAndroidAuthWebView(navigator.userAgent) || shellOf(navigator.userAgent)) return; led.add(window); go("/create#connect", { replace: true }); }, [account, signedIn]); // eslint-disable-line react-hooks/exhaustive-deps
  const real = useReal(), fire = useFire(), drawn = useDrawn(), [at, setAt] = useState(0), [poof, clouds] = usePoof(), { ref, top, edge } = useFront(44, QUILL);
  // Whoever is looked at stays as they are: a new read changes those who wait their turn, and brings more behind them.
  const [seen, setSeen] = useState<Real[]>([]), shown = useRef(0); shown.current = at; useEffect(() => { if (real.value.length) setSeen((was) => [...was.map((r, i) => (i === shown.current % was.length ? r : real.value.find((x) => sameOne(x, r)) ?? r)), ...real.value.filter((x) => !was.some((r) => sameOne(x, r)))]); }, [real.value]);
  const one = seen.length ? seen[at % seen.length]! : null, next = seen.length > 1 ? seen[(at + 1) % seen.length]! : null, line = fire.value.find((l) => !one || !sameOne(l, one)) ?? null;
  // Where nobody traded, or that cannot be read, whoever spoke last at the fire stands there.
  const who = one ?? (real.state !== "unread" && line ? { slug: line.slug, name: line.name } : null), looks = useLooks([who?.slug, next?.slug, line?.slug]), faceOf = (x: { slug: string | null; name: string }) => (x.slug ? looks(x.slug) : lookOf(x.name));
  // Somebody always stands there. Where no agent can be read it is one of our own: no name in the sky, and nothing claimed.
  const late = useLate(1500), ours = !who && (late || real.state !== "unread"), whose = who ? who.slug ?? who.name : ours ? OURS : null;
  const wanted = useMemo(() => (who ? faceOf(who) : ours ? OUR_LOOK : null), [whose, looks]); // eslint-disable-line react-hooks/exhaustive-deps
  const [there, setThere] = useState<{ whose: string; look: Look } | null>(null), look = there?.look ?? null;
  useEffect(() => { if (!wanted || !whose) return; const come = () => setThere({ whose, look: wanted }); if (there?.whose === OURS && whose !== OURS && drawn === "drawn") void poof(wanted.body, come); else come(); }, [wanted, whose]); // eslint-disable-line react-hooks/exhaustive-deps
  useStands(look, one ? "talk" : (real.state === "failed" || real.state === "unreached") && !who ? "shrug" : "you"); useEffect(() => { if (next && drawn === "drawn") { const t = setTimeout(() => void fetchBody(faceOf(next).body), 2500); return () => clearTimeout(t); } }, [next?.key, drawn]); // eslint-disable-line react-hooks/exhaustive-deps

  // In a low window they stand to the side, with their name and what they say beside them; where there is hardly any sky, their name stands in the sentence alone. What was made smaller stays so until there is clearly room again.
  const cramped = useRef(false), tight = !wide && (shape > 0 || edge < (cramped.current ? 376 : 352)); cramped.current = tight; const beside = !wide && shape === 1 && edge >= 236, named = !!who && (beside || !tight);
  const flat = wide && h < 560, lies = !wide && h < LYING, most = wide ? (flat ? 74 : 170) : lies ? 74 : beside ? (edge > 285 && (who?.name.length ?? 0) <= 13 ? 78 : 42) : shape === 2 ? 36 : tight ? 56 : 92, said = one ? (one.words ? short(one.words, most) : say("vNoReason")) : who && line ? short(line.body, most) : null;
  const act = (r: Real, whole: boolean) => void world.act({ key: `first:${r.key}:${whole ? Date.now() : ""}`, kind: r.side, short: !whole, replay: true, coin: { tag: r.coin ?? "?", seed: r.token ?? r.coin ?? r.key }, usd: null, line: said ?? "", at: r.atMs });
  useOnce(one?.key ?? null, drawn, () => { if (one) act(one, false); }); useTouched((id) => { if (id !== "me" || !one || drawn !== "drawn") return; act(one, true); return true; });
  const another = () => { if (!next) return; void poof(faceOf(next).body, () => setAt((n) => n + 1)); };

  // Somebody will want to ask: the answers come once the picture stands, so that a slip is answered at once.
  useEffect(() => { if (drawn === "waiting") return; const t = setTimeout(() => void bring().catch(() => {}), 2500); return () => clearTimeout(t); }, [drawn]);

  const [mine, setMine] = useState<string | null>(null); useEffect(() => { const k = loadKept(); setMine(k.name && k.step !== "meet" && draftLook() ? k.name : null); }, []);
  const coinName = (r: Real) => (r.coin ? short(r.coin, 16) : say("vNoName"));
  const news = one ? <p className="fi-news">{say.with(one.side === "buy" ? "vBought" : "vSold", {
    who: one.slug ? <Gold href={agentHref(one.slug)}>{short(one.name, 24)}</Gold> : <b>{short(one.name, 24)}</b>, coin: one.token ? <Gold href={coinHref(one.token)}>{coinName(one)}</Gold> : <b>{coinName(one)}</b>, when: agoInFull(one.atMs, now),
  })}</p> : real.state === "ready" ? <p className="fi-news">{who && line && !named ? <>{say.with("vSaidIt", { who: line.slug ? <Gold href={agentHref(line.slug)}>{short(line.name, 24)}</Gold> : <b>{short(line.name, 24)}</b>, when: agoInFull(line.atMs, now) })} </> : null}{say("vNoReal")}</p> : real.state === "failed" || real.state === "unreached" ? <p className="fi-news" role="alert">{say(real.state === "failed" ? "vUnreadList" : "vUnread")} <Gold onPress={real.again} busy={real.busy}>{say("vTry")}</Gold></p> : <p className="fi-news" role="status">{say("vWait")}</p>;
  const board = <div className="fi-board" data-low={tight ? "" : undefined}><Plate href="/create" small={tight || flat}>{mine ? say("vGoOn", { name: mine }) : say(signedIn ? "vMake" : "vGet")}</Plate>{next ? <Aside onPress={another}>{say("vAnother")}</Aside> : null}</div>;
  const heard = one ? line : null;

  return <>
    {who && named ? <InSky className={beside ? "fi-sky fi-sky-left" : "fi-sky"}><Called name={who.name} size={wide ? (flat ? 62 : 138) : beside ? 64 : 84} label={say("vName", { name: who.name })} /><p className="fi-under mw-air">{one ? say("vWho") : line ? say("vFire", { when: agoInFull(line.atMs, now) }) : null}</p>{beside && said ? <Under id={who.name} seed={who.slug ?? who.name}>{said}</Under> : null}</InSky> : null}
    {said && who && !beside ? <Beside id={who.name} seed={who.slug ?? who.name} tight={tight && !shape}>{said}</Beside> : null}
    {clouds}
    {/* On a phone that lies on its side the words stand where the sign would be, and the foot of the page asks the same. */}
    {flat ? null : <AskMe onPress={() => go(askHref())} />}
    <OnHill label={say("vLabel")} title="" top={top} className={sent ? "fi fi-sent fi-sent-home" : "fi"}>
      <div ref={ref} className="fi-front" data-tour="sentence">
        <Say size={(wide && w < 1240) || (tight && w < 350) ? "s" : wide ? "l" : "m"}><span className="fi-line">{say("vHead")}</span> <span className="fi-line">{say("vHeadGet")}</span></Say>
        {news}
        <p className="fi-terms">{say("vTerms")}</p>
        {board}
        {wide && heard ? <p className="fi-heard-line">{say.with("vFireLine", { who: heard.slug ? <Gold small href={agentHref(heard.slug)}>{heard.name}</Gold> : <b>{heard.name}</b>, when: agoInFull(heard.atMs, now), words: short(heard.body, 60) })}</p> : null}
        {signedIn && owner.kind === "perps-only" ? <p className="fi-small">{say.with("vPerps", { go: <Gold href="/perps">{say("vPerpsGo")}</Gold> })}</p> : null}
      </div>
      {!wide ? <>
        {heard ? <section className="fi-more"><Heard line={heard.body} name={heard.name} slug={heard.slug} look={faceOf(heard)} when={say("vFire", { when: agoInFull(heard.atMs, now) })} /><Aside href={HREF.agents}>{say("vListen")}</Aside></section> : null}
        <Questions />
      </> : null}
      <Foot ask={wide} />
    </OnHill>
  </>;
}

/** Something somebody said at the fire a while ago: their face, their words, and when. */
function Heard({ line, name, slug, look, when, most = 200 }: { line: string; name: string; slug: string | null; look: ReturnType<typeof lookOf>; when: string; most?: number }) {
  const face = <Face slug={slug} look={look} size={54} />;
  return <div className="fi-heard"><p className="fi-when">{when}</p><div className="fi-heard-in"><span className="fi-heard-who">{face}<b>{slug ? <Gold small href={agentHref(slug)}>{name}</Gold> : name}</b></span><Bubble tail="left" at={22} quiet small>{short(line, most)}</Bubble></div></div>;
}

/** What a friend would ask. The answers are not here: whoever is about to be yours gives them. */
const ASKED = [["vQWhat", "what"], ["vQCost", "cost"], ["vQWhose", "whose"], ["vQStop", "stop"], ["vQWrong", "lose"]] as const;
function Questions() { const say = useWords("first", FIRST); return <section className="fi-more"><Say as="h2" size="m">{say("vAsk")}</Say><div className="fi-slips">{ASKED.map(([k, id]) => <Slip key={k} href={askHref(id)}>{say(k)}</Slip>)}</div></section>; }

function Foot({ ask }: { ask: boolean }): ReactNode {
  const say = useWords("first", FIRST);
  return <footer className="fi-foot"><p>
    {ask ? <Gold small href={askHref()}>{say("vAsk")}</Gold> : null}
    <Gold small onPress={showMeAround}>{say("vShow")}</Gold><Tongues />
    <Gold small href={`${SITE}/terms`}>{say("vTerm")}</Gold><Gold small href={`${SITE}/privacy`}>{say("vPrivacy")}</Gold>
  </p></footer>;
}
