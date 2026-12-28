/**
 * EVERY LINE OF A RECORD, FOR ANYBODY, as it was written: without them the fingerprint on the page could be believed but
 * not checked. One line of text for each line of the record, 500 at a time (`after` is the number of the last one that is
 * already there). The SHA-256 of a line is the `prev` of the next, and that of the last one is what the page shows.
 */
import { withReadDb } from "@/lib/ledger";
import { steadyPace } from "@/lib/pace";
import { walletNotSupported } from "@/lib/route-guard";
import { KEYS } from "../../../../../../../worker/src/proving/record/rules";
import { readLines, recordTablesThere } from "../../../../../../../worker/src/proving/record/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const pace = steadyPace({ owner: 60, address: 120 });
const no = (error: string, code: string, status: number) => Response.json({ error, code }, { status, headers: { "Cache-Control": "no-store" } });
const whole = (x: string | null, least: number): number | null => (x !== null && /^\d{1,9}$/.test(x) && Number(x) >= least ? Number(x) : null);

export async function GET(req: Request): Promise<Response> {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const slow = pace(req);
  if (slow) return slow;
  const q = new URL(req.url).searchParams, record = KEYS.find((k) => k === q.get("record")), number = whole(q.get("number"), 1), after = whole(q.get("after") ?? "0", 0);
  if (!record || number === null || after === null) return no("Ask for record=patient, results or day, its number, and after.", "record-lines", 400);
  try {
    const rows = await withReadDb(async (db) => (db && (await recordTablesThere(db)) ? readLines(db, record, number, after) : []), "spot");
    return new Response(rows.map((r) => `${r.line}\n`).join(""), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=60, s-maxage=60" } });
  } catch { return no("The lines could not be read just now.", "record-unread", 503); }
}
