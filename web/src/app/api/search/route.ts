/**
 * Find an agent or a token by typing.
 *
 * A trading surface is navigated by symbol, not by browsing, and a search box
 * that does not work is worse than none — so this is a real query over the two
 * things this product has pages for.
 *
 * THE ANSWER KNOWS NOTHING ABOUT WHO ASKS, like that of every other public
 * reader here: two people typing the same letters get the same bytes. The
 * session is looked at for the pace alone, to count its owner as one person.
 *
 * WHAT IT WILL NOT RETURN: a smart account. An agent is addressed by its slug,
 * which is exactly why the slug exists, and the account is an address the
 * publication gate would refuse to print anyway.
 */
import { NextResponse } from "next/server";
import { withReadDb } from "@/lib/ledger";
import { readAgentSearchWindow } from "@/lib/agent-search";
import { getIdentityStore } from "@merrymen/identity-store";
import { sharedMarket } from "@/lib/market";
import { steadyPace } from "@/lib/pace";
import { walletNotSupported } from "@/lib/route-guard";
import { PART_MS, tooLate, whileItAnswers } from "@/lib/within";

/**
 * A DEAD DIRECTIVE IS WORSE THAN NO DIRECTIVE, so it is gone.
 *
 * This carried `revalidate = 30`, which never took effect: the handler reads
 * `req.url` for the query string, Next's request proxy throws a
 * DynamicServerError the moment it does, and the route silently demotes to
 * dynamic. So the line described a caching behaviour the route did not have,
 * on a route that reads the ledger — the same shape of claim that left the
 * home feed baked empty into the image.
 *
 * It is stated rather than deleted, because "search is dynamic" is a fact worth
 * being explicit about on a route whose results depend on the caller's query.
 */
export const dynamic = "force-dynamic";

export interface SearchHit {
  kind: "agent" | "token";
  /** `/a/<slug>` or `/t/<address>`. */
  href: string;
  title: string;
  sub: string | null;
}

/** One question for each letter typed. Four a second, a whole minute long, is more than a hand writes; from one address several people write at once. */
const pace = steadyPace({ owner: 240, address: 900 });

/** Enough to fill a dropdown; more is a list nobody reads. */
const LIMIT = 8;

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toLowerCase();
  // Two characters, because one matches most of the universe and the work is
  // wasted on a query nobody has finished typing.
  if (q.length < 2) return NextResponse.json({ hits: [] satisfies SearchHit[] });
  const slow = pace(req);
  if (slow) return slow;

  const [tokens, agents] = await Promise.all([
    tokensCalled(q).catch(() => null),
    whileItAnswers(PART_MS, agentsCalled(q), tooLate).catch(() => null),
  ]);
  const hits = [...(tokens ?? []), ...(agents ?? [])].slice(0, LIMIT);
  // NOBODY OF THAT NAME is only said when everybody was looked at. What was
  // found is still given while the other half cannot be read, with a word that
  // says which half it is, and nobody keeps that answer.
  const unread = tokens ? (agents ? null : "agents") : "tokens";
  if (unread && hits.length === 0) {
    return NextResponse.json(
      { error: "That could not be looked up just now. Try again in a moment.", code: "search-unread" },
      { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "5" } },
    );
  }
  return NextResponse.json(
    { hits, ...(unread ? { unread } : {}) },
    { headers: { "Cache-Control": unread ? "no-store" : "public, s-maxage=30, stale-while-revalidate=60" } },
  );
}

/** From the market read the whole product already shares, so a search costs nothing beyond what /tokens was going to fetch anyway. Null: that list could not be read. */
async function tokensCalled(q: string): Promise<SearchHit[] | null> {
  const market = (await sharedMarket.get()).value;
  return market && market.tokens
    .filter((t) => t.symbol.toLowerCase().includes(q) || (t.name ?? "").toLowerCase().includes(q))
    .slice(0, LIMIT)
    .map((t) => ({ kind: "token", href: `/t/${t.address}`, title: t.symbol, sub: t.name || null }));
}

/**
 * Name and handle come from the ledger; the slug — the only address a link may
 * use — comes from the identity store, so an agent without one is simply not
 * findable rather than being linked somewhere that 404s. Throws when either
 * cannot be read.
 */
async function agentsCalled(q: string): Promise<SearchHit[]> {
  const slugFor = new Map<string, string>();
  for (const id of await getIdentityStore().all()) {
    for (const a of id.accounts) slugFor.set(a.toLowerCase(), id.slug);
  }
  return withReadDb(async (db) => {
    if (!db) return [];
    const hits: SearchHit[] = [];
    // Perps wallets are left out before the window, never after it.
    const rows = await readAgentSearchWindow(db);
    for (const r of rows) {
      if (hits.length >= LIMIT) break;
      const name = String(r.name ?? "").toLowerCase();
      const handle = String(r.x_handle ?? "").toLowerCase();
      if (!name.includes(q) && !handle.includes(q)) continue;
      const slug = slugFor.get(String(r.smart_account).toLowerCase());
      if (!slug) continue;
      if (hits.some((h) => h.href === `/a/${slug}`)) continue;
      hits.push({
        kind: "agent",
        href: `/a/${slug}`,
        title: String(r.name ?? "Agent"),
        sub: r.x_handle ? `@${r.x_handle}` : r.mode,
      });
    }
    return hits;
  }, "spot");
}
