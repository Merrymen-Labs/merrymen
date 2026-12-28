"use client";
/**
 * TAKE MONEY OUT. Its door is never locked: stopped, ended, in a new browser, with a bare recovery key. What is in it, where
 * it goes, all of it said back, the bow; and afterwards the truth. The hook does what it always did; this only draws it.
 *
 * Once somebody drew the bow this stays on the page until they know how it ended, whatever else is read meanwhile.
 */
import { useEffect, useRef, useState } from "react";
import { usePrivy, useWallets } from "@privy-io/react-auth";
import { CASH, grantTrencher } from "@merrymen/core";
import { privyEnabled } from "@/lib/privy-client";
import { usePrivyOwner, type PrivyOwner } from "@/terminal/usePrivyOwner";
import { useFrame, useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { useQuiet } from "../../frame/show";
import { Mist } from "../../kit";
import { ownerKeyHere } from "../../logic/fundingNotices";
import { leaving } from "../../logic/left-out";
import { usePart } from "../../logic/usePart";
import { useRecover } from "../../logic/useRecover";
import { knownAccount } from "../../logic/who-signs";
import { useWords } from "../../words";
import { bagOf, pictureOf } from "./bag";
import { useAgentName, useFromTop, useStay } from "./bits";
import { Privately } from "./gloam-out";
import { takeKey, type Handed } from "./key-over";
import { useLaunchVault } from "./launch-vault";
import { useCoinNames } from "./names";
import { Gone, NotSent, Signing, Still, Unsure } from "./out-after";
import { InIt, type AskToSell } from "./out-bag";
import { Door } from "./out-door";
import { ALL, TakePart } from "./out-part";
import { SayBack, Whither, type Whose } from "./out-say";
import { pocketsOf } from "./pockets";
import { useLeft } from "./going";
import { rememberSent } from "./sent";
import { useSignedIn } from "../first/signed-in";
import type { Who } from "./who";
import { MONEY } from "./words";

export function Out({ who }: { who: Who }) {
  const say = useWords("money", MONEY), o = useOwner(), address = o.account?.session?.address ?? "visitor", [byKey, setByKey] = useState(false), [handed, setHanded] = useState<Handed | null>(null), [turn, setTurn] = useState(0), [held, setHeld] = useState<string | null>(null);
  // The page that keeps the keys of this browser may have handed one over. It is taken once, and only filled in: the owner still looks, and still draws the bow.
  useEffect(() => { const h = takeKey(); if (h) { setHanded(h); setByKey(true); } }, []);
  // Open once is open: a later reading never takes the page away from somebody who is in the middle of it.
  const opened = useRef(false); if (who !== "reading") opened.current = true;
  const mount = held ?? `${address} ${byKey} ${turn} ${handed ? "handed" : ""}`, all = { who, byKey, handed, onKey: (on: boolean) => { setHanded(null); setByKey(on); }, onAnew: () => { setHeld(null); setHanded(null); setTurn((n) => n + 1); }, onHold: (on: boolean) => setHeld(on ? mount : null) };
  return <OnHill label={say("out")} className="mny">{!opened.current ? <Mist>{say("reading")}</Mist> : privyEnabled() ? <WithPrivy key={mount} {...all} /> : <TakeOut key={mount} {...all} privyOwner={null} ready />}</OnHill>;
}
type Its = { who: Who; byKey: boolean; /** The key that was handed over, with its network. */ handed: Handed | null; onKey: (on: boolean) => void; /** From the beginning, with nothing kept. */ onAnew: () => void; /** From the bow until somebody has read how it ended. */ onHold: (on: boolean) => void };
function WithPrivy(p: Its) { const { ready } = usePrivy(), { ready: wallets } = useWallets(), way = useSignedIn(); return <TakeOut {...p} privyOwner={usePrivyOwner()} ready={ready && wallets} lent={way !== null} />; }

type View = "door" | "part" | "bag" | "where" | "say" | "signing" | "gone" | "still" | "unsure" | "failed";
const BAG = ALL, WHERE = "/withdraw#where", SAY = "/withdraw#say";

function TakeOut({ who, byKey, handed, onKey, onAnew, onHold, privyOwner, ready, lent = false }: Its & { privyOwner: PrivyOwner | null; ready: boolean; /** The wallet of this sign-in came with an email or X, and cannot pass coins on. */ lent?: boolean }) {
  const say = useWords("money", MONEY), f = useFrame(), o = useOwner(), name = useAgentName(), session = o.account?.session ?? null, visitor = !session?.address && session?.hosted !== false, { world } = f, at = f.here.open;
  const [looked, setLooked] = useState<string[]>([]), [whose, setWhose] = useState<Whose>({ kind: null, told: false }), [chosen, setChosen] = useState(false), [entering, setEntering] = useState(false), endedAt = useRef(0);

  // ── the question before the bow: it opens its own page, and only the bow answers yes ──
  const [asked, setAsked] = useState<null | "asked" | "yes">(null), [tried, setTried] = useState(false), answer = useRef<((yes: boolean) => void) | null>(null);
  const ask = async () => { const said = new Promise<boolean>((yes) => { answer.current = yes; }); setAsked("asked"); f.go(SAY); return said; };
  const r = useRecover({ wallet: "spot", privyOwner, session, server: knownAccount(o.account), byKey, initialOwnerKey: handed?.key, alsoLook: looked, ask });
  useEffect(() => { if (handed) r.setChainId(handed.chainId); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const reply = (yes: boolean) => { const a = answer.current; answer.current = null; if (!a) return; setAsked(yes ? "yes" : null); setTried(yes); onHold(yes); a(yes); };
  useEffect(() => { void r.expand(); return () => answer.current?.(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Back, Esc, or another page: that is a no.
  const stood = useRef(false); useEffect(() => { if (asked !== "asked") stood.current = false; else if (at === "say") stood.current = true; else if (stood.current) reply(false); }, [asked, at]); // eslint-disable-line react-hooks/exhaustive-deps
  // From the yes until something came back. What came back decides, never whether this page saw it leave: a quick answer is an answer too.
  const back = !!r.result || r.unsure || !!r.error, sent = useRef(false), signing = r.busy === "sweeping" || (asked === "yes" && !back);
  useEffect(() => { if (asked !== "yes") sent.current = false; else if (r.busy === "sweeping") sent.current = true; else if (sent.current || back) setAsked(null); }, [asked, r.busy, back]);

  // ── the look. It signs nothing, so it starts by itself, once; another coin to look for starts it again ──
  const can = r.canLook && !entering && (r.hand?.hand === "sign-in" || r.keySavedHere), begun = useRef(false), many = useRef(0);
  useEffect(() => { if (can && !begun.current && !r.known && r.busy === null) { begun.current = true; r.check(); } }, [can, r.known, r.busy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (many.current !== looked.length) { many.current = looked.length; r.check(); } }, [looked.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const { vault, again: vaultAgain } = useLaunchVault(r.known && r.newCoinVault === undefined ? r.smartAccount : null, r.activeChain, o.account?.status.grant);
  // An install of one's own that keeps the key looks by itself, on opening.
  const again = () => { setTried(false); onHold(false); vaultAgain(); if (r.canLook) r.check(); else onAnew(); };

  // ── what is in it, by the names people call it ──
  const things = [...r.balances as { symbol: string; address?: string }[], ...[...r.classHoldings, ...r.newCoins].map((h) => ({ symbol: h.symbol, address: h.token })), ...r.otherVaults.flatMap((v) => v.holdings.map((h) => ({ symbol: h.symbol, address: h.token })))];
  const nameOf = useCoinNames(things.map((t) => ({ label: t.symbol, address: t.address })), r.activeChain), bag = bagOf(r, vault, nameOf), trades = who === "own" && r.smartAccount?.toLowerCase() === o.account?.status.grant?.smartAccount.toLowerCase();

  // ── a part of it: the dollars of an agent that goes on, signed by whoever is here. One that was sent is asked after before anything else is read ──
  const grant = who === "own" && !byKey ? o.account?.status.grant ?? null : null, mineToo = grant?.chainId === 4663 ? (grant.smartAccount as `0x${string}`) : null;
  const key = (r.hand?.hand === "key" ? r.ownerKey.trim() || (o.account ? ownerKeyHere(o.account) : "") : "") as `0x${string}` | "", signs = mineToo && trades && r.known && r.clientSide && r.activeChain === 4663;
  const cash = r.balances.some((b) => (b as { address?: string }).address?.toLowerCase() === CASH.USDG.toLowerCase()), way = leaving(mineToo), begins = !!signs && (!!r.privyOwner || !!key) && cash && (!at || at === "read") && way !== "all" && way !== "private";
  const part = usePart({ account: mineToo, wallet: !begins ? null : r.privyOwner && r.hand?.hand === "sign-in" ? { smartAccount: mineToo, chainId: 4663, ownerAccount: r.privyOwner.account } : key ? { smartAccount: mineToo, chainId: 4663, ownerKey: key } : null, onLeft: useLeft(mineToo) });
  const parted = part.at.kind !== "idle";

  const res = r.result, gone = !!res?.txHash, may = r.known && !r.needsGas && !(r.empty && !bag.eth) && !r.blind && r.canSubmit;
  const view: View = parted && at !== "all" ? "part" : entering ? "door" : signing ? "signing" : res ? (gone ? "gone" : "still") : r.unsure ? "unsure" : asked === "asked" ? "say" : tried && r.error ? "failed" : !r.known ? "door" : begins ? "part" : at === "where" && chosen && may ? "where" : "bag";
  useFromTop(view); useQuiet(view === "say" || signing || gone || parted, "money goes out"); useStay(signing || part.at.kind === "busy", say("imSigning"));

  // What left is remembered as theirs, and the account is read once more. One step back from here is out, not back into the questions.
  useEffect(() => { if (!res?.txHash) return; endedAt.current ||= Date.now(); rememberSent(res.smartAccount, res.balances, endedAt.current, "all"); o.refreshAccount(); }, [res]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = useRef(at); useEffect(() => { if (!gone) left.current = at; else if (left.current !== at) f.go("/money", { replace: true }); }, [gone, at, f]);

  // ── the picture: the bag is packed with what goes, what stays lies beside it, and while it is signed there is a lamp and no movement ──
  const spot = view === "say" || view === "signing" ? "sign" : view === "gone" ? "" : "out", packed = r.known && !gone ? JSON.stringify(pictureOf(bag)) : null;
  useEffect(() => { world.go("money", spot); }, [world, spot, who]); useEffect(() => { world.data("bag", packed ? JSON.parse(packed) : null); return () => world.data("bag", null); }, [world, packed]);

  const dust = (pocketsOf(o.account?.status).wei ?? 0n) > 0n && !byKey, sellFirst: AskToSell = trades ? (text) => { o.setChatDraft(say(text)); f.go("/agent"); } : null, chain = r.chainExplorer && r.smartAccount ? `${r.chainExplorer}/address/${r.smartAccount}` : null;
  switch (view) {
    case "door": return <Door r={r} ready={ready} byKey={byKey} handed={handed} visitor={visitor} onKey={onKey} entering={entering} onEntering={setEntering} />;
    case "part": return <TakePart part={part} reads={at === "read"} name={name} mine={(lent ? null : session?.address) ?? r.feePaidTo?.[0] ?? null} linked={lent} paidTo={r.feePaidTo ?? []} account={mineToo!} coins={[...things.map((t) => t.address), ...(grant?.grantTokens ?? [])]} vaults={[r.classVault, r.newCoinVault?.vault, ...r.classVaults.map((v) => v.vault), grant && grantTrencher(grant)?.vault]} rest={bag.goes.some((t) => !/^USDG$/i.test(t.label)) || bag.vault.length + bag.fresh.length + bag.later.length + bag.dry.length > 0 || bag.launch.state === "holds"} explorer={r.chainExplorer} onSell={trades ? (draft) => { o.setChatDraft(draft); f.go("/agent"); } : null} />;
    case "bag": return <Privately account={r.smartAccount} chainId={r.activeChain} ownerKey={key || undefined} privyOwner={r.privyOwner} open={at === "private"}>{(on, below) => <InIt r={r} bag={bag} name={name} nameOf={nameOf} paysHere={o.account?.status.withdrawalPaid === true} dust={dust} whole={byKey || r.fromSignIn || r.fromKey} onWhere={() => { setChosen(true); setTried(false); f.go(WHERE); }} onAsk={sellFirst} onAgain={again} onLook={r.clientSide && r.canLook ? (a) => setLooked((l) => [...l, a]) : null} looked={looked} onKey={() => onKey(true)} byKey={byKey} on={on} below={below} />}</Privately>;
    case "where": return <Whither r={r} whose={whose} onWhose={setWhose} onBack={f.back} />;
    case "say": return <SayBack r={r} bag={bag} name={name} nameOf={nameOf} onYes={() => reply(true)} onNo={() => { reply(false); f.back(); }} />;
    case "signing": return <Signing />;
    case "gone": return <Gone res={res!} nameOf={nameOf} atMs={endedAt.current || Date.now()} explorer={r.chainExplorer} trades={trades} more={r.otherVaults.length > 0} onMore={() => { onAnew(); f.go(BAG, { replace: true }); }} onStop={() => f.go("/home#stop")} />;
    case "still": return <Still res={res!} nameOf={nameOf} onAgain={onAnew} />;
    case "unsure": return <Unsure chain={chain} busy={r.checkBlocked} error={r.error} onLook={again} />;
    case "failed": return <NotSent error={r.error!} busy={r.checkBlocked} onTry={r.recover} onOwn={r.recoverOwn} onLook={again} onBack={() => { setTried(false); onHold(false); f.go(BAG, { replace: true }); }} />;
  }
}
