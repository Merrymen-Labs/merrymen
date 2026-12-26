"use client";
/**
 * THE COINS IT WOULD LIKE. It found them and may not trade them. A yes puts a coin on the owner's list, and one signature,
 * for all of them together, lets the agent trade it: that is signed in the one place where everything is signed. Until then
 * what was said yes to hangs on a string. "I can trade it now" is said when the new permission is in use and the server
 * says so, never before.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CanBuy } from "@/lib/can-buy";
import { requestJson } from "@/terminal/request-json";
import { useFrame, useOwner } from "../../../frame/frame";
import { usePose } from "../../../frame/him";
import { OnHill } from "../../../frame/hill";
import { useNow } from "../../../frame/now";
import { Bow, Gold, Mist, Plate, Say } from "../../../kit";
import { coinHref } from "../../../logic/place";
import { useProposals } from "../../../logic/useProposals";
import { Spoken, useWords } from "../../../words";
import { answerIn } from "../../market/can";
import { useGlide } from "../../market/glide";
import { useMarket } from "../../market/useMarket";
import { short } from "../lines";
import { HOME } from "../words";
import { Shut, useAtHome, useBook, useTop } from "./book";
import { listed } from "./figures";
import { useStanding } from "./standing";
import { spotOf, Strung, type Hung, type Spots } from "./strung";
import { Token } from "./token";
import { Full, NotTaken, OneWish } from "./wish";
import { allAtOnce, changeKept, inLine, NOTHING_KEPT, onFrom, readKept, roomIn, stocksOnly, wishesOf, without, type Kept, type Wish } from "./wishes";
import { HILLS } from "./words";

type Words = ReturnType<typeof useWords<typeof HILLS>>;
/** So long may the list take before "I can't read it" is said instead of "one moment". */
const LATE_MS = 9000, SIGNING: ReadonlySet<string> = new Set(["picked", "picked-late", "check", "stopping"]);

export default function Wants() {
  const book = useBook(), say = useWords("hills", HILLS), o = useOwner(), [turn, setTurn] = useState(0), label = say("wantsLabel");
  // What it found is no part of its books: those may be unread and this may not.
  if (book !== "open" && book !== "unread") return <Shut book={book} label={label} />;
  const owner = o.account?.session.address ?? null;
  return owner ? <Open key={`${owner} ${turn}`} owner={owner} again={() => setTurn((n) => n + 1)} /> : <Alone say={say} />;
}

/** On somebody's own machine nobody is asked: the list there is theirs to write. */
function Alone({ say }: { say: Words }) { useAtHome(); return <OnHill label={say("wantsLabel")} top={useTop()} className="hl"><Say>{say("ownMachine")}</Say><div className="hl-do"><Gold href="/settings#token">{say("addOne")}</Gold></div></OnHill>; }

const store = () => { try { return window.localStorage; } catch { return null; } };
function useKept(owner: string): [Kept, (change: (k: Kept) => Kept) => void] {
  const [kept, set] = useState<Kept>(NOTHING_KEPT); useEffect(() => set(readKept(store(), owner, Date.now())), [owner]);
  return [kept, useCallback((change) => set(changeKept(store(), owner, Date.now(), change)), [owner])];
}

/** What the server says of coins that were said yes to and are asked for no more. Asked again when something happened to the permission. */
function useSince(ids: string, turn: string): ReadonlyMap<string, CanBuy> {
  const [said, set] = useState<ReadonlyMap<string, CanBuy>>(() => new Map());
  useEffect(() => { if (!ids) return; let here = true; requestJson(`/api/eligible?addresses=${ids}`).then((b) => { if (here) set(new Map(ids.split(",").flatMap((id) => { const c = answerIn(b, id); return c ? [[id, c] as const] : []; }))); }, () => { /* not read: nothing is said about them */ }); return () => { here = false; }; }, [ids, turn]);
  return said;
}

function Open({ owner, again }: { owner: string; again: () => void }) {
  const say = useWords("hills", HILLS), home = useWords("home", HOME), o = useOwner(), { go, here, calm, tell } = useFrame(), { s } = useNow(), { market, rowOf } = useMarket(), top = useTop(), standing = useStanding(), { settings, refreshSettings } = o.chat;
  const w = useProposals({ owner }), [kept, keep] = useKept(owner), silent = w.read !== "read", stopped = o.account?.status.exists !== true; useAtHome();
  // While it is read and when it could not be read nothing is said of what was found.
  const [late, setLate] = useState(false); useEffect(() => { if (w.read !== "loading") return; const t = setTimeout(() => setLate(true), LATE_MS); return () => clearTimeout(t); }, [w.read]);
  const asked = useRef(false); useEffect(() => { if (settings === null && !asked.current) { asked.current = true; refreshSettings(); } }, [settings, refreshSettings]);

  const aside = useMemo(() => new Set(Object.keys(kept.aside)), [kept]), all = useMemo(() => wishesOf(w.proposals, { names: market.names, added: w.added, settings, aside, open: here.id ?? null }), [w.proposals, w.added, market.names, settings, aside, here.id]);
  const [looked, setLooked] = useState<readonly string[]>([]), waits = all.filter((x) => x.is === "waits"), rest = inLine(all, looked), open = rest.filter((x) => x.is !== "aside"), room = roomIn(settings), several = allAtOnce(all, room);

  // A yes is remembered here until it was signed for and picked up, so that it can be said then.
  const said = waits.filter((x) => !kept.yes[x.id]).map((x) => x.id).join(); useEffect(() => { if (said) keep((k) => ({ ...k, yes: { ...k.yes, ...Object.fromEntries(waits.filter((x) => said.includes(x.id)).map((x) => [x.id, { symbol: x.p.symbol, atMs: Date.now() }])) } })); }, [said]); // eslint-disable-line react-hooks/exhaustive-deps
  const gone = !silent && !stopped ? Object.keys(kept.yes).filter((id) => !all.some((x) => x.id === id)).slice(-10) : [], since = useSince(gone.join(), s.kind), nameOf = (id: string) => kept.yes[id]?.symbol ?? "";
  const mayNow = gone.filter((id) => since.get(id)?.can === "yes"), unsigned = gone.filter((id) => since.get(id)?.code === "not-signed-yet"), other = gone.filter((id) => since.has(id) && !mayNow.includes(id) && !unsigned.includes(id));
  const told = useRef<string[]>([]); useEffect(() => { told.current = [...mayNow, ...other]; }); useEffect(() => () => { if (told.current.length) keep((k) => ({ ...k, yes: without(k.yes, told.current) })); }, [keep]);

  const picture = (id: string) => { const r = rowOf(id); return r?.kind === "launch" ? r.picture : null; };
  const hung: Hung[] = [...waits.map((x) => ({ id: x.id, text: x.p.symbol, picture: picture(x.id) })), ...unsigned.map((id) => ({ id, text: nameOf(id), picture: picture(id) }))];

  // ── a yes ──
  const spots = useRef<Spots>(new Map()), list = useGlide<HTMLUListElement>(rest.map((x) => x.id + x.is).join()), head = useRef<HTMLDivElement>(null), [last, setLast] = useState<string | null>(null), n = w.added.size, had = useRef(n);
  const mark = (ids: readonly string[]) => { for (const id of ids) { const el = list.current?.querySelector(`[data-id="${id}"] .hl-token`); if (el) spots.current.set(id, spotOf(el)); } };
  const yes = (x: Wish) => { mark([x.id]); setLast(x.id); void w.approve(x.p); }, yesAll = () => { mark(several.map((x) => x.id)); setLast("all"); void w.addAll(several.map((x) => x.p)); };
  // The list took it. The page goes up to where it hangs now, and the keyboard with it when the button it was on is gone.
  useEffect(() => {
    if (n <= had.current) { had.current = n; return; } had.current = n; refreshSettings(); const el = head.current; if (!el) return; el.closest(".fhill")?.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
    if (!document.activeElement || document.activeElement === document.body) el.focus({ preventScroll: true }); else tell(el.textContent ?? "");
  }, [n, calm, refreshSettings, tell]);

  // ── not now, and looked at again ──
  // The word that was pressed is gone with its line. The keyboard goes on to the name of the next coin, where a second press does no harm.
  const onTo = useRef<string | null>(null);
  useEffect(() => { const id = onTo.current; onTo.current = null; if (!id || (document.activeElement && document.activeElement !== document.body)) return; list.current?.querySelector<HTMLElement>(`[data-id="${id}"] a, [data-id="${id}"] button`)?.focus({ preventScroll: true }); }, [kept, list]);
  const putAside = (x: Wish) => { onTo.current = onFrom(rest, x); setLooked((l) => l.filter((id) => id !== x.id)); keep((k) => ({ ...k, aside: { ...k.aside, [x.id]: Date.now() } })); };
  const lookAgain = (x: Wish) => { onTo.current = x.id; setLooked((l) => [...l.filter((id) => id !== x.id), x.id]); keep((k) => ({ ...k, aside: without(k.aside, [x.id]) })); };

  // They ask while there is something to ask, and are glad of a yes.
  const [talks, setTalks] = useState(true), asks = open.some((x) => x.is === "asked"); useEffect(() => { if (!asks) return; const t = setTimeout(() => setTalks(false), 5200); return () => clearTimeout(t); }, [asks]);
  usePose(n > 0 || mayNow.length ? "up" : asks && talks ? "talk" : null);

  const names = (ids: readonly { id: string; text: string }[]): ReactNode => (ids.length > 2 ? <b className="hl-nb">{say("coins", { n: ids.length })}</b> : listed(ids.map((c) => <Gold key={c.id} href={coinHref(c.id)}>{short(c.text)}</Gold>)));
  const mine = (ids: readonly string[]) => names(ids.map((id) => ({ id, text: nameOf(id) }))), page = (children: ReactNode) => <OnHill label={say("wantsLabel")} top={top} className="hl hl-wants">{children}</OnHill>;

  if (stopped) return page(<><Say>{home("stopped")}</Say><p className="hl-as">{say("stoppedAsk")}</p><div className="hl-do"><Gold href="/home">{say("back")}</Gold></div></>);
  if (silent) return page(late || w.read === "failed" ? <><Say>{say("unreadWants")}</Say><div className="hl-do"><Plate onPress={again}>{home("retry")}</Plate></div></> : <Mist>{home("reading")}</Mist>);

  const signing = SIGNING.has(s.kind) ? standing : null, busy = w.adding !== null, stocks = stocksOnly(settings), full = asks && room === 0;
  return page(<>
    <div ref={head} tabIndex={-1} className="hl-wants-h">
      {hung.length ? <Say>{signing ? signing.head : say.with(n > 0 ? "addedCant" : "cant", { coins: names(hung) })}</Say>
        : mayNow.length ? <Say>{say.with("canTrade", { coins: mine(mayNow) })}</Say>
        : all.length ? <Say>{say.with("found", { n: <b className="hl-nb">{say(all.length === 1 ? "coin1" : "coins", { n: all.length })}</b> })}</Say>
        : <Say>{say("foundNone")}</Say>}
    </div>
    {hung.length > 0 && <>
      <Strung coins={hung} from={spots} named={hung.length > 2 || signing !== null} />
      {signing ? <>{signing.why && <p className="hl-as">{signing.why}</p>}{signing.help && <div className="hl-do">{signing.help}</div>}</> : <>
        <p className="hl-as">{say("signWhy")} {say(w.covered > 0 ? "signCoversN" : "signCovers", { n: w.covered })}</p>
        <div className="hl-sign"><Bow onDraw={() => go(o.resignHref)}>{say("sign")}</Bow></div></>}
    </>}
    {mayNow.length > 0 && <p className="hl-as">{hung.length > 0 && <>{say.with("canTrade", { coins: mine(mayNow) })} </>}{say("canTradeWhy")}</p>}
    {!all.length && !hung.length && !mayNow.length && <p className="hl-as">{say("foundNoneWhy")}</p>}
    {other.map((id) => <p key={id} className="hl-as"><Gold small href={coinHref(id)}>{short(nameOf(id))}</Gold>: <Spoken>{since.get(id)!.say}</Spoken></p>)}
    {(hung.length > 0 || asks) && stocks && <p className="hl-as"><b>{say("stocksOnly")}</b> <Gold small href="/settings#assets">{say("change")}</Gold></p>}
    {rest.length > 0 && <>
      {full && <p className="hl-as"><Full say={say} /></p>}
      <div className="hl-all" data-too={hung.length || mayNow.length ? "" : undefined}>
        {hung.length || mayNow.length ? open.length > 0 && <h2 className="hl-too">{say(open.length === 1 ? "too1" : "too")}</h2> : asks && !stocks && !full && <p className="hl-as">{say("foundWhy")}</p>}
        {several.length > 0 && <Gold busy={w.adding === "all"} onPress={() => { if (!busy) yesAll(); }}>{several.length === open.length && open.length === rest.length ? say("yesAll") : say("yesThese", { n: several.length })}</Gold>}
      </div>
      {w.error && last === "all" && <NotTaken error={w.error} say={say} />}
      <ul ref={list} className="hl-wishes" role="list">{rest.map((x) => (x.is === "aside"
        ? <li key={x.id} data-id={x.id} className="hl-wish-off"><Token text={x.p.symbol} picture={picture(x.id)} size={32} /><span>{short(x.p.symbol)}</span><Gold small label={say("lookAt", { coin: short(x.p.symbol) })} onPress={() => lookAgain(x)}>{say("lookAgain")}</Gold></li>
        : <OneWish key={x.id} x={x} picture={picture(x.id)} say={say} busy={w.adding === x.p.token || w.adding === "all"} off={busy} meant={here.id?.toLowerCase() === x.id} error={last === x.id ? w.error : ""} onYes={full ? null : () => yes(x)} onAside={() => putAside(x)} />))}</ul>
    </>}
    <div className="hl-do"><Gold href="/home">{say("back")}</Gold></div>
  </>);
}
