/** WHAT WENT WRONG, in the words of this place. The logic gives it a name (logic/create-fault.ts, logic/coin-fault.ts); what somebody else said is read as it came. */
import { catalogEntry } from "@merrymen/core";
import { decimalSeparator } from "@/lib/format";
import type { CoinFault } from "../../logic/coin-fault";
import { SETUP_STATUS, type CreateFault } from "../../logic/create-fault";
import { plainly, UNREACHED } from "../../logic/plainly";
import type { Say } from "../../words";
import { dollars } from "./kept";
import type { FIRST } from "./words";

type Speak = Say<typeof FIRST>;
/** Under its first line a wallet's library writes the request, its details and its own version: those are for us. Whoever said no is told how to go on, and never that nothing was signed, because the first of two signatures may be given already. */
const SAID_NO = /\buser (?:rejected|denied|exited|cancell?ed)\b/i;
export const readable = (error: string, saidNo: string): string => (SAID_NO.test(error) ? saidNo : plainly(error).trim().split(/\r?\n/, 1)[0]!.trim());

/** Why there is no agent yet. */
export function faultWords(say: Speak, f: CreateFault): string {
  switch (f.why) {
    case "said": { const words = readable(f.words, say("hSaidNo")); return words === UNREACHED ? say("f_away") : words; }
    // The field is called what it is called on the page, and the example is written the way its keyboard writes it.
    case "twoWays": return say("f_twoWays", { field: field(say, f.field), a: f.a, b: f.b });
    case "range": return say("f_range", { field: field(say, f.field), min: dollars(f.min), max: dollars(f.max) });
    case "amount": return say("f_amount", { field: field(say, f.field), sep: decimalSeparator() });
    case "leftOut": return say("f_leftOut", { list: together(say, f.keys.map((k) => `"${catalogEntry(k)?.label ?? k}"`)) });
    default: return say(`f_${f.why}`);
  }
}
const field = (say: Speak, f: "trade" | "day") => say(f === "trade" ? "nArrow" : "yDayAsk");
/** "a, b and c". */
export const together = (say: Speak, all: readonly string[]) => (all.length > 1 ? say("f_and", { some: all.slice(0, -1).join(", "), last: all.at(-1)! }) : all[0] ?? "");

/** Why a coin is not on the list. */
export const coinWords = (say: Speak, f: { why: CoinFault; coin: string }): string => say(`f_coin_${f.why}`, { coin: f.coin });

/** What is happening just now, where a page shows it: the hook's own two, or the library's words. */
export const statusWords = (say: Speak, status: string): string => (status === SETUP_STATUS.approving ? say("f_approving") : status === SETUP_STATUS.checking ? say("f_checking") : status);
