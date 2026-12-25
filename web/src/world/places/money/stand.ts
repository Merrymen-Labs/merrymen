/**
 * HOW THE PERMISSION STANDS, as this place says it: nothing at all while it works, and otherwise one sentence, what still
 * holds, and the one thing to do about it. The deciding is done once for the whole app (logic/sentence.ts); these are
 * the same words Home says, so that nobody reads two reasons for one thing.
 */
import type { Kind } from "../../logic/sentence";
import type { HOME } from "../home/words";

type Word = keyof typeof HOME;
export type Stand = {
  say: Word; why: Word;
  /** What the owner can do. Null: nothing, and the sentence says whose job it is. */
  act: "renew" | "chain" | "fewer" | null;
  /** The limits written down are not the limits in force, so they are not shown as if they were. */
  void: boolean;
};
const STANDS: Partial<Record<Kind, Stand>> = {
  ended: { say: "ended", why: "endedWhy", act: "renew", void: true },
  old: { say: "old", why: "oldWhy", act: "renew", void: true },
  chain: { say: "chain", why: "chainWhy", act: "chain", void: true },
  wide: { say: "wide", why: "wideWhy", act: "fewer", void: true },
  picked: { say: "picked", why: "pickedWhy", act: null, void: false },
  "picked-late": { say: "late", why: "lateWhy", act: null, void: false },
  held: { say: "held", why: "heldWhy", act: null, void: false },
  "no-executor": { say: "noExecutor", why: "noExecutorWhy", act: null, void: false },
};
export const standOf = (kind: Kind): Stand | null => STANDS[kind] ?? null;
