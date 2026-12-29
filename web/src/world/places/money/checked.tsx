"use client";
/** WHILE THE BOOKS ARE COUNTED: where the money is, what was read of it, and what nobody has tried yet. No date is promised, and nothing here says that taking money out will work. */
import { useOwner } from "../../frame/frame";
import { useNow } from "../../frame/now";
import { Address, Gold, Paper, Say, Why } from "../../kit";
import { recoveryDetail, recoveryFunds, recoveryMemory } from "@/terminal/recovery-view";
import { useWords } from "../../words";
import { HOME } from "../home/words";
import { when } from "./figures";
import { MONEY } from "./words";

export function Checked() {
  const { account, recovery } = useOwner(), { nowMs } = useNow(), say = useWords("money", MONEY), home = useWords("home", HOME), funds = recoveryFunds(account?.status), memory = recovery ? recoveryMemory(recovery) : null, beat = recovery?.lastVerifiedHeartbeatAt;
  if (!recovery) return null;
  const heard = typeof beat === "number" && Number.isFinite(beat) && beat > 0 ? ` ${say("lastSeen", { when: when(beat * 1000, nowMs) })}` : "";
  return <div className="mny-check">
    <Say size="m">{home("check")}</Say>
    <Why lines={2}>{home("checkWhy")} {recoveryDetail(recovery)}{memory ? ` ${memory}` : ""}{heard}</Why>
    {funds && <Paper className="mny-where" seed={5}>
      <p className="mny-paper-say">{say(funds.testnet ? "whereTest" : "where")}</p>
      <Address value={funds.account} label={say("address")} />
      <p>{funds.cash}{funds.paper ? ` ${funds.paper}` : ""}</p>
      {funds.excludes && <p className="mny-small">{funds.excludes}</p>}
      {funds.explorer && <p><Gold small href={funds.explorer}>{say("onChain")}</Gold></p>}
    </Paper>}
    <Why>{funds?.withdraw ?? say("checkOut")} <Gold small href="/withdraw">{say("look")}</Gold></Why>
  </div>;
}
