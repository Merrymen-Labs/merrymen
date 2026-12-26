/** WHAT IS STILL MISSING BEFORE A FIRST TRADE, as stepping stones. Only for somebody who has never traded: later the sentence alone says what is wrong. */
import type { Autonomy } from "@merrymen/core";
import type { AccountState } from "@/terminal/account-state";
import type { Kind } from "../../logic/sentence";
import type { HOME } from "./words";

export type StepId = "permission" | "dollars" | "ether" | "open" | "look";
export interface Step { id: StepId; word: keyof typeof HOME; state: "done" | "missing" | "unknown"; href?: string }

const SHUT: ReadonlySet<string> = new Set(["rollout-hold", "real-trading-not-open", "no-executor"]), some = (raw: string | null | undefined): Step["state"] => raw === null || raw === undefined ? "unknown" : Number(raw) > 0 ? "done" : "missing";
/** Which sentences are about somebody who only starts. The stones stand under these and under no other. */
const EARLY: ReadonlySet<Kind> = new Set(["never", "picked", "picked-late", "no-money", "no-fee", "held", "not-open", "no-executor", "switched-off"]);

export function stepsOf(f: { kind: Kind; status: AccountState["status"] | null; autonomy: Pick<Autonomy, "state" | "rule">; tradedBefore: boolean }): Step[] | null {
  const { status } = f; if (!status?.exists || f.tradedBefore || !EARLY.has(f.kind)) return null;
  const { rule, state } = f.autonomy, granted = status.grant?.grantedAt ?? null, beat = status.workerAliveAt ?? null, b = status.balances ?? null;
  return [
    { id: "permission", word: "stonePermission", state: "done", href: "/grant" },
    { id: "dollars", word: "stoneDollars", state: some(b?.cashUsdg), href: "/deposit" },
    // Where Merrymen pays the fee there is nothing to bring.
    ...(status.gasSponsored === true ? [] : [{ id: "ether" as const, word: "stoneEther" as const, state: some(b?.ethWei), href: "/deposit#ether" }]),
    { id: "open", word: "stoneOpen", state: rule && SHUT.has(rule) ? "missing" : state === "live" ? "done" : "unknown" },
    { id: "look", word: "stoneLook", state: beat === null || granted === null ? "unknown" : beat >= granted && rule !== "not-armed" ? "done" : "missing" },
  ];
}
/** The first one that is not there: where he stands. Null when all are. */
export const stoodOn = (steps: Step[]): StepId | null => (steps.find((s) => s.state === "missing") ?? steps.find((s) => s.state === "unknown"))?.id ?? null;
