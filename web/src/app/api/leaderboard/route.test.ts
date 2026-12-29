import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";
import { withoutDollars, type LeaderboardRead, type LeaderRow } from "@/lib/read-leaderboard";
import type { AgentDirectory } from "@/lib/agent-directory";
import { boardAnswers } from "@/lib/public-board";
import { walletNotSupported } from "@/lib/route-guard";

const PRIVATE_DIRECTORY_CACHE = "public, s-maxage=60, stale-while-revalidate=120";

const OWNER = "0x00000000000000000000000000000000000000a1" as const;

/**
 * Execute the saved GET handler; only the database reads are replaced: the
 * board's, the directory's, and the look at who still publishes their dollars.
 */
function handler(readLeaderboard: () => Promise<LeaderboardRead>, readAgentDirectory: () => Promise<AgentDirectory> = async () => {
  throw new Error("Directory was not requested");
}, stillPublic = () => true) {
  const source = readFileSync(new URL("./route.ts", import.meta.url), "utf8");
  const javascript = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports: Partial<typeof import("./route")> = {};
  const publicBoard = boardAnswers({
    board: async () => {
      const body = await readLeaderboard();
      return { body, whole: true, owners: body.agents.some((a) => a.performance?.publicBook) ? [OWNER] : [], bare: () => withoutDollars(body) };
    },
    directory: readAgentDirectory,
    shows: async () => new Set(stillPublic() ? [OWNER] : []),
  });
  const require = (name: string) => {
    if (name === "@/lib/route-guard") return { walletNotSupported };
    if (name === "@/lib/public-board") return { publicBoard };
    throw new Error(`Unexpected route dependency: ${name}`);
  };
  new Function("require", "module", "exports", javascript)(require, { exports }, exports);
  assert.equal(exports.dynamic, "force-dynamic");
  assert.ok(exports.GET);
  return Object.assign(exports.GET, { forget: publicBoard.forget });
}

function row(publicBook: boolean, equityUsdg: number | null = 1000.25, pnlUsdg: number | null = 12.5): LeaderRow {
  return {
    slug: "desk", name: "Desk", handle: null, handleVerified: false, unrankedWhy: null,
    pnlBps: 125, mode: "live", filledPaper: 0, landed: 3, refused: 0, paperFills: 0, liveFills: 3, maxDdBps: 0, curve: [1, 1.0125],
    performance: { book: "live", equityUsdg: publicBook ? equityUsdg : null,
      equityAt: 100, pnlUsdg: publicBook ? pnlUsdg : null, pnlBps: 125, pnlAt: 100,
      publicBook, gasComplete: true, held: false, fills: 3, fillsAtMark: 3, lastFillAt: 90, funded: true,
      valuation: "current", gasOps: { sponsored: 3, priced: 0, unpriced: 0, unrecorded: 0 }, underReview: false },
  };
}
const board = (agents: LeaderRow[]): LeaderboardRead => ({ source: "sqlite", retired: 0, retiredAgents: [], agents });

/** Small shared-cache model honoring the response's actual Cache-Control. */
function cdn(origin: (request: Request) => Promise<Response>) {
  let stored: Response | null = null;
  return async () => {
    if (stored) return stored.clone();
    const response = await origin(new Request("https://example.test/api/leaderboard"));
    const control = response.headers.get("cache-control") ?? "";
    if (!/(?:^|,)\s*no-store\s*(?:,|$)/i.test(control) && /\bpublic\b/i.test(control) && /\bs-maxage=60\b/.test(control)) {
      stored = response.clone();
    }
    return response;
  };
}

test("a compliant shared cache cannot replay published leaderboard dollars after publication is disabled", async () => {
  let published = true;
  let reads = 0;
  const GET = handler(async () => { reads++; return board([row(published)]); }, undefined, () => published);
  const cachedGet = cdn(GET);
  const first = await cachedGet();
  assert.equal(first.headers.get("cache-control"), "no-store");
  assert.equal((await first.json()).agents[0].performance.equityUsdg, 1000.25);
  published = false;
  GET.forget(); // what the settings page does the moment the change is stored
  const second = await cachedGet();
  assert.equal(reads, 2, "the opt-in response was never stored by the shared cache");
  assert.equal(second.headers.get("cache-control"), PRIVATE_DIRECTORY_CACHE);
  const body = await second.json();
  assert.equal(body.agents[0].performance.equityUsdg, null);
  assert.equal(body.agents[0].performance.pnlUsdg, null);
  assert.equal(body.agents[0].performance.publicBook, false);
  assert.doesNotMatch(JSON.stringify(body), /1000\.25|12\.5/);
});

test("directory requests never run financial reads and never cache an unread directory", async () => {
  let fullReads = 0;
  const GET = handler(async () => { fullReads++; return board([]); }, async () => ({
    source: "sqlite", directory: true, fetchedAt: 123000, retired: 0, agents: [],
  }));
  const req = new Request("https://example.test/api/leaderboard?view=directory");
  const response = await GET(req);
  assert.equal(fullReads, 0);
  assert.equal(response.headers.get("cache-control"), "public, max-age=5, s-maxage=15");
  assert.equal((await response.json()).directory, true);
  const unread = handler(async () => { fullReads++; return board([]); }, async () => ({
    source: "none", directory: true, fetchedAt: 123000, retired: null, agents: [],
  }));
  assert.equal((await unread(req)).headers.get("cache-control"), "no-store");
  assert.equal(fullReads, 0);
});

test("any public-book row disables storage even when its current dollars are zero or unavailable", async () => {
  for (const amount of [0, null]) {
    const GET = handler(async () => board([row(false), row(true, amount, amount)]));
    const response = await GET(new Request("https://app.merrymen.dev/api/leaderboard"));
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.equal(body.agents[1].performance.equityUsdg, amount);
    assert.equal(body.agents[1].performance.pnlUsdg, amount);
  }
});

test("fully private, legacy and empty percentage-only directories retain shared caching", async () => {
  const legacy = row(false);
  delete legacy.performance;
  for (const agents of [[row(false)], [legacy], []]) {
    let reads = 0;
    const cachedGet = cdn(handler(async () => { reads++; return board(agents); }));
    const first = await cachedGet();
    assert.equal(first.headers.get("cache-control"), PRIVATE_DIRECTORY_CACHE);
    assert.deepEqual(await first.json(), board(agents));
    const second = await cachedGet();
    assert.deepEqual(await second.json(), board(agents));
    assert.equal(reads, 1, "the percentage-only response is still shared-cacheable");
  }
});
