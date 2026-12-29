/**
 * AN OWNER'S TRADES, page by page back to the first, or all of them as a file.
 *
 * Whose they are comes from the session and never from the request. What is in
 * a trade, and what is left out of it, is decided in lib/past-trades.ts.
 *
 * "No trades" is an answer. "We could not read them" is a 503, for the file as
 * well: an empty file would tell a tax office that there was nothing.
 */
import { NextResponse } from "next/server";
import { isHostedMode } from "@merrymen/core";
import { tenantOf } from "@/lib/auth";
import { LOCAL, readOwnAgent, type Asker } from "@/lib/own-agent";
import { readPastTrades, tradesFile } from "@/lib/past-trades";
import { NO_STORE_HEADERS, perRouteLimiter, walletNotSupported } from "@/lib/route-guard";
import { PART_MS, tooLate, whileItAnswers } from "@/lib/within";

export const dynamic = "force-dynamic";

const PAGE = 20;
const MOST_IN_A_PAGE = 50;
const MOST_IN_A_FILE = 20_000;
/** A file is one long question that nobody watches a page for: the database may be silent over it for this long, and take this long in all. */
const FILE_QUIET_MS = 8_000;
const FILE_MS = 30_000;
const pages = perRouteLimiter(30);
const files = perRouteLimiter(6);

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const asker: Asker | null = isHostedMode() ? tenantOf(req) : LOCAL;
  if (!asker) return refuse(401, "signed-out", "Sign in to see your own agent's trades.");
  const ask = asked(new URL(req.url).searchParams);
  if (!ask) return refuse(400, "trades-not-right", `Ask for 1 to ${MOST_IN_A_PAGE} trades, with \`older\` as the last answer gave it.`);
  const turn = (ask.file ? files : pages)(asker);
  if (!turn.ok) return refuse(429, "trades-too-often", "That was asked a lot. Try again in a moment.", turn.retryAfterSec);

  try {
    const read = readOwnAgent(asker).then((agent) => readPastTrades(agent, {
      practice: ask.practice, older: ask.older, limit: ask.file ? MOST_IN_A_FILE : ask.limit, reasons: !ask.file,
    }));
    const { trades, older } = await (ask.file ? whileItAnswers(FILE_QUIET_MS, read, tooLate, FILE_MS) : whileItAnswers(PART_MS, read, tooLate));
    const now = Math.floor(Date.now() / 1000);
    if (!ask.file) {
      return NextResponse.json({ asOf: now, practice: ask.practice, trades, older: older && `${older.at}.${older.id}` }, { headers: NO_STORE_HEADERS });
    }
    return new Response(tradesFile(trades, older !== null), {
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="merrymen-${ask.practice ? "practice-" : ""}trades-${new Date(now * 1000).toISOString().slice(0, 10)}.csv"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    console.warn("[trades] the records could not be read");
    return refuse(503, "trades-unread", "Your agent's records could not be read. Try again.", 5);
  }
}

/** Null for anything we do not understand: a misspelt `practice` must not come back as real trades. */
function asked(q: URLSearchParams) {
  const limit = q.get("limit") ?? String(PAGE);
  const from = q.get("older");
  const older = from === null ? null : /^(\d{1,12})\.(\d{1,15})$/.exec(from);
  if (!/^\d{1,2}$/.test(limit) || Number(limit) < 1 || Number(limit) > MOST_IN_A_PAGE) return null;
  if ((from !== null && !older) || ![null, "1"].includes(q.get("practice")) || ![null, "file"].includes(q.get("as"))) return null;
  return {
    limit: Number(limit),
    older: older && { at: Number(older[1]), id: Number(older[2]) },
    practice: q.has("practice"),
    file: q.has("as"),
  };
}

function refuse(status: number, code: string, error: string, retryAfterSec?: number) {
  return NextResponse.json({ error, code }, { status, headers: { ...NO_STORE_HEADERS, ...(retryAfterSec ? { "Retry-After": String(retryAfterSec) } : {}) } });
}
