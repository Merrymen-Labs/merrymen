/**
 * WHOSE ANSWER IT IS. Every answer of this route names the login it is about,
 * as /api/feed does, so that a screen drawn for one login can tell another's
 * coins from its own. The sessions, permissions and settings are real; the
 * scout's list is handed in and the chain is a stand-in.
 */
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import { fakeChain } from "@/lib/chain-testing";
import { ACCOUNT_B, grantOf, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { getGrantStore } from "../../../../../worker/src/grant-store";
import type { ProposalsResponse } from "./route";

const COIN = `0x${"11".repeat(20)}` as const;
const chain = fakeChain();
let install: TestInstall;
let route: typeof import("./route");
let scout: () => Promise<{ rows: unknown[] }>;

before(async () => {
  install = await openTestInstall();
  const file = fileURLToPath(new URL("./route.ts", import.meta.url));
  const loader = Module as unknown as { _load: (id: string, parent: { filename?: string }, isMain: boolean) => unknown };
  const load = loader._load;
  const intercepted = mock.method(loader, "_load", function (this: typeof loader, id: string, parent: { filename?: string }, isMain: boolean) {
    return parent?.filename === file && id === "@/lib/read-discoveries" ? { sharedRead: () => scout() } : load.call(this, id, parent, isMain);
  });
  try { route = createRequire(import.meta.url)(file) as typeof route; } finally { intercepted.mock.restore(); }
});
after(() => install.close());
beforeEach(() => {
  install.hosted(true);
  chain.coins.set(COIN, { symbol: "PEPE", decimals: 18 });
  scout = async () => ({ rows: [{ token: COIN, name: "PEPE / WETH 1%", verdict: { conviction: 4, reason: "a reason" }, onCurve: false, priceUsd: 1, fdvUsd: 1, volume24hUsd: 1, buyers24h: 1 }] });
});
const ask = async (as: Parameters<TestInstall["request"]>[1]) => (await (await route.GET(install.request("/api/proposals", as))).json()) as ProposalsResponse;

describe("every answer names the login it is about", () => {
  it("each of two logins is named in their own, with coins and without", async () => {
    await getGrantStore("spot").put(OWNER_B, grantOf(ACCOUNT_B, { grantTokens: [COIN] }));
    const mine = await ask(OWNER_A), theirs = await ask(OWNER_B);
    assert.deepEqual([mine.tenant, mine.why, mine.proposals.map((p) => p.symbol)], [OWNER_A, "ok", ["PEPE"]]);
    assert.deepEqual([theirs.tenant, theirs.why, theirs.proposals], [OWNER_B, "all-covered", []]);
  });

  it("also when there is no agent, nothing to propose, or a list that could not be read", async () => {
    assert.deepEqual(await ask(OWNER_NONE), { tenant: OWNER_NONE, proposals: [], why: "no-grant", covered: 0 });
    scout = async () => ({ rows: [] });
    assert.deepEqual(await ask(OWNER_A), { tenant: OWNER_A, proposals: [], why: "nothing-vetted", covered: 0 });
    scout = async () => { throw new Error("busy"); };
    assert.deepEqual(await ask(OWNER_A), { tenant: OWNER_A, proposals: [], why: "unreadable", covered: 0 });
  });

  it("nobody signed in is null, and on somebody's own machine nobody is named at all", async () => {
    assert.deepEqual(await ask(null), { tenant: null, proposals: [], why: "signed-out", covered: 0 });
    install.hosted(false);
    assert.deepEqual(await ask(null), { proposals: [], why: "signed-out", covered: 0 });
  });
});
