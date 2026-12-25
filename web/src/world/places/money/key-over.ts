/**
 * A RECOVERY KEY ON ITS WAY from the page that keeps it to the page that opens the chest with it, so that nobody has to
 * carry it through the clipboard. It lives in the memory of this tab, for a moment, and is taken exactly once: it is never
 * in an address, never stored, never sent. Taking it opens nothing: looking and the bow are still the owner's.
 */
const WAITS_MS = 10_000;
export type Handed = { key: string; chainId: number };
let over: (Handed & { at: number }) | null = null;
export const giveKey = (key: string, chainId: number) => { over = { key, chainId, at: Date.now() }; };
export function takeKey(): Handed | null { const o = over; over = null; return o && Date.now() - o.at < WAITS_MS ? { key: o.key, chainId: o.chainId } : null; }
