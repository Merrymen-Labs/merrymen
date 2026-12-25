/**
 * THE COIN LIST, AS IT IS ASKED FOR. The server makes one list for everybody and
 * keeps it. In the first minute after a start there is none yet, and it answers
 * 503 with the code `coins-unread` (app/api/discoveries/route.ts): not "I could
 * not", but "soon". Every other answer is read as `fetchRead` reads it.
 */
import { fetchRead, LIVE_READ_URLS, type LiveReadKey } from "./live";
import type { SoonRead } from "./live-clocks";

export async function readList(key: LiveReadKey): Promise<SoonRead> {
  if (key !== "discoveries") return fetchRead(key);
  let answered = false;
  try {
    const r = await fetch(LIVE_READ_URLS.discoveries, { signal: AbortSignal.timeout(20_000) });
    answered = true;
    if (r.ok) return { text: await r.text(), answered };
    const said = (await r.json().catch(() => null)) as { code?: unknown } | null;
    return said?.code === "coins-unread" ? { text: null, answered, soon: true } : { text: null, answered };
  } catch {
    return { text: null, answered };
  }
}
