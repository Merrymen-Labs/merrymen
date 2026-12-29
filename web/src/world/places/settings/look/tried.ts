/**
 * THE ONE THAT STILL STANDS AT THE MIRROR. What somebody tried on and did not wear yet is on him again when they come back,
 * for the same agent only, until the tab is closed. It is kept in memory: nobody else ever sees it.
 */
import { useSyncExternalStore } from "react";
import type { Look } from "../../../look";
import type { Slip } from "./parts";

export type Tried = { who: string; look: Look; past: readonly Look[]; pins: readonly Slip[] };
let tried: Tried | null = null; const ears = new Set<() => void>(), hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
export function keepTried(t: Tried | null): void { if (t === tried) return; tried = t; for (const f of [...ears]) f(); }
export const triedBy = (who: string | null): Tried | null => (who && tried?.who === who ? tried : null);
/** The same, for whoever draws it. */
export const useTried = (who: string | null): Tried | null => { const t = useSyncExternalStore(hear, () => tried, () => null); return who && t?.who === who ? t : null; };
