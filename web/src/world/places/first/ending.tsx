"use client";
/**
 * WHAT IS STILL MISSING BEFORE THE FIRST TRADE, as stepping stones, and the next one. Nothing here starts anything: there
 * is no start button, because nothing waits for one. Whether Merrymen has opened real trading is said before anybody
 * is asked for money.
 */
import type { ReactNode } from "react";
import type { AccountState } from "@/terminal/account-state";
import { Gold, Plate, Say, Stones, type StoneState } from "../../kit";
import { useWords } from "../../words";
import type { Opening } from "./others";
import { FIRST } from "./words";

export type StoneId = "permission" | "dollars" | "ether" | "open" | "look";
const some = (raw: string | null | undefined): StoneState => (raw === null || raw === undefined ? "unknown" : Number(raw) > 0 ? "done" : "missing");
/** The five stones. What could not be read is a question mark and never "missing". */
export function stonesOf({ status, opening }: { status: Pick<AccountState["status"], "balances" | "gasSponsored"> | null; opening: Opening | null }): { id: StoneId; state: StoneState }[] {
  return [
    { id: "permission", state: "done" }, { id: "dollars", state: some(status?.balances?.cashUsdg) },
    ...(status?.gasSponsored === true ? [] : [{ id: "ether" as const, state: some(status?.balances?.ethWei) }]),
    { id: "open", state: opening === "trade" ? "done" : opening === null || opening === "unknown" ? "unknown" : "missing" }, { id: "look", state: "missing" },
  ];
}
const WORD = { permission: "sPermission", dollars: "sDollars", ether: "sEther", open: "sOpen", look: "sLook" } as const;

export function Ending({ name, status, opening, onMoney, onHome }: { name: string; status: Pick<AccountState["status"], "balances" | "gasSponsored"> | null; opening: Opening | null; onMoney: () => void; onHome: () => void }): ReactNode {
  const say = useWords("first", FIRST), stones = stonesOf({ status, opening }), of = (id: StoneId) => stones.find((s) => s.id === id)?.state, shut = of("open") === "missing";
  // Money is asked for only where it can do something. It is theirs, so nobody is kept from sending it. A balance that nobody could read is not called empty.
  const poor = of("dollars") !== "done", dry = of("ether") === "missing", at: StoneId = shut ? "open" : poor ? "dollars" : dry ? "ether" : of("open") === "unknown" ? "open" : "look";
  return <>
    <Say size="m">{say("sHead", { name })}</Say>
    <div className="fi-stones"><Stones label={say("sList", { name })} at={at} items={stones.map((s) => ({ id: s.id, state: s.state, label: say(WORD[s.id]) }))} /></div>
    <p className="fi-text">{shut ? <><b>{say("bWait")}</b> {say("bWaitWhy", { name })}</> : poor ? say(of("dollars") === "unknown" ? "sMaybeDollars" : "sNeedDollars", { name }) : dry ? say("sNeedEther", { name }) : say("sNeedLook", { name })}</p>
    <div className="fi-two">{shut || !(poor || dry) ? <Plate onPress={onHome}>{say("sHome", { name })}</Plate> : <Plate onPress={onMoney}>{say(poor ? "sAddMoney" : "sAddEther")}</Plate>}</div>
    <p className="fi-golds">{shut && poor ? <Gold small onPress={onMoney}>{say("bAnyway")}</Gold> : !shut && (poor || dry) ? <Gold small onPress={onHome}>{say("bLater")}</Gold> : null}</p>
  </>;
}
