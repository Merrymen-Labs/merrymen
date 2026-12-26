"use client";
/**
 * WHAT OPENS YOUR MONEY. For most it is their sign-in, and then there is no key to write down; for the others it is a
 * recovery key, shown only when they ask. Under it every account this browser still keeps a key for: they need nobody
 * but this browser, so they stand here also while our service is down.
 */
import { useState } from "react";
import type { Funding, SavedWallet } from "@/lib/session";
import { useFrame, useOwner } from "../../frame/frame";
import { Address, Gold, Mist, Paper, Plate, Say, Trouble, Why } from "../../kit";
import { useSavedWalletRow } from "../../logic/useSavedWalletRow";
import { MAINNET } from "../../logic/useSpotGrant";
import { knownAccount } from "../../logic/who-signs";
import { useSignedIn } from "../first/signed-in";
import { useWords } from "../../words";
import { Boards, Golds } from "./bits";
import { amount } from "./figures";
import { giveKey } from "./key-over";
import { ringOf, same } from "./keyring";
import { KeepIt, OwnKey } from "./own-key";
import { ethText } from "./pockets";
import type { SpotGrant } from "./spot";
import type { Who } from "./who";
import { MONEY } from "./words";

export function Keys({ g, who }: { g: SpotGrant; who: Who }) {
  const say = useWords("money", MONEY), o = useOwner(), signed = useSignedIn(), [shown, setShown] = useState(false), mine = g.privyOwner?.account.address ?? null;
  const ring = ringOf({ who, phase: g.phase, grant: g.grant, known: knownAccount(o.account), saved: g.savedWallets, mine, backedUp: g.backedUp, desynced: g.desynced });
  const back = <Golds><Gold href="/you">{say("back")}</Gold></Golds>, all = !("account" in ring), rest = g.savedWallets.filter((w) => all || !same(w.smartAccount, ring.account));
  const kept = <Kept wallets={rest} all={all} />;
  if (ring.kind === "write-down") return <KeepIt g={g} />;
  if (ring.kind === "reading") return <><Mist>{say("reading")}</Mist>{kept}{back}</>;
  if (ring.kind === "unread") return <><Trouble onRetry={() => { o.refreshAccount(); g.tryAccountAgain(); }} busy={o.accountBusy} retry={say("retry")}>{say("kCantSay")} {say("kCantSayWhy")}</Trouble>{kept}{back}</>;
  if (ring.kind === "none") return <><Say>{say(who === "out" ? "acOut" : "kNone")}</Say>{who === "out" ? <Boards><Plate href="/you">{say("signIn")}</Plate></Boards> : <Boards><Plate href="/create">{say("meet")}</Plate></Boards>}{kept}{back}</>;
  const account = <div className="mny-to"><Address value={ring.account} label={say("kOpens")} /></div>;
  if (ring.kind === "sign-in") return <><Say>{say(signed ? (signed.way === "x" ? "kX" : "kEmail") : "kSign")}</Say><Why>{say("kNoCopy")}</Why>{account}{kept}{back}</>;
  if (ring.kind === "other-sign-in") return <><Say>{say("kOther")}</Say><Why>{say("otherHandWhy")}</Why><div className="mny-to"><Address value={ring.owner} label={say("madeWith")} copy={false} /></div>{account}{kept}{back}</>;
  if (ring.kind === "key-here") return <><Say>{say("kOwn")}</Say>{account}<OwnKey value={ring.key} shown={shown} onShow={setShown} />{kept}{back}</>;
  return <><Say>{say("hdKey")}</Say><Why>{say("hdKeyNone")}</Why>{account}<Boards><Plate href="/you#old-wallet">{say("hdKeyGo")}</Plate></Boards>{kept}<Golds><Gold href="/withdraw">{say("out")}</Gold><Gold href="/you">{say("back")}</Gold></Golds></>;
}

/** Every account whose key lies in this browser. `all`: nothing stands above them that says which one is in use. */
export function Kept({ wallets, all }: { wallets: readonly SavedWallet[]; all?: boolean }) {
  const say = useWords("money", MONEY); if (!wallets.length) return null;
  return <section className="mny-kept"><p className="mny-sub">{say(all ? "kKeptAll" : "kKept")}</p><Why quiet>{say("kKeptWhy")}</Why>{wallets.map((w) => <Saved key={`${w.smartAccount}.${w.chainId}`} w={w} />)}</section>;
}
/** What lies in one of them, as the chain says it. Neither of the two counts a coin, and that is said where it matters. */
export function InOne({ bal }: { bal: Funding }) { const say = useWords("money", MONEY); return <>{say.with("kIn", { usd: <b>{amount(bal.usdg)}</b>, eth: <b>{ethText(bal.gasWei)}</b> })}</>; }
function Saved({ w }: { w: SavedWallet }) {
  const say = useWords("money", MONEY), f = useFrame(), r = useSavedWalletRow(w), key = w.ownerKey, take = () => { giveKey(key!, w.chainId); f.go("/withdraw"); };
  return <Paper className="mny-saved" seed={3 + (parseInt(w.smartAccount.slice(-2), 16) % 30)} label={say(w.current ? "kNow" : "kBefore")}>
    <p className="mny-saved-h">{say(w.current ? "kNow" : "kBefore")}{w.chainId !== MAINNET && <> · {say("netTest")}</>}</p>
    <Address value={w.smartAccount} label={say("address")} />
    <p>{r.bal ? r.empty ? say("kInNone") : <InOne bal={r.bal} /> : say(r.failed ? "kInUnread" : "looking")}</p>
    {key ? <><OwnKey value={key} shown={r.showKey} onShow={r.setShowKey} word={say("kShow")} />{!r.empty && <p className="mny-side"><Gold onPress={take}>{say("kTake")}</Gold></p>}</> : <p>{say("kNoKey")}</p>}
  </Paper>;
}
