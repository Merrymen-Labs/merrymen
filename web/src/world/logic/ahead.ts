/**
 * ASKED BEFORE THE PAGE STANDS. An answer that is sure to be needed is asked for in the first moment, while the page is
 * still being put together, and whoever needs it takes what has come. Only once: every later read asks anew.
 */
const asked = new Map<string, { at: number; p: Promise<Response> }>();
/** So long an answer that nobody has taken yet is still today's. */
const FRESH = 20_000;
export function ahead(address: string): Promise<Response> { let a = asked.get(address); if (!a || Date.now() - a.at > FRESH) { a = { at: Date.now(), p: fetch(address) }; a.p.catch(() => { /* asked for again when it is needed */ }); asked.set(address, a); } return a.p; }
/** The same as `fetch`, without the wait where it was asked for ahead. */
export function answer(address: string): Promise<Response> { const a = asked.get(address); asked.delete(address); return a && Date.now() - a.at <= FRESH ? a.p.catch(() => fetch(address)) : fetch(address); }

/** The last real trades of everybody: whoever is at its top stands on a stranger's first page. */
export const REAL = "/api/theses?real=1&limit=20";
