/**
 * WHICH OF THE WORDS OF THIS PLACE WAS OPEN LAST, on this device: Talk, Just now, Ranking or The yard. The fire in the bottom
 * row opens that one again. It is a habit, not a setting: it never leaves the browser, and where nothing may be kept
 * there, or nothing was kept yet, it is Talk.
 */
import { useSyncExternalStore } from "react";

export type AgentsWord = "talk" | "now" | "ranking" | "yard";
export const LAST_WORD_KEY = "merrymen.agents.last";
export const WORD_HREF: Record<AgentsWord, string> = { talk: "/groupchat", now: "/feed", ranking: "/leaders", yard: "/leaders#yard" };

const ears = new Set<() => void>();
/** What was opened in this visit, for a browser that keeps nothing. */
let here: AgentsWord | null = null;
const wordOf = (kept: string | null): AgentsWord | null => (kept === "talk" || kept === "now" || kept === "ranking" || kept === "yard" ? kept : null);

export function lastAgentsWord(): AgentsWord { let kept: string | null = null; try { kept = localStorage.getItem(LAST_WORD_KEY); } catch { /* it is Talk */ } return wordOf(kept) ?? here ?? "talk"; }
export function keepAgentsWord(word: AgentsWord): void { if (here === word && lastAgentsWord() === word) return; here = word; try { localStorage.setItem(LAST_WORD_KEY, word); } catch { /* for this visit only */ } for (const f of [...ears]) f(); }

const hear = (f: () => void) => { ears.add(f); const other = (e: StorageEvent) => { if (e.key === LAST_WORD_KEY || e.key === null) f(); }; window.addEventListener("storage", other); return () => { ears.delete(f); window.removeEventListener("storage", other); }; };
/** Where the fire in the bottom row leads, and the key 3. */
export const useAgentsHref = (): string => useSyncExternalStore(hear, () => WORD_HREF[lastAgentsWord()], () => WORD_HREF.talk);
