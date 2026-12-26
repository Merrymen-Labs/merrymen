/**
 * WHAT AN AGENT HAS JUST ANSWERED ITS OWNER.
 *
 * The conversation itself is kept in the owner's own browser and nowhere on
 * this server. But the server must know that a sentence it is asked to give a
 * voice was really said by this agent to this owner, so the chat notes its own
 * answers here: a few for each owner, for half an hour, in memory only, and
 * only while voices are switched on. Whatever is forgotten, or was said by
 * another copy of this server, is simply not spoken.
 *
 * It hangs on the process and not on this file, because the chat and the voice
 * are two routes, and each may carry its own copy of the file.
 */
type Note = { text: string; atMs: number };

const KEPT_MS = 30 * 60_000;
const ANSWERS = 4;
const LETTERS = 8_000;
const OWNERS = 4_000;

const place = globalThis as typeof globalThis & { [key: symbol]: unknown };
const KEY = Symbol.for("merrymen.speak.said");
const notes = (place[KEY] ??= new Map<string, Note[]>()) as Map<string, Note[]>;

/** An answer that grows word by word is one answer. */
export function noteSaid(who: string, text: string, nowMs: number = Date.now()): void {
  if (!text) return;
  const cut = text.slice(0, LETTERS);
  const had = (notes.get(who) ?? []).filter((n) => nowMs - n.atMs < KEPT_MS);
  const last = had.at(-1);
  if (last && cut.startsWith(last.text)) had.pop();
  notes.delete(who);
  notes.set(who, [...had, { text: cut, atMs: nowMs }].slice(-ANSWERS));
  for (const old of notes.keys()) {
    if (notes.size <= OWNERS) break;
    notes.delete(old);
  }
}

export const saidTo = (who: string, nowMs: number = Date.now()): string[] =>
  (notes.get(who) ?? []).filter((n) => nowMs - n.atMs < KEPT_MS).map((n) => n.text);

export const forgetSaidForTest = () => notes.clear();
