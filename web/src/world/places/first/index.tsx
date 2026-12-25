"use client";
/**
 * THE FIRST VISIT: somebody comes, they are given a name, their owner connects, chooses one number, says yes once, knows
 * what holds the key, and sees what is still missing. One figure, one hill and one hand that signs from the first page to
 * the last: only the words change. Each page has an address (/create#number), so Back goes back, and what was said is
 * kept in this browser, so a reload, a phone call or a closed tab loses nothing. An address opens a page and does nothing.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { isPrivyOwned } from "@/lib/session";
import { privyEnabled } from "@/lib/privy-client";
import { useFrame, useOwner } from "../../frame/frame";
import { InSky, OnHill } from "../../frame/hill";
import { useQuiet } from "../../frame/show";
import { draftLook } from "../../logic/looks";
import { useCreate } from "../../logic/useCreate";
import type { Pose } from "../../engine/api";
import { useWords } from "../../words";
import { askHref, askOf } from "./ask/address";
import type { Step } from "./ask/book";
import { bring, useBook } from "./ask/bring";
import { AskMe } from "./ask-me";
import { Called } from "./beside";
import { Coins } from "./coins";
import { Connect } from "./connect";
import { Decide, Who, type Answer } from "./decide";
import { Ending } from "./ending";
import { LYING, useFront, useLarge } from "./front";
import { askedOf, dayOf, isName, loadKept, NOTHING, saveKept, type Asked, type Kept } from "./kept";
import { TheKey } from "./key";
import { looked, namesOf, onList, sameList } from "./list";
import { Meet, Says, useMeeting } from "./meeting";
import { NameField } from "./name-field";
import { NumberSky, One } from "./number";
import { useToday } from "./others";
import { useSignedIn, useWalletComing } from "./signed-in";
import { Sign, useMoment } from "./signing";
import { useStands } from "./stand";
import { viewOf, type View } from "./view";
import { FIRST } from "./words";
import { Yes } from "./yes";

/** Whoever comes for an answer gets the book together with this page, not after it. */
if (typeof window !== "undefined" && askOf(window.location.hash.slice(1)) !== undefined) void bring().catch(() => {});
const BACKUP = (account: string) => `merrymen.backup.${account.toLowerCase()}`, putAway = (account: string) => { try { return localStorage.getItem(BACKUP(account)) === "1"; } catch { return false; } };
/** How they stand on each page. Nothing here is news: what is done is acted once, where it happens. */
const POSE: Partial<Record<View, Pose>> = { connect: "wait", number: "bow", yes: "bow", coins: "think", hoops: "bow", key: "think", failed: "shrug", "check-failed": "shrug", stopped: "sit" };
/** From the deal to the key there is one thing to do, so the row of places is out of the way. It comes back with everything that is theirs from then on. */
const BARE: ReadonlySet<View> = new Set<View>(["yes", "hoops", "key"]);
/** In a low window these two need the whole hill as well. */
const ROOMLESS: ReadonlySet<View> = new Set<View>(["number", "coins"]);
/** The pages that speak of an agent they already have. That one stands there, and not the one who was only met. */
const THEIRS: ReadonlySet<View> = new Set<View>(["exists", "stopped", "resume"]);
const STEPS: ReadonlySet<string> = new Set<Asked>(["meet", "connect", "number", "yes", "coins"]);
/** What belongs to the page that somebody asks from. */
const ASKS: Partial<Record<View, Step>> = { meet: "meet", connect: "connect", "no-signer": "connect", number: "number", yes: "yes", coins: "coins", key: "key", stones: "stones", exists: "stones", stopped: "stones", resume: "yes" };
/** True only while the page still is what the server sent. The server knows no storage, so the first drawing here must not know it either; on the way from another page it is read at once. */
const never = () => () => {}, useSent = () => useSyncExternalStore(never, () => false, () => true);
const metBefore = (all: Kept) => !!draftLook() && (all.step !== "meet" || !!all.made);
/** How long the landed arrow is looked at before the next page comes. */
const LANDED_MS = 2600, GRACE_MS = 4000;

export default function First(): ReactNode {
  const say = useWords("first", FIRST), { here, go, back, lock, wide, low, w, h, sent: guessed, calm, world } = useFrame(), o = useOwner(), { opening, offer } = useToday(), who = useSignedIn();
  useQuiet(true, "first visit");

  // ── what this browser remembers ──
  const sent = useSent(), [kept, setKept] = useState<Kept | null>(() => (sent ? null : looked(loadKept()))), [face, setFace] = useState(() => !!kept && metBefore(kept)), [forgets, setForgets] = useState(false), k = kept ?? NOTHING, keep = useCallback((p: Partial<Kept>) => setKept((was) => ({ ...(was ?? NOTHING), ...p })), []);
  useEffect(() => { if (kept) return; const all = looked(loadKept()); setFace(metBefore(all)); setKept(all); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (kept) setForgets(!saveKept(kept)); }, [kept]);
  const number = k.number, day = dayOf(k);

  // ── the hand that signs ──
  const c = useCreate({ account: o.account, accountFailed: o.accountFailed, onRefresh: o.refreshAccount, onBack: () => go("/home"), onDone: () => go("/home") }), signedIn = !!o.account?.session.address || o.account?.session.hosted === false;
  // It signs what it held when it was last drawn: it is told in time, and the bow waits until it has heard.
  const { setName, setTrade, setDay, setStrategy, setBasket, setPaper, restoreCoins, basket, wizardTokens: added } = c, name = k.name.trim(), fresh = !c.grant;
  useEffect(() => { if (fresh && name) setName(name); }, [fresh, name, setName]);
  useEffect(() => { if (fresh && number !== null && day !== null) { setTrade(String(number)); setDay(String(day)); } }, [fresh, number, day, setTrade, setDay]);
  const listed = k.list !== null; useEffect(() => { if (fresh) setStrategy(listed ? "steady-basket" : "trencher"); }, [fresh, listed, setStrategy]);
  // The list goes into its hand once, as it was left here. From then on the rings are drawn in the hand, and what is kept follows them.
  const [holds, setHolds] = useState(false), setupHere = !!c.setupRequest?.id; useEffect(() => { if (!kept || holds) return; if (kept.list) { restoreCoins(kept.coins); setBasket(kept.list); } setPaper(false); setHolds(true); }, [kept, holds, restoreCoins, setBasket, setPaper]);
  useEffect(() => { if (holds && listed && !setupHere) setKept((was) => (!was?.list || sameList(was, basket, added) ? was : { ...was, ...onList(basket, added), lost: was.lost.filter((s) => !basket.includes(s)) })); }, [holds, basket, added, listed, setupHere]);
  const heard = holds && c.name === name && c.trade === String(number) && c.day === String(day) && c.strategy === (listed ? "steady-basket" : "trencher") && (!listed || sameList(k, basket, added));

  // ── which page ──
  const [mine, setMine] = useState<string | null>(null), coming = useWalletComing(), session = o.account?.session.address ?? null, [grace, setGrace] = useState(true);
  useEffect(() => { setGrace(true); const t = setTimeout(() => setGrace(false), GRACE_MS); return () => clearTimeout(t); }, [session, coming]);
  const account = c.grant?.smartAccount ?? null, moment = useMoment(c), stopped = o.owner.kind === "stopped-stored" || o.owner.kind === "stopped-removed";
  const now = viewOf({ phase: c.phase, busy: c.busy, stopped, checking: o.owner.kind === "checking", waitForSigner: coming || grace, face, asked: askedOf(here.open), kept: k,
    grant: c.grant && account ? { account, armed: c.armed, backedUp: mine === account || putAway(account), ownKey: !!c.grant.demoOwnerPrivateKey && !isPrivyOwned(c.grant) } : null });
  // Whoever only came to sign in and has one already is through: theirs stands at home. Whoever had met another one here is told first that they have one.
  const cameIn = useRef(false); if (now === "connect" && !face) cameIn.current = true;
  const through = now === "exists" && cameIn.current; useEffect(() => { if (through) go("/home", { replace: true }); }, [through]); // eslint-disable-line react-hooks/exhaustive-deps
  // The arrow is seen landing before the page about the key comes.
  const signing = useRef(false), [landing, setLanding] = useState(false); if (c.busy) signing.current = true;
  // Another window made one meanwhile, or another account came in there: this one is read again, and the page that belongs to it comes.
  const gone = c.error?.why === "exists" || c.error?.why === "wallet"; useEffect(() => { if (gone) o.refreshAccount(); }, [gone]); // eslint-disable-line react-hooks/exhaustive-deps
  // What was signed here belongs to this visit until they are through it.
  useEffect(() => { if (!account || !signing.current) return; keep({ made: account.toLowerCase() }); if (c.armed) { signing.current = false; setLanding(true); } }, [account, c.armed, keep]);
  useEffect(() => { if (!landing) return; const t = setTimeout(() => setLanding(false), calm ? 900 : LANDED_MS); return () => clearTimeout(t); }, [landing, calm]);
  // What an assistant made ready is read and answered on a page of its own. From here it would be signed without having been shown.
  const setup = !c.grant && !c.busy ? c.setupRequest?.id ?? null : null, view: View = setup ? "setup" : landing || (signing.current && c.armed && !!c.grant) ? "hoops" : through ? "reading" : now;

  const told = useRef(false); useEffect(() => { if (landing && !told.current) { told.current = true; o.refreshAccount(); void world.act({ key: `signed:${account}`, kind: "renewed", line: say("hHeadDone"), at: Date.now() }); } }, [landing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Somebody asks something: they stay where they are, and go on from there. While a hand is signing nobody is asked anything.
  const wants = askOf(here.open) !== undefined && !c.busy && view !== "hoops" && view !== "reading", fromHere = useRef(false), askThem = () => { fromHere.current = true; go(askHref()); };
  // From a page that stands here they go over when the book is there; whoever came straight for it sees an empty hill until then.
  const Ask = useBook(wants), asks = wants && (!!Ask || !fromHere.current);

  // The address says which page stands there, so Back and a reload find it again. Whoever is already on their way out is not called back by it.
  useEffect(() => { if (!kept || !STEPS.has(view) || askOf(here.open) !== undefined) return; if (kept.step !== view) keep({ step: view as Asked }); if (here.open !== view && !window.location.search && window.location.pathname === "/create") go(`/create#${view}`, { replace: true }); }, [view, here.open, kept, keep, go]);
  useEffect(() => { const root = document.documentElement; root.dataset.first = asks ? "ask" : view; return () => { delete root.dataset.first; }; }, [view, asks]);
  useEffect(() => (c.busy ? lock(say("hLock")) : undefined), [c.busy, lock, say]);
  useEffect(() => { if (!c.busy) return; const guard = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener("beforeunload", guard); return () => window.removeEventListener("beforeunload", guard); }, [c.busy]);

  // ── who stands there ──
  // Somebody who comes back when all is done finds the one they made: nobody is met then, and no name is written over theirs.
  const meet = view === "meet" && !asks, over = !meet && !!k.made && !k.name, m = useMeeting({ name: kept ? k.name : null, on: meet, keepName: (n) => { if (!over) keep({ name: n }); } }), field = useRef<HTMLInputElement>(null), [nameless, setNameless] = useState(false);
  useStands(THEIRS.has(view) ? null : m.one?.look ?? null, POSE[view] ?? "you");
  const to = (step: Asked) => go(`/create#${step}`);
  const keepOne = () => { if (!m.one) return; const n = m.one.name.trim(); if (!isName(n)) { setNameless(true); field.current?.focus(); return; } setFace(true); keep({ name: n }); to(signedIn ? "number" : "connect"); };
  const [again, setAgain] = useState(false), later = () => { keep({ step: "number" }); go("/home"); };
  /** They are through: only whose face is still on its way is remembered. */
  const leave = (href: string) => { const grant = c.grant; saveKept({ ...NOTHING, made: k.made }); if (grant) o.setAccount((now) => (now ? { ...now, status: { ...now.status, exists: true, grant } } : now)); o.refreshAccount(); go(href); };

  // ── the page ──
  const bare = (asks && !wide) || BARE.has(view) || (low > 0 && ROOMLESS.has(view)) || (!wide && h < LYING), { ref, top, edge } = useFront(0, bare ? 8 : undefined), theirs = o.mine?.name ?? o.stoppedAgent?.name ?? null, shown = name || (c.grant ? theirs || c.name : m.one?.name.trim()) || "";
  /** Nobody was met yet: whoever stands there is anybody, and has no name to be kept. */
  const unmet = view === "connect" && !face;
  const signedOut = () => o.invalidateOwnerView(), whoLine = <Who onDone={signedOut} />, list = useMemo(() => namesOf(k), [k]);
  const page = (): ReactNode => {
    switch (view) {
      case "meet": return <Meet m={m} field={tiny ? named : null} why={!tiny || large} opening={opening} forgets={forgets} onKeep={keepOne} onHave={signedIn ? null : () => { setAgain(true); to("connect"); }} />;
      case "connect": case "no-signer": return view === "no-signer" && !privyEnabled() ? <Decide view="no-signer" name={theirs} busy={o.accountBusy} onRetry={o.refreshAccount} onFresh={() => go("/create", { load: true })} onSignedOut={signedOut} /> : <Connect name={unmet ? "" : shown} back={again && !face} signer={view === "no-signer"} onDone={o.invalidateOwnerView} onMeet={() => { setAgain(false); to("meet"); }} />;
      case "number": return <One name={shown} number={number} day={day} coins={!listed} opening={opening} onNumber={(n) => keep({ number: n, day: null })} onNext={() => to("yes")} onLater={later} />;
      case "yes": return number === null || day === null ? null : <Yes c={c} name={shown} number={number} day={day} dayIsTheirs={k.day !== null} list={list} ready={heard} opening={opening} offer={offer} nowMs={Date.now()} onDay={(d) => keep({ day: d })} onNot={() => to("number")} />;
      case "coins": return <Coins c={c} name={shown} listed={listed} lost={k.lost} onListed={(on) => keep(on ? { ...onList(basket, added), lost: [] } : { list: null, coins: [], lost: [] })} onKeep={() => { keep({ lost: [] }); to("yes"); }} />;
      case "hoops": return <Sign c={c} moment={moment} name={shown} />;
      case "key": return c.grant ? <TheKey c={c} grant={c.grant} way={who?.way ?? null} onKept={() => setMine(account)} /> : null;
      case "stones": return <Ending name={shown} status={o.account?.status ?? null} opening={opening} onMoney={() => leave("/deposit")} onHome={() => leave("/home")} />;
      default: return <Decide view={view as Answer} name={theirs} setup={setup} busy={o.accountBusy} onRetry={o.refreshAccount} onFresh={() => go("/create", { load: true })} onSignedOut={signedOut} />;
    }
  };
  // A page comes in when a step follows another. The first one of a visit just stands there: somebody may be reading it since the server sent it.
  const stood = useRef(view), follows = useRef(false); if (stood.current !== view) { follows.current = stood.current !== "reading"; stood.current = view; }
  // A new page starts at its top, and whoever listens to it hears it from the beginning: also the one that comes after a look at the account, as after signing in.
  const was = useRef<View | null>(null); useEffect(() => { if (view === "reading") return; const first = was.current === null; was.current = view; if (first) return; const e = ref.current; e?.closest(".fhill")?.scrollTo({ top: 0 }); e?.focus({ preventScroll: true }); }, [view, ref]);
  const inSky = THEIRS.has(view) ? theirs : (view === "connect" && !unmet) || view === "key" || view === "stones" || landing ? shown : null;
  // How much sky there is. In a low window they stand on the right and their name on the left; in a very low one, on the narrowest phones and with large letters, it stands on the hill. Where the lantern and the rope hang, it hangs under them or not at all.
  const large = useLarge() && !wide, beside = !wide && low === 1, flat = wide && h < 560, tiny = !wide && (w < 340 || low === 2 || large), small = !wide && edge < 400, hangs = !!c.grant || THEIRS.has(view), big = wide ? (flat ? 60 : w < 1240 ? 118 : 150) : beside ? 64 : small ? 58 : 88, skyOf = ["fi-sky fi-sky-name", beside ? "fi-sky-left" : small ? "fi-sky-low" : flat ? "fi-sky-flat" : wide && hangs && "fi-sky-under", beside && hangs && "fi-sky-hangs"].filter(Boolean).join(" ");
  const named = meet && m.one ? <NameField field={field} tag={m.one.n} size={wide ? big : tiny ? 50 : beside ? 64 : small ? 58 : 92} value={m.one.name} onChange={(n) => { setNameless(false); m.rename(n); }} onDone={m.named} label={say("mName")} empty={say("mName")} hint={small || beside || flat ? null : say("mTap")} error={nameless ? say(m.one.name.trim() ? "mBadName" : "mNoName") : null} /> : null;
  const sky = meet ? (named && !tiny ? <InSky className={skyOf}>{named}{beside ? <Says m={m} under /> : null}</InSky> : null)
    : (view === "number" && !large) || (wide && (view === "yes" || view === "coins" || (view === "hoops" && !landing))) ? <NumberSky number={number} wide={wide} side={tiny || (!wide && !beside && edge < 330)} low={beside} small={small} flat={flat} />
    : inSky && (wide ? !(flat && hangs) : (!tiny && edge > (beside ? 220 : 290) && !(small && hangs && !beside))) ? <InSky className={skyOf}><Called name={inSky} size={big} /></InSky> : null;
  const crowded = !wide && !low && edge < 330; useEffect(() => { const root = document.documentElement; root.toggleAttribute("data-first-low", crowded); root.toggleAttribute("data-first-bare", bare); return () => { root.removeAttribute("data-first-low"); root.removeAttribute("data-first-bare"); }; }, [crowded, bare]);
  if (asks) return <>{m.clouds}{Ask ? <Ask opening={opening} offer={offer} step={ASKS[view] ?? "meet"} drawn={m.drawn} seed={m.one?.look.seed ?? shown} onGoOn={() => { if (fromHere.current) { fromHere.current = false; back(); } else go(STEPS.has(view) ? `/create#${view}` : "/create", { replace: true }); }} /> : <OnHill label={say("vAsk")} title="" className="fi">{null}</OnHill>}</>;
  return <>
    {sky}
    {meet && !(beside && !tiny) ? <Says m={m} /> : null}
    {m.clouds}
    {ASKS[view] ? <AskMe onPress={askThem} /> : null}
    <OnHill label={say(LABEL[view] ?? "mLabel")} title="" top={top} className={guessed && meet ? "fi fi-sent fi-sent-meet" : "fi"}><div ref={ref} tabIndex={-1} className="fi-front fi-mid" data-view={view}><div className={follows.current ? "fi-page is-next" : "fi-page"} key={view}>{page()}{view === "number" && wide ? whoLine : null}</div></div>{view === "number" && !wide ? <div className="fi-mid fi-after">{whoLine}</div> : null}</OnHill>
  </>;
}
const LABEL: Partial<Record<View, keyof typeof FIRST>> = { connect: "cLabel", number: "nLabel", yes: "yLabel", coins: "oLabel", hoops: "hLabel", key: "kLabel", stones: "sLabel" };
