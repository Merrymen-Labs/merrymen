/**
 * WHOSE DOLLARS MAY STILL BE SHOWN, asked again before they are.
 *
 * An owner may publish the dollars of their book, and may stop. A public answer
 * is worked out once and handed to everybody for a while, so what was public
 * when it was worked out may be private when it is handed out. Two things stand
 * between the two:
 *
 *   dollarsChanged()  the settings page says so the moment the change is
 *                     stored: every kept answer that can hold dollars is
 *                     dropped, and so is a reading already under way.
 *   asShownNow()      before an answer with dollars in it goes out, its owners
 *                     are looked up again, at most every two seconds for
 *                     everybody together. That is for a change this process
 *                     did not make: a second server beside this one.
 *
 * WHAT CANNOT BE LOOKED UP IS NOT SHOWN: the answer then goes out without
 * anybody's dollars. The percentages in it are public either way.
 */
import { getSettingsStore } from "@merrymen/settings-store";
import { sharedAnswer, type SharedAnswer } from "./shared-answer";

type Owner = `0x${string}`;

export interface Shown<T> {
  /** The answer, with the dollars of `owners` in it. */
  body: T;
  /** Whose dollars those are. Never part of an answer: these are logins. */
  owners: readonly Owner[];
  /** The same answer without anybody's dollars. */
  bare(): T;
}

/** Which of these publish their dollars. One whose settings do not open does not. Throws when none could be looked up. */
export async function whoShows(owners: readonly Owner[]): Promise<Set<string>> {
  const shows = new Set<string>();
  if (owners.length === 0) return shows;
  for (const [owner, settings] of await getSettingsStore("spot").getMany(owners)) {
    if (settings?.publicBook === true) shows.add(owner.toLowerCase());
  }
  return shows;
}

const AGAIN_MS = 2_000;
const looks = new WeakMap<readonly Owner[], SharedAnswer<boolean>>();
const bared = new WeakMap<object, unknown>();

/** The kept answer as it may be said right now. `forget` drops it where it is kept. */
export async function asShownNow<T>(kept: Shown<T>, forget: () => void, ask = whoShows): Promise<T> {
  if (kept.owners.length === 0) return kept.body;
  let look = looks.get(kept.owners);
  if (!look) {
    look = sharedAnswer<boolean>({
      read: async () => { const shows = await ask(kept.owners); return kept.owners.every((o) => shows.has(o.toLowerCase())); },
      ok: () => true, freshMs: AGAIN_MS, staleMs: AGAIN_MS, keepMs: AGAIN_MS, waitMs: 800, hangMs: 5_000,
    });
    looks.set(kept.owners, look);
  }
  const { value: all } = await look.get();
  if (all === true) return kept.body;
  // Somebody stopped: the next question works it out anew. Unread is no reason
  // to throw a good answer away, only to leave the dollars out of it.
  if (all === false) forget();
  if (!bared.has(kept)) bared.set(kept, kept.bare());
  return bared.get(kept) as T;
}

/** On `globalThis`, because the server is built in more than one piece and each has its own copy of this file. */
const REGISTER = Symbol.for("merrymen.shown-dollars");
const register = (): Set<() => void> => ((globalThis as Record<symbol, unknown>)[REGISTER] ??= new Set()) as Set<() => void>;

/** `forget` is called whenever somebody starts or stops publishing their dollars. */
export function onDollarsChange(forget: () => void): void {
  register().add(forget);
}
export function dollarsChanged(): void {
  for (const forget of register()) forget();
}
