"use client";
/**
 * GETTING MONEY OUT OF PERPS. Its door is open to everybody, also where Perps is switched off, also without a permission,
 * also when the server can't say which wallet it is: then the sign-in or the recovery key says it. The hook does what it
 * does for the main account, with the Perps wallet's own address; what is drawn is Money's own way out, part by part.
 *
 * What Perps traded so far was practice money, and it never leaves. What is shown here was read on the chain and is real.
 */
import { useEffect, useRef, useState } from "react";
import { usePrivy, useWallets } from "@privy-io/react-auth";
import { privyEnabled } from "@/lib/privy-client";
import { usePerpsAccount } from "@/terminal/usePerpsAccount";
import { usePrivyOwner, type PrivyOwner } from "@/terminal/usePrivyOwner";
import { useFrame, useOwner } from "../../../frame/frame";
import { OnHill } from "../../../frame/hill";
import { useQuiet } from "../../../frame/show";
import { Mist } from "../../../kit";
import { useRecover } from "../../../logic/useRecover";
import { knownAccount, type KnownAccount } from "../../../logic/who-signs";
import { useWords } from "../../../words";
import { bagOf, pictureOf } from "../bag";
import { useFromTop } from "../bits";
import { useCoinNames } from "../names";
import { Gone, NotSent, Signing, Still, Unsure } from "../out-after";
import { InIt } from "../out-bag";
import { Door } from "../out-door";
import { SayBack, Whither, type Whose } from "../out-say";
import { NoteLine } from "./perps/front";
import { useStay } from "./stay";
import { DOOR } from "./words";

const BAG = "/withdraw?wallet=perps", WHERE = `${BAG}#where`, SAY = `${BAG}#say`, NO_LAUNCH = { state: "none" } as const;

export function PerpsOut() {
  const say = useWords("door", DOOR), o = useOwner(), perps = usePerpsAccount(false), address = o.account?.session?.address ?? "visitor", [byKey, setByKey] = useState(false), [turn, setTurn] = useState(0), [held, setHeld] = useState<string | null>(null);
  // Which wallet it is, as far as the server says it. Not being able to say it never closes this door, and once it is open it stays open.
  const opened = useRef(false); if (perps.account || (!perps.busy && perps.error)) opened.current = true;
  const mount = held ?? `${address} ${byKey} ${turn}`, all = { server: knownAccount(perps.account), byKey, onKey: setByKey, onAnew: () => { setHeld(null); setTurn((n) => n + 1); }, onHold: (on: boolean) => setHeld(on ? mount : null) };
  return <OnHill key="perps-out" label={say("out")} title={say("outShort")} className="mny hut-way-out">
    {!opened.current ? <Mist>{say("reading")}</Mist> : privyEnabled() ? <WithPrivy key={mount} {...all} /> : <TakeOut key={mount} {...all} privyOwner={null} ready />}
  </OnHill>;
}
type Its = { server: KnownAccount | null; byKey: boolean; onKey: (on: boolean) => void; /** From the beginning, with nothing kept. */ onAnew: () => void; /** From the bow until somebody has read how it ended. */ onHold: (on: boolean) => void };
function WithPrivy(p: Its) { const { ready } = usePrivy(), { ready: wallets } = useWallets(); return <TakeOut {...p} privyOwner={usePrivyOwner()} ready={ready && wallets} />; }

type View = "door" | "bag" | "where" | "say" | "signing" | "gone" | "still" | "unsure" | "failed";
function TakeOut({ server, byKey, onKey, onAnew, onHold, privyOwner, ready }: Its & { privyOwner: PrivyOwner | null; ready: boolean }) {
  const say = useWords("door", DOOR), f = useFrame(), o = useOwner(), session = o.account?.session ?? null, visitor = !session?.address && session?.hosted !== false, { world } = f, at = f.here.open;
  const [looked, setLooked] = useState<string[]>([]), [whose, setWhose] = useState<Whose>({ kind: null, told: false }), [chosen, setChosen] = useState(false), [entering, setEntering] = useState(false), endedAt = useRef(0);

  // ── the question before the bow: it opens its own page, and only the bow answers yes ──
  const [asked, setAsked] = useState<null | "asked" | "yes">(null), [tried, setTried] = useState(false), answer = useRef<((yes: boolean) => void) | null>(null);
  const ask = async () => { const said = new Promise<boolean>((yes) => { answer.current = yes; }); setAsked("asked"); f.go(SAY); return said; };
  const r = useRecover({ wallet: "perps", privyOwner, session, server, byKey, alsoLook: looked, ask });
  const reply = (yes: boolean) => { const a = answer.current; answer.current = null; if (!a) return; setAsked(yes ? "yes" : null); setTried(yes); onHold(yes); a(yes); };
  useEffect(() => { void r.expand(); return () => answer.current?.(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Back, Esc, or another page: that is a no.
  const stood = useRef(false); useEffect(() => { if (asked !== "asked") stood.current = false; else if (at === "say") stood.current = true; else if (stood.current) reply(false); }, [asked, at]); // eslint-disable-line react-hooks/exhaustive-deps
  // From the yes until something came back. What came back decides, never whether this page saw it leave.
  const back = !!r.result || r.unsure || !!r.error, sent = useRef(false), signing = r.busy === "sweeping" || (asked === "yes" && !back);
  useEffect(() => { if (asked !== "yes") sent.current = false; else if (r.busy === "sweeping") sent.current = true; else if (sent.current || back) setAsked(null); }, [asked, r.busy, back]);

  // ── the look signs nothing, so it starts by itself, once; another coin to look for starts it again ──
  const can = r.canLook && !entering && (r.hand?.hand === "sign-in" || r.keySavedHere), begun = useRef(false), many = useRef(0);
  useEffect(() => { if (can && !begun.current && !r.known && r.busy === null) { begun.current = true; r.check(); } }, [can, r.known, r.busy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (many.current !== looked.length) { many.current = looked.length; r.check(); } }, [looked.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const again = () => { setTried(false); onHold(false); if (r.canLook) r.check(); else onAnew(); };

  const things = [...r.balances as { symbol: string; address?: string }[], ...r.classHoldings.map((h) => ({ symbol: h.symbol, address: h.token })), ...r.otherVaults.flatMap((v) => v.holdings.map((h) => ({ symbol: h.symbol, address: h.token })))];
  const nameOf = useCoinNames(things.map((t) => ({ label: t.symbol, address: t.address })), r.activeChain), bag = bagOf(r, NO_LAUNCH, nameOf);
  const res = r.result, gone = !!res?.txHash, may = r.known && !r.needsGas && !(r.empty && !bag.eth) && !r.blind && r.canSubmit;
  const view: View = entering ? "door" : signing ? "signing" : res ? (gone ? "gone" : "still") : r.unsure ? "unsure" : asked === "asked" ? "say" : tried && r.error ? "failed" : !r.known ? "door" : at === "where" && chosen && may ? "where" : "bag";
  useFromTop(view); useQuiet(view === "say" || signing || gone, "money goes out"); useStay(signing, say("outSigning"));

  // One step back from the end is out, not back into the questions.
  useEffect(() => { if (res?.txHash) endedAt.current ||= Date.now(); }, [res]);
  const left = useRef(at); useEffect(() => { if (!gone) left.current = at; else if (left.current !== at) f.go("/money", { replace: true }); }, [gone, at, f]);

  // The picture is the hut until there is something to pack, and then the bag, as it is for the main account.
  const full = r.known && !r.blind && !(r.empty && !bag.eth), spot = view === "say" || view === "signing" ? "sign" : view === "gone" ? "" : full ? "out" : "hut", packed = r.known && !gone ? JSON.stringify(pictureOf(bag)) : null;
  useEffect(() => { world.go("money", spot); }, [world, spot]); useEffect(() => { world.data("bag", packed ? JSON.parse(packed) : null); return () => world.data("bag", null); }, [world, packed]);

  const chain = r.chainExplorer && r.smartAccount ? `${r.chainExplorer}/address/${r.smartAccount}` : null, whence = <NoteLine art={full ? "chest" : "lamp"}>{say(full ? "outReal" : "outPractice")}</NoteLine>;
  switch (view) {
    case "door": return <>{whence}<Door r={r} ready={ready} byKey={byKey} visitor={visitor} onKey={onKey} entering={entering} onEntering={setEntering} /></>;
    case "bag": return <>{whence}<InIt r={r} bag={bag} name={say("outName")} nameOf={nameOf} dust={false} whole={byKey || r.fromSignIn || r.fromKey} onWhere={() => { setChosen(true); setTried(false); f.go(WHERE); }} onAsk={null} onAgain={again} onLook={r.clientSide && r.canLook ? (a) => setLooked((l) => [...l, a]) : null} looked={looked} onKey={() => onKey(true)} byKey={byKey} on={null} below={null} /></>;
    case "where": return <Whither r={r} whose={whose} onWhose={setWhose} onBack={f.back} />;
    case "say": return <SayBack r={r} bag={bag} name={say("outName")} nameOf={nameOf} onYes={() => reply(true)} onNo={() => { reply(false); f.back(); }} />;
    case "signing": return <Signing />;
    case "gone": return <Gone res={res!} nameOf={nameOf} atMs={endedAt.current || Date.now()} explorer={r.chainExplorer} trades={false} more={r.otherVaults.length > 0} onMore={() => { onAnew(); f.go(BAG, { replace: true }); }} onStop={() => undefined} />;
    case "still": return <Still res={res!} nameOf={nameOf} onAgain={onAnew} />;
    case "unsure": return <Unsure chain={chain} busy={r.checkBlocked} error={r.error} onLook={again} />;
    case "failed": return <NotSent error={r.error!} busy={r.checkBlocked} onTry={r.recover} onLook={again} onBack={() => { setTried(false); onHold(false); f.go(BAG, { replace: true }); }} />;
  }
}
