/**
 * WHOSE SETTINGS A SAVE IS FOR, AND WHAT THE SERVER TOOK OF IT.
 *
 * A save names the owner its screen was drawn for, as an order does
 * (confirmWith.ts). Another tab can sign somebody else in without this one
 * knowing. The route then refuses and writes nothing (lib/order-owner.ts), and
 * its sentence is what the owner reads. On somebody's own machine nobody signs
 * in, so nobody is named.
 *
 * AND "ok" IS NOT "ALL OF IT". What a server does not know it lists under
 * `ignored`, beside the ok. That was not saved, however well the rest went.
 */
import { useCallback, useRef, useState } from "react";
import { catalogEntry } from "@merrymen/core";

/** The settings to save, with the owner they are for. */
export const ownedBy = <T extends object>(owner: string | null, values: T): T & { owner?: string } =>
  owner ? { ...values, owner } : values;

/** What rides along in a save and is no setting. */
const ALONG: ReadonlySet<string> = new Set(["owner", "moveBot", "expectedVersion"]);
const settingsIn = (sent: object) => Object.entries(sent).flatMap(([key, value]) => (value === undefined || ALONG.has(key) ? [] : [key]));

/** Which of these settings the server left out, by the `ignored` of its answer. */
export const leftOutKeys = (listed: unknown, sent: object): string[] =>
  Array.isArray(listed) ? settingsIn(sent).filter((key) => (listed as unknown[]).includes(key)) : [];

/**
 * What to tell the owner when the server left some of these settings out. Null
 * when it took them all. `words` names what the catalog has no name for.
 */
export function leftOutOf(listed: unknown, sent: object, words: Readonly<Record<string, string>> = {}): string | null {
  const missed = leftOutKeys(listed, sent);
  if (!missed.length) return null;
  const names = [...new Set(missed.map((key) => `"${words[key] ?? catalogEntry(key)?.label ?? key}"`))];
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  return missed.length === settingsIn(sent).length ? `Not saved: the server left out ${list}.` : `Only part of that was saved: the server left out ${list}.`;
}
/** The same, from an answer nobody has read yet. */
export async function leftOut(put: Response, sent: object): Promise<string | null> {
  return leftOutOf(((await put.json().catch(() => null)) as { ignored?: unknown } | null)?.ignored, sent);
}

/**
 * ONE LOGIN AT A TIME. A page can stay up while one login ends and another
 * begins, and a save can be on its way just then. `afresh` clears what the one
 * before was shown, before the next one sees any of it. The answer says whether
 * the owner a save was for is still the one here: what became of it is theirs
 * to read and nobody else's.
 */
export function useOneOwner(owner: string | null, afresh: () => void): (asked: string | null) => boolean {
  const [of, setOf] = useState(owner);
  const here = useRef(owner);
  here.current = owner;
  if (of !== owner) { setOf(owner); afresh(); }
  return useCallback((asked: string | null) => here.current === asked, []);
}
