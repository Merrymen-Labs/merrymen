"use client";
/**
 * MY ACCOUNT. Who you are here, on a letter that came to you; and behind it, each on a page of its own, what opens your
 * money, your $MERRYMEN and the wallets you had before. Signing out stops nobody, and that stands beside the word.
 */
import { explorerFor } from "@merrymen/core";
import { useState, type ReactNode } from "react";
import { CONNECT_ASSISTANT_HREF, useConnectAssistantOffered } from "@/terminal/assistant-connect";
import { useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { Address, Art, Face, Fold, Gold, Mist, Row, Rows, Say, Trouble, Why, YesCard, type ArtName } from "../../kit";
import { useDraftLook, useMyLook } from "../../logic/looks";
import { useSignOut } from "../../logic/useSignOut";
import { useSignedIn } from "../first/signed-in";
import { Spoken, useWords } from "../../words";
import { Golds, useAgentName, useFromTop } from "./bits";
import type { Brought } from "./brought";
import { Keys } from "./keys";
import { Letter } from "./letter";
import { OldWallet } from "./old-wallet";
import { SignIn } from "./sign-in";
import type { SpotGrant } from "./spot";
import type { Who } from "./who";
import { MONEY } from "./words";

export function Account({ g, who, open, brought }: { g: SpotGrant; who: Who; open: string | null; brought: Brought }) {
  const say = useWords("money", MONEY), view = open === "keys" || open === "old-wallet" ? open : "front"; useFromTop(view);
  return <OnHill label={say(view === "keys" ? "keys" : view === "old-wallet" ? "owTitle" : "account")} className="mny">{view === "keys" ? <Keys g={g} who={who} /> : view === "old-wallet" ? <OldWallet g={g} who={who} brought={brought} /> : <Front g={g} who={who} />}</OnHill>;
}

function Front({ g, who }: { g: SpotGrant; who: Who }) {
  const say = useWords("money", MONEY), o = useOwner(), name = useAgentName(), signed = useSignedIn(), claude = useConnectAssistantOffered(), session = o.account?.session ?? null, mine = o.mine?.slug ?? o.mineSlug ?? o.stoppedAgent?.slug ?? null, has = who === "own" || who === "stopped" || who === "check";
  const { look } = useMyLook(has ? mine : null, session?.address ?? null), draft = useDraftLook(), kept = g.savedWallets.some((w) => w.ownerKey), at = o.account?.status.grant ?? null;
  const row = (art: ArtName, title: string, under: string, href: string): ReactNode => <Row key={href} art={<Art name={art} size={38} />} title={title} under={under} href={href} />, keys = row("key", say("keys"), say("keysUnder"), "/you#keys");
  const site = (word: "acHelp" | "acTerms" | "acPrivacy", path: string) => <Gold small href={`https://merrymen.dev/${path}`}>{say(word)}</Gold>, foot = <><Why quiet>{say.with("acSite", { help: site("acHelp", "docs"), terms: site("acTerms", "terms"), privacy: site("acPrivacy", "privacy") })}</Why><Golds><Gold href="/money">{say("back")}</Gold></Golds></>;
  if (who === "reading") return <Mist>{say("reading")}</Mist>;
  // The keys of this browser need nobody but this browser, so an outage never hides them.
  if (who === "unread" || !session) return <><Trouble onRetry={o.refreshAccount} busy={o.accountBusy} retry={say("retry")}>{say("unread")}</Trouble><div className="mny-more"><Rows label={say("account")}>{keys}</Rows></div>{foot}</>;
  if (who === "out") return <><Say>{say("acOut")}</Say><Why>{say("signInSame")}</Why><SignIn onDone={o.refreshAccount} />{kept && <div className="mny-more"><Rows label={say("account")}>{keys}</Rows></div>}{foot}</>;
  const own = session.hosted === false, how = own ? "acOwnWhy" : signed ? (signed.way === "x" ? "acWithX" : "acWithEmail") : "acWithWallet";
  return <>
    <Say>{say("acYou")}</Say>
    <Letter how={say(how)} to={own ? say("acOwn") : signed ? signed.who : say("acWallet")} stamp={say("acStamp", { name })} href={has ? "/wardrobe" : undefined} face={<Face slug={has ? mine : null} look={look ?? draft ?? undefined} size={70} />} />
    {session.address && !own && <div className="mny-fold"><Fold label={say("acAddress")}><Address value={session.address} label={say("address")} /><p>{say("acOnly")} {has && say.with("acNot", { name, add: <Gold small href="/deposit">{say("add")}</Gold> })}</p></Fold></div>}
    <div className="mny-more"><Rows label={say("account")}>
      {!has && row("fire", say("meet"), say("acMeet"), "/create")}{keys}{row("coin", say("token"), say("tokenUnder"), "/you#merrymen")}{row("chestShut", say("oldWallet"), say("oldWalletUnder"), "/you#old-wallet")}
      {has && row("scarf", say("acDress", { name }), say("acDressWhy"), "/wardrobe")}{has && claude && row("question", say("acClaude", { name }), say("acClaudeWhy"), CONNECT_ASSISTANT_HREF)}
    </Rows></div>
    {!own && <Leave runs={who === "own" || who === "check"} name={name} kept={kept} />}
    {at && <p className="mny-side"><Gold small href={`${explorerFor(at.chainId)}/address/${at.smartAccount}`}>{say("acChain", { name })}</Gold></p>}
    {foot}
  </>;
}

/** Signing out ends this browser's way in and nothing else. Whoever wants the trading to end is told where that is. */
function Leave({ runs, name, kept }: { runs: boolean; name: string; kept: boolean }) {
  const say = useWords("money", MONEY), [asked, setAsked] = useState(false), [error, setError] = useState<string | null>(null), { busy, signOut } = useSignOut({ after: () => window.location.assign("/"), onStart: () => setError(null), onError: setError });
  if (!asked) return <div className="mny-leave"><Gold onPress={() => setAsked(true)}>{say("acLeave")}</Gold>{runs && <Why quiet>{say("acLeaveWhy", { name })}</Why>}</div>;
  return <div className="mny-leave"><YesCard title={say("acLeaveSay")} lines={[...(runs ? [say("acLeaveI")] : []), ...(kept ? [say("acLeaveKey")] : [])]} yes={say("acLeave")} no={say("acStay")} busy={busy} onYes={signOut} onNo={() => setAsked(false)} />{error && <p className="mny-told mny-told-no" role="alert"><Spoken>{error}</Spoken></p>}</div>;
}
