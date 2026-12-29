/**
 * WHERE A COMMAND OF THE CHAT LEADS, AND WHAT IT SAYS, AS THE PAGES ARE NOW.
 *
 * The registry (lib/chat-commands.ts) is one file with the phone's app, which still has a wallet page with the address and
 * the key on it, and a switch called Live trading. There it stays as it is. Here two of its addresses and four of its
 * sentences are put into the words of these pages. Everything else is said and opened as the registry has it.
 *
 * command-words.test.ts fails when the registry has let go of one of these words, so that no line here outlives its reason.
 */
import type { ChatCommand, CommandArg } from "@/lib/chat-commands";

/** The address stands beside what may be sent to it, and on which network; the key stands on its own page. */
export const LEADS: Readonly<Record<string, string>> = { "show-address": "/deposit#usdg", "reveal-key": "/you#keys" };

/** The registry's words, and what they are called now. */
export const SAYS: Readonly<Record<string, readonly [was: string, is: string]>> = {
  "go-paper": ["until you turn Live trading back on", "until you turn real money back on"],
  "go-live": ["Live trading from now on", "Real money from now on"],
  "open-withdraw": ["Take you to the withdraw screen.", "Take you to “Take money out”."],
  "reveal-key": ["on the wallet page", "on the page Keys"],
};

export const leadsTo = (cmd: ChatCommand, args: Record<string, CommandArg>): string => (cmd.toFor ? cmd.toFor(args) : (LEADS[cmd.id] ?? cmd.to!));

export function saysOf(cmd: ChatCommand, args: Record<string, CommandArg>): string {
  const said = cmd.say(args), put = SAYS[cmd.id];
  return put ? said.replace(put[0], put[1]) : said;
}
