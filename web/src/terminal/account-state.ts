/**
 * WHO THIS BROWSER IS SIGNED IN AS, AND WHAT THEIR AGENT'S RECORD SAID, as
 * /api/auth/session and /api/grants answered. In a file of its own so what a
 * screen knows never has to import a screen to name it; HostedControls passes
 * the name on, so no import moves.
 */
import type { EnergyStatus } from "@merrymen/core";
import type { GrantBalances } from "@/lib/grant-balances";
import type { LastAccount } from "@/lib/last-account";
import type { GrantPermissionView } from "@/lib/session";
import type { FleetRecoveryView } from "../../../worker/src/fleet-recovery";

export interface AccountState {
  session: {hosted: boolean; address: string | null};
  /**
   * `mode` is the published rail, and it is the THREE the worker publishes —
   * not `string`. It was widened here and the widening reached `autonomyOf`,
   * which switches on it: a fourth value would have fallen out of every arm as
   * "idle" and rendered a blocked agent as merely quiet.
   *
   * `balances` is the CHAIN's answer (a multicall in /api/grants), and it is
   * the only figure that may decide whether real money exists. The book's cash
   * is the simulated balance in paper mode, which is the whole confusion. Each
   * field is null when that read failed — never "0", which is an empty account.
   */
  /**
   * `workerAliveAt` and `grant.grantedAt` travel together for ONE comparison:
   * whether the blocker on this row was resolved against a key the owner has
   * since replaced. Both were already on the wire from /api/grants and were
   * simply not declared here, so the shell could not see them.
   *
   * They come from the same response but not the same source — `grantedAt` from
   * the grant store the POST writes synchronously, `workerAliveAt` from the
   * mirrored `agents` row that also carries `liveBlocker`. That pairing is what
   * makes the comparison sound: the blocker and the beat are the same row.
   *
   * `energy` is the worker's own report of what the agent may start on its own
   * today (AgentStatus.energy). Null or absent is "not said yet", never an
   * empty allowance and never a zero balance.
   */
  status: {exists: boolean; /** Authenticated tenant bound to hosted /api/grants responses. */ tenant?: string | null; /** Hosted, with `exists` false: the record is held, stopped for a renewal (grants/route.ts AgentStatus). */ stored?: true; /** With `exists` false: the account of the agent that was stopped (last-account.ts). Absent when nobody could name one, which is not "there is none". */ last?: LastAccount; recovery?: FleetRecoveryView | null; mode?: "paper" | "live" | "idle" | null; liveBlocker?: string | null; workerAliveAt?: number | null; workerStale?: boolean | null; heartbeatUnread?: true; gasSponsored?: boolean | null; /** The house pays the network fee of sending money to a wallet its owner has proven to be theirs. */ withdrawalPaid?: true; balances?: GrantBalances; energy?: EnergyStatus | null; grant?: GrantPermissionView & {smartAccount: string; chainId:number; caps:{perTradeUsdg:number; dailyUsdg:number}}};
}
