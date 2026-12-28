"use client";
/** WHAT STANDS UNDER A THING: his first sentence, whatever changes it, and then the rest of what he has to say about it, in parts. */
import type { ReactNode } from "react";
import { Plate } from "../../kit";
import { useOwner } from "../../frame/frame";
import { useWords } from "../../words";
import type { Tent } from "./form";
import type { Speak } from "./figures";
import { hasLine } from "./has";
import { Head, Under, useOpenLine } from "./line";
import { Control, Monologue } from "./lines";
import { linesOf, type LineId, type ThingId } from "./table";
import { saidIn, type First } from "./tell";
import { Account } from "./things/account";
import { AppsPart } from "./things/apps";
import { Bell } from "./things/bell";
import { Gate } from "./things/gate";
import { Hunt } from "./things/hunt";
import { PictureLine } from "./things/me";
import { Much } from "./things/much";
import { Orders } from "./things/orders";
import { PerpsRules } from "./things/perps";
import { TelegramBody } from "./things/telegram";
import { XPart } from "./things/x";
import { SETTINGS, type Word } from "./words";

/** Things whose first sentence needs no unfolding: what changes it stands right below. */
export const OPEN_BODY: ReadonlySet<LineId> = new Set<LineId>(["real", "telegram", "apps", "orders", "hunt", "perps", "signin"]);
/** Long talks fall into parts, each with a word over it. */
export const PARTS: Partial<Record<ThingId, readonly { title: Word; ids: readonly LineId[] }[]>> = {
  birds: [{ title: "p_chat", ids: ["chatmay", "chatsend", "chatday", "chats"] }, { title: "p_writes", ids: ["notify", "every", "digest"] }, { title: "p_groups", ids: ["groups", "groupcoins", "chatty"] }],
  coins: [{ title: "p_hunt", ids: ["huntlive", "fast", "scan", "scanevery", "focus"] }, { title: "p_dark", ids: ["scout", "scoutall", "scouteach"] }, { title: "p_launch", ids: ["launches", "launchsize", "launchmax", "launchhold", "launchexit"] }, { title: "p_fomo", ids: ["fomo", "fomowatch", "fomoact"] }],
  box: [{ title: "p_trade", ids: ["lookevery", "slip", "venue", "desk", "desksteps", "fee"] }, { title: "p_checks", ids: ["impact", "pool", "jump", "raised", "smallest"] }, { title: "p_contracts", ids: ["vault", "breaker", "v4", "pons"] }, { title: "p_test", ids: ["selftest"] }, { title: "own_title", ids: ["streams", "chainkeys", "minekeys", "computer", "voicenotes"] }, { title: "p_off", ids: ["practice", "practicemoney"] }],
};

export function Thing({ id, tent, one, why, next, perps, solana }: { id: ThingId; tent: Tent | null; one: First | null; why: ReactNode; next?: ReactNode; perps: boolean; solana: boolean }) {
  const say = useWords("settings", SETTINGS), open = useOpenLine(), said = saidIn(one);
  const rest = linesOf(id).filter((x) => !said.includes(x) && hasLine(x, { hosted: tent?.f.hosted ?? true, fomo: tent?.form.fomoOn === true, fleetOnly: tent?.form.fomoFleetOnly === true, perps, solana, phase: tent ? "ready" : "out" })), parts = PARTS[id];
  return <>
    {/* What keeps him from trading stands first: on a small phone the rest of the page is below the edge. */ why && <p className="s-why">{why}</p>}{one && <Head {...one} say={say} />}{next}
    {open && said.includes(open) && !OPEN_BODY.has(open) && <Under key={open} id={open} say={say}><Control id={open} say={say} /></Under>}
    {tent || id === "perps" ? <Body id={id} say={say} perps={perps} /> : null}
    {id === "account" ? <Account say={say} /> : id === "bell" ? <Bell say={say} /> : tent && id === "much" ? <Much tent={tent} rest={rest} say={say} /> : tent && !parts ? <Monologue ids={rest.filter((x) => !OPEN_BODY.has(x))} tent={tent} say={say} /> : null}
    {tent && id === "me" ? <div className="s-lines s-lines-on"><PictureLine say={say} /></div> : null}
    {tent && parts ? parts.map((p) => { const ids = p.ids.filter((x) => rest.includes(x)); return ids.length ? <section key={p.title} className="s-part" aria-label={say(p.title)}><PartTitle>{say(p.title)}</PartTitle>{p.title === "p_fomo" && tent.form.fomoFleetOnly ? <p className="s-means">{say("fomo_fleet")}</p> : null}<Monologue ids={ids} tent={tent} say={say} /></section> : null; }) : null}
    {tent && id === "birds" && tent.f.hosted ? <section className="s-part" aria-label={say("p_x")}><PartTitle>{say("p_x")}</PartTitle><XPart /></section> : null}
  </>;
}
const PartTitle = ({ children }: { children: string }) => <h2 className="s-part-h">{children}<svg viewBox="0 0 120 9" aria-hidden="true" preserveAspectRatio="none"><path d="M2 5C22 2 40 8 62 4C84 1 100 7 118 3" /></svg></h2>;

/** What is always there under the first sentence, with no word to touch first. */
function Body({ id, say, perps }: { id: ThingId; say: Speak; perps: boolean }) {
  const { account } = useOwner(); if (id === "apps") return <AppsPart on={!!account?.session && (!account.session.hosted || !!account.session.address)} />; if (id === "perps") return <PerpsRules say={say} offered={perps} />;
  const inner = id === "real" ? <Gate /> : id === "birds" ? <TelegramBody /> : id === "orders" ? <Orders /> : id === "coins" ? <Hunt /> : id === "solana" ? <div className="s-step"><p className="s-means">{say("solana_m")}</p><Plate href="/solana">{say("solana_go")}</Plate></div> : null;
  return inner && <div className="s-body">{inner}</div>;
}
