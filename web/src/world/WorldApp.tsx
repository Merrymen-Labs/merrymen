"use client";
/**
 * THE APP. One evening, one hill, five places: this puts the sky, the country, the place we are in, the row and the
 * corners over each other, and everything that is true everywhere lives here and only here (who is signed in, the clocks,
 * the chat, his face, the stop).
 */
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { WiredContext, WiredProvider } from "@/components/WiredProvider";
import { ConnectPlate, Lantern, Mark, Rope } from "./frame/corners";
import { early } from "./frame/early";
import { Broken, Fence } from "./frame/fence";
import { Framed, OwnerIs, useFrame, useOwner, type Seen } from "./frame/frame";
import { Him } from "./frame/him";
import { NoticeIs } from "./frame/notice";
import { NowIs, useNow, useNowOf } from "./frame/now";
import { fetchPlaces, placeOf } from "./frame/places";
import { Peek, Player, usePeeking } from "./frame/player";
import { Portrait } from "./frame/Portrait";
import { Row } from "./frame/row";
import { Stage } from "./frame/stage";
import { StopHill } from "./frame/stop-hill";
import { FaceWith, Said, SAID } from "./kit";
import { nights, shortDay } from "./logic/at";
import { knownSince } from "./logic/since";
import { showsStocks } from "./logic/stock-reads";
import { useShell } from "./logic/useShell";
import { useAgentsHref } from "./places/agents/last-word";
import { HandFace } from "./places/first/hand-face";
import TourCall from "./places/first/tour-call";
import { Middle, useHoldToTalk } from "./places/home/talk/Middle";
import { Speak, useWords, wholly, type Tongue } from "./words";
import { WORLD } from "./words-world";
import "./world.css";
import "./frame/frame.css";
import "./places/home/home.css";
import "./places/market/market.css";
import "./places/agents/agents.css";
import "./places/money/money.css";
import "./places/settings/settings.css";
import "./places/first/first.css";
import "./places/home/talk/talk.css";
import "./places/home/hills/hills.css";
import "./places/money/huts/huts.css";

export function WorldApp({ solana = false, perps = false, finder = false, tongue = null, seen, stranger = false }: { solana?: boolean; perps?: boolean; /** The coin finder is at work: the Market shows the coins of both chains. */ finder?: boolean; tongue?: Tongue; /** What kind of machine asked: the first picture is laid out for it. */ seen?: Seen; /** The server saw no login at all, so nobody has to wait to be told that they are not signed in. */ stranger?: boolean }) {
  useState(() => early(stranger)); const own = useMemo(() => wholly(tongue, "kit", SAID), [tongue]);
  return <Speak tongue={tongue}><Said words={own}><FaceWith draw={Portrait}><Framed solana={solana} perps={perps} finder={finder} seen={seen}><House solana={solana} perps={perps} stranger={stranger} /></Framed></FaceWith></Said></Speak>;
}

function House({ solana, perps, stranger }: { solana: boolean; perps: boolean; stranger: boolean }) {
  const { here, wide, lay, wall, ground, calm, sent, back, go, memory } = useFrame(), shell = useShell({ solana, perps, stranger, stocks: showsStocks(here) }), say = useWords("world", WORLD), agents = useAgentsHref(), now = useNowOf(shell, here.place === "home");
  const place = here.place === "home" && here.page === "create" ? "first" : here.place, Place = useMemo(() => placeOf(place), [place]), at = `${here.place}/${here.page}`;
  useEffect(() => { knownSince(); }, []);
  // The page came with a title of its own. Whoever goes on inside the app finds the place in the tab and in the list behind the browser's Back.
  const came = useRef<string | null>(at); useEffect(() => { if (came.current === at) return; came.current = null; document.title = here.place === "home" ? "Merrymen" : `${say(here.place)} · Merrymen`;
    // What was pressed is often gone with its page. Then the keyboard, and whoever listens, goes on at the new one and not at the top of nothing.
    // Whoever came back finds themselves on the line they had followed.
    const link = memory.back ? memory.from.get(window.location.pathname) : undefined;
    const t = setTimeout(() => { const on = document.activeElement; if (on && on !== document.body) return; const line = link && [...document.querySelectorAll<HTMLElement>(".fhill a[href]")].find((a) => a.getAttribute("href") === link); (line || document.querySelector<HTMLElement>(".fhill-land"))?.focus({ preventScroll: true }); }, 420); return () => clearTimeout(t);
  }, [at, here.place, say, memory]);
  useEffect(() => { let off = false; void fetchPlaces(stranger ? "first" : null, () => off); return () => { off = true; }; }, [stranger]);
  // The keyboard gets everything: 1 to 5 are the places, Esc goes back. Never while somebody is writing.
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target as HTMLElement | null; if (t?.closest("input,textarea,select,[contenteditable]")) return; /* a window on top of the page is what Esc puts away */ if (document.querySelector("dialog[open]")) return; if (e.key === "Escape") { if (here.page) { e.preventDefault(); back(); } return; } const to = ({ 1: "/home", 2: "/markets", 3: agents, 4: "/money", 5: "/settings", "/": "/search" } as Record<string, string>)[e.key]; if (to && !e.shiftKey) { e.preventDefault(); go(to); } }; window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on); }, [here.page, back, go, agents]);
  // While somebody writes on a phone, the row is out of the way.
  useEffect(() => { const root = document.documentElement, on = () => { const t = document.activeElement as HTMLElement | null; root.toggleAttribute("data-typing", !!t?.matches("input:not([type=checkbox],[type=radio],[type=range]),textarea,[contenteditable]")); }; document.addEventListener("focusin", on); document.addEventListener("focusout", on); return () => { document.removeEventListener("focusin", on); document.removeEventListener("focusout", on); root.removeAttribute("data-typing"); }; }, []);
  return (
    <OwnerIs shell={shell}><Wires tenant={shell.account?.session.hosted ? shell.account.session.address : null}><NowIs value={now}><NoticeIs><Player>
      <div className="mw f" data-place={here.place} data-page={here.page} data-wide={wide || undefined} data-lay={lay} data-calm={calm || undefined} style={(sent && wide ? { "--wall": lay === "wall" ? "clamp(400px,37vw,520px)" : "0px", "--floor": lay === "wall" ? "112px" : "clamp(256px,31.6svh,312px)" } : { "--wall": `${wall}px`, "--floor": `${ground}px` }) as React.CSSProperties}>
        <Fence name="him" at={at}><Him /><HandFace /></Fence>
        <Fence name="stage" at={at}><Stage grey={now.s.how.grey && here.place === "home"} words={{ got: say("got"), sold: say("sold"), sent: say("sent") }} /></Fence>
        <Fence name={here.place} at={at} broken={(again) => <Broken again={again} />}><Place /></Fence>
        <Fence name="row" at={at}><Foot /></Fence>
        <Fence name="corners" at={at}><Corners /></Fence>
        <Fence name="tour" at={at}><TourCall /></Fence>
        <Fence name="stop" at={at} broken={(again) => <Broken again={again} />}><StopHill /></Fence>
      </div>
    </Player></NoticeIs></NowIs></Wires></OwnerIs>
  );
}

/** Whom his agent listens to. The one who reads that starts anew with every login, and so does everything inside it: so it stands beside the app and hands its answer over, and the country is not built a second time when the account has been read. */
type Heeds = React.ContextType<typeof WiredContext>;
function Wires({ tenant, children }: { tenant: string | null; children: ReactNode }) {
  const nobody = useContext(WiredContext), [got, setGot] = useState<{ tenant: string | null; it: Heeds } | null>(null);
  // Made once for each login: were it made anew with every answer, the two would feed each other for ever.
  const beside = useMemo(() => { const hand = (it: Heeds) => setGot({ tenant, it }); return <WiredProvider tenant={tenant}><Hand to={hand} /></WiredProvider>; }, [tenant]);
  return <>{beside}<WiredContext.Provider value={got && got.tenant === tenant ? got.it : nobody}>{children}</WiredContext.Provider></>;
}
function Hand({ to }: { to: (it: Heeds) => void }) { const it = useContext(WiredContext); useEffect(() => to(it), [it, to]); return null; }

function Foot() {
  const { mineSlug, mine, stoppedAgent, chat } = useOwner(), called = mine?.name ?? stoppedAgent?.name ?? null, say = useWords("world", WORLD), waits = chat.waiting?.what ?? null, letter = useMemo(() => { const who = { name: called ?? say("yours") }; return waits === null ? null : waits === "order" ? { short: say("order"), long: say("orderNews") } : waits === "failed" ? { short: say("noAnswer"), long: say("noAnswerWhy", who) } : { short: say("answer"), long: say("answered", who) }; }, [waits, called, say]), agents = useAgentsHref(), onHold = useHoldToTalk(), words = useMemo(() => ({ market: say("market"), agents: say("agents"), money: say("money"), settings: say("settings"), home: say("home"), row: say("row") }), [say]);
  return <div className="ffoot" data-peek={usePeeking() || undefined}><Peek /><Row words={words} middle={<Middle />} face={{ slug: mineSlug ?? stoppedAgent?.slug ?? null, onHold, letter }} agentsHref={agents} /></div>;
}

/** What is signed and yet opens nothing: the chain or our service refuses it, however many days it has left. Home says what to do. */
const USELESS: ReadonlySet<string> = new Set(["dead-policy", "grant-too-wide", "wrong-chain"]);
/** The lantern burns as long as the permission does, and not while it opens nothing. The rope hangs from the signature on, and says "Stopped" only when an account read found nothing left to stop. */
function Corners() {
  const { account, accountFailed, mine, stoppedAgent, autonomy } = useOwner(), { go } = useFrame(), { stop, nowMs } = useNow(), say = useWords("world", WORLD), grant = account?.status.grant, until = grant?.expiresAt ? grant.expiresAt * 1000 : null, /* the owner's midnights that lie between, as Home counts them: on its last day it is still one */ left = until === null ? null : until <= nowMs ? 0 : Math.max(1, nights(nowMs, until)), useless = left !== 0 && autonomy?.state === "blocked" && USELESS.has(autonomy.rule ?? "");
  const name = mine?.name ?? stoppedAgent?.name ?? say("mine"), going = stop.phase === "sending" || stop.phase === "accepted", /* his permission is being signed at this moment: a stop would be about the old one, so the rope opens the page that says so */ wait = stop.renewing && !going && stop.phase !== "counting";
  return <>
    {grant ? <Lantern left={left} whole={30} state={useless ? "dark" : left === null ? "unknown" : left <= 0 ? "dark" : left <= 3 ? "low" : "lit"} word={useless || left === null ? say("permission") : left <= 0 ? say("over") : say(left === 1 ? "day" : "days", { n: left })} until={useless ? say("useless") : until === null ? say("unread") : left ? say("until", { date: shortDay(until) }) : shortDay(until)} href="/grant" /> : <Mark />}
    {stop.offered ? <Rope word={say(going ? "stopping" : wait ? "wait" : "stop")} label={say(wait ? "waitLabel" : "stopLabel", { name })} dead={going} pale={going || wait} onRing={stop.phase === "counting" ? stop.now : wait ? () => go("/home#stop") : stop.start} /> : stoppedAgent ? <Rope word={say("stopped")} label={say("stopped")} dead onRing={() => {}} /> : account && account.session.hosted && !account.session.address ? <ConnectPlate>{say("connect")}</ConnectPlate> : /* nobody could read who is here or what runs: the rope hangs all the same, and its hill says what can be stopped without it */ !account && accountFailed ? <Rope word={say("stop")} label={say("stopLabel", { name })} onRing={() => go("/home#stop")} /> : null}
  </>;
}
