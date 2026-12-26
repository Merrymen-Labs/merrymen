/**
 * AFTER A STOP, WHERE THE MONEY IS: the last account and the coins to look
 * for, asked of the real GET with a real session, the file-backed stores and
 * the real tables.
 */
import assert from "node:assert/strict";
import { renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import { CASH, MORPHO, STOCK_TOKENS } from "@merrymen/core";
import { whoSigns, type KnownAccount } from "@/world/logic/who-signs";
import { ACCOUNT_A, ACCOUNT_B, grantOf, insert, insertAgent, insertHolding, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { wrapSqlite } from "../../../../../worker/src/db";
import { getGrantStore } from "../../../../../worker/src/grant-store";
import { getIdentityStore } from "../../../../../worker/src/identity-store";
import { recordPerpsWallet } from "../../../../../worker/src/perps-wallets";
import { getSettingsStore } from "../../../../../worker/src/settings-store";

type Address = `0x${string}`;
/** A recovery key made in the browser: nobody signs in with it. */
const KEY = `0x${"4".repeat(40)}`;
const coin = (n: number) => `0x${n.toString(16).padStart(40, "9")}`;
let it: TestInstall;
let GET: (req: Request) => Promise<Response>;
let hashes = 0;
let people = 0;

before(async () => {
  mock.method(globalThis, "fetch", async () => {
    throw new Error("no network in this test");
  });
  it = await openTestInstall();
  // Only now: this route settles where its files are when it is loaded.
  ({ GET } = await import("./route"));
});
after(() => {
  it.close();
  mock.restoreAll();
});
beforeEach(async () => {
  it.hosted(true);
  it.ledger.exec("DROP TABLE IF EXISTS perps_wallets");
  for (const table of ["agents", "positions", "trades"]) it.ledger.exec(`DELETE FROM ${table}`);
  await getGrantStore("spot").remove(OWNER_A);
  await getSettingsStore("spot").put(OWNER_A, {});
});

function ran(account: string, owner: string, over: Record<string, string | number> = {}): void {
  insertAgent(it.ledger, account, { owner_address: owner, ...over });
}
function bought(token: string, at: number, status = "landed", account: string = ACCOUNT_A): void {
  insert(it.ledger, "trades", {
    agent_id: account, kind: "swap", target: token, sell_token: CASH.USDG, buy_token: token, amount_usdg: 5,
    user_op_hash: `0x${(hashes += 1).toString(16).padStart(64, "c")}`, status, created_at: at,
  });
}
interface Last extends KnownAccount { smartAccount: string; chainId: number; owner: string; grantTokens?: string[]; binding?: { version: string } }
async function ask(as: Address | null, url = "/api/grants"): Promise<{ exists: boolean; tenant?: string | null; stored?: true; last?: Last }> {
  const res = await GET(it.request(url, as));
  assert.equal(res.status, 200, await res.clone().text());
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  return (await res.json()) as { exists: boolean; last?: Last };
}
/** Somebody new who had an agent, and stopped it. */
async function stopped(owner = `0x${String((people += 1)).padStart(40, "d")}` as Address): Promise<{ owner: Address; account: Address }> {
  const account = `0x${String(people).padStart(40, "e")}` as Address;
  await getIdentityStore().ensure(owner, account);
  return { owner, account };
}
const signsInByEmail = (owner: Address) =>
  getIdentityStore().resolveOrClaimDid(owner, { did: `did:privy:${owner.slice(-8)}`, provider: "email", subject: owner });

test("an owner who stopped is told which account, on which chain, whose key, and what to look for", async () => {
  ran(ACCOUNT_A, KEY);
  insertHolding(it.ledger, ACCOUNT_A, "PEPE", coin(1), 12);
  assert.deepEqual(await ask(OWNER_A), {
    exists: false,
    tenant: OWNER_A,
    last: { smartAccount: ACCOUNT_A, chainId: 4663, owner: KEY, grantTokens: [coin(1)] },
  });
});

test("stopped for a renewal that never came, they are told as well", async () => {
  await getGrantStore("spot").put(OWNER_A, grantOf(ACCOUNT_A));
  ran(ACCOUNT_A, KEY);
  assert.equal((await ask(OWNER_A)).last, undefined, "a permission in force names the account itself");
  assert.equal(await getGrantStore("spot").stopForReplacement(OWNER_A, ACCOUNT_A), "stopped");
  const body = await ask(OWNER_A);
  assert.equal(body.stored, true);
  assert.equal(body.last?.smartAccount, ACCOUNT_A);
});

test("the wallet of an email or X sign-in is said to be one, and a recovery key is not", async () => {
  const mail = await stopped();
  await signsInByEmail(mail.owner);
  ran(mail.account, mail.owner);
  const theirs = (await ask(mail.owner)).last;
  assert.deepEqual(theirs?.binding, { version: "privy-did-owner-v1" });

  // The same kind of sign-in, for an account that was made with a key.
  const keyed = await stopped();
  await signsInByEmail(keyed.owner);
  ran(keyed.account, KEY);
  const last = (await ask(keyed.owner)).last;
  assert.equal(last?.owner, KEY);
  assert.equal(last && "binding" in last, false);

  // What the withdrawal makes of it: nobody with an email or X is asked for a key they never had.
  const asks = (server: Last | undefined, signIn: string | null) => whoSigns({ server, signIn, session: true }).hand;
  assert.equal(asks(theirs, mail.owner), "sign-in");
  assert.equal(asks(theirs, null), "connect");
  assert.equal(asks(last, keyed.owner), "key");

  // Their own address owns it, and no email or X is known: then there may be a key.
  const own = await stopped();
  ran(own.account, own.owner);
  assert.equal("binding" in (await ask(own.owner)).last!, false);
});

test("nobody is told of another owner's account", async () => {
  ran(ACCOUNT_A, KEY);
  ran(ACCOUNT_B, KEY);
  assert.deepEqual(await ask(null), { exists: false, tenant: null });
  assert.deepEqual(await ask(OWNER_NONE), { exists: false, tenant: OWNER_NONE });
  const b = await ask(OWNER_B);
  assert.equal(b.exists, true);
  assert.equal("last" in b, false);
});

test("an account the ledger does not know is not named, and no older one in its place", async () => {
  assert.deepEqual(await ask(OWNER_A), { exists: false, tenant: OWNER_A });
  const { owner, account } = await stopped();
  ran(account, KEY);
  assert.equal((await ask(owner)).last?.smartAccount, account);
  await getIdentityStore().ensure(owner, `0x${"5".repeat(40)}`);
  assert.deepEqual(await ask(owner), { exists: false, tenant: owner });
});

test("records that cannot be read say nothing, and the answer still comes", async () => {
  ran(ACCOUNT_A, KEY);
  it.ledger.exec("ALTER TABLE agents RENAME TO agents_away");
  try {
    assert.deepEqual(await ask(OWNER_A), { exists: false, tenant: OWNER_A });
  } finally {
    it.ledger.exec("ALTER TABLE agents_away RENAME TO agents");
  }
});

test("coins that cannot be read are left out, never an empty list", async () => {
  ran(ACCOUNT_A, KEY);
  assert.deepEqual((await ask(OWNER_A)).last?.grantTokens, []);
  for (const table of ["positions", "trades"]) {
    it.ledger.exec(`ALTER TABLE ${table} RENAME TO away`);
    try {
      const { last } = await ask(OWNER_A);
      assert.equal(last?.smartAccount, ACCOUNT_A);
      assert.equal("grantTokens" in last!, false, table);
    } finally {
      it.ledger.exec(`ALTER TABLE away RENAME TO ${table}`);
    }
  }
  const settings = mock.method(getSettingsStore("spot"), "get", async () => {
    throw new Error("no answer");
  });
  try {
    assert.equal("grantTokens" in (await ask(OWNER_A)).last!, false, "settings");
  } finally {
    settings.mock.restore();
  }
});

test("a Perps account is never the one, and the Perps answer names none", async () => {
  const { owner, account } = await stopped();
  const perps = `0x${"7".repeat(40)}` as Address;
  await getIdentityStore().ensure(owner, perps);
  await recordPerpsWallet(wrapSqlite(it.ledger), { smartAccount: perps, owner, chainId: 4663, nowSec: 1 });
  ran(account, KEY);
  ran(perps, KEY);
  assert.equal((await ask(owner)).last?.smartAccount, account);
  assert.deepEqual(await ask(owner, "/api/grants?wallet=perps"), { exists: false, tenant: owner });
});

test("first what it held, then what it really bought, the newest first, then the owner's own coins", async () => {
  ran(ACCOUNT_A, KEY);
  insertHolding(it.ledger, ACCOUNT_A, "SMALL", coin(1), 2);
  insertHolding(it.ledger, ACCOUNT_A, "BIG", coin(2).toUpperCase().replace("0X", "0x"), 90);
  insertHolding(it.ledger, ACCOUNT_A, "SHORT", "T0123456789A", 50);
  insertHolding(it.ledger, ACCOUNT_A, "AAPL", STOCK_TOKENS[0]!.address, 70);
  insert(it.ledger, "positions", { agent_id: ACCOUNT_A, symbol: "SOLD", token: coin(30), raw_balance: "0", ui_multiplier: "1", price_usd: 1, value_usdg: 0 });
  insertHolding(it.ledger, ACCOUNT_B, "THEIRS", coin(31), 500);
  bought(coin(3), 100);
  bought(coin(4), 300, "submitted");
  bought(coin(3), 200);
  bought(coin(2), 400);
  for (const status of ["paper", "rejected", "reverted", "dropped"]) bought(coin(32), 900, status);
  bought(coin(33), 900, "landed", ACCOUNT_B);
  // Money coming back, and money put into savings.
  bought(CASH.USDG, 950);
  bought(MORPHO.steakhouseUsdgVault, 960);
  await getSettingsStore("spot").put(OWNER_A, {
    customTokens: [{ symbol: "MINE", address: coin(5), decimals: 18 }, { symbol: "TRES", address: coin(3), decimals: 18 }],
  });
  assert.deepEqual((await ask(OWNER_A)).last?.grantTokens, [2, 1, 4, 3, 5].map(coin));
});

test("at most forty coins, so an address the owner types still finds room", async () => {
  ran(ACCOUNT_A, KEY);
  for (let n = 1; n <= 60; n++) bought(coin(n), n);
  const coins = (await ask(OWNER_A)).last?.grantTokens;
  assert.equal(coins?.length, 40);
  assert.equal(coins?.[0], coin(60));
});

test("on an own machine, the newest agent it has run", async () => {
  it.hosted(false);
  const file = path.join(it.home, "grant.json");
  rmSync(file);
  try {
    assert.deepEqual(await ask(null), { exists: false });
    ran(ACCOUNT_B, KEY, { granted_at: 1_600_000_000 });
    ran(ACCOUNT_A, KEY, { granted_at: 1_700_000_000, chain_id: 46630 });
    bought(coin(1), 5);
    assert.deepEqual(await ask(null), { exists: false, last: { smartAccount: ACCOUNT_A, chainId: 46630, owner: KEY, grantTokens: [coin(1)] } });
    assert.deepEqual(await ask(null, "/api/grants?wallet=perps"), { exists: false });
    // Its worker never ran, so there is no ledger.
    const ledger = path.join(it.home, "merrymen.db");
    renameSync(ledger, `${ledger}.away`);
    try {
      assert.deepEqual(await ask(null), { exists: false });
    } finally {
      renameSync(`${ledger}.away`, ledger);
    }
  } finally {
    writeFileSync(file, JSON.stringify(grantOf(ACCOUNT_A)));
  }
});
