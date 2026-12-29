/**
 * AN OWNER'S TRADES, asked of the real GET with a real session, the
 * file-backed stores and the real tables: whose they are, real apart from
 * practice, what was read and what was only expected, page by page, and the
 * same as a file.
 */
import assert from "node:assert/strict";
import { mkdirSync, renameSync, rmdirSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { CASH, STOCK_TOKENS } from "@merrymen/core";
import type { PastTrade } from "@/lib/past-trades";
import { ACCOUNT_A, ACCOUNT_B, insert, insertAgent, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { wrapSqlite } from "../../../../../worker/src/db";
import { getGrantStore } from "../../../../../worker/src/grant-store";
import { getIdentityStore } from "../../../../../worker/src/identity-store";
import { recordPerpsWallet } from "../../../../../worker/src/perps-wallets";
import { GET } from "./route";

type Address = `0x${string}`;
type Row = Record<string, string | number | null>;
interface Page { asOf: number; practice: boolean; trades: PastTrade[]; older: string | null }

const PEPE = `0x${"9".repeat(40)}`;
const NOW = 1_798_000_000;
let it: TestInstall;
let count = 0;

before(async () => {
  it = await openTestInstall();
});
after(() => it.close());
beforeEach(() => {
  it.hosted(true);
  for (const table of ["agents", "trades", "decisions"]) it.ledger.exec(`DELETE FROM ${table}`);
  insertAgent(it.ledger, ACCOUNT_A);
  insertAgent(it.ledger, ACCOUNT_B);
});

/** A buy of 404,878.04 PEPE for $4.98 that landed and whose receipt was read, unless said otherwise. Its number in the ledger. */
function trade(over: Row = {}): number {
  const n = (count += 1);
  insert(it.ledger, "trades", {
    id: n, agent_id: ACCOUNT_A, kind: "swap", target: PEPE, sell_token: CASH.USDG, buy_token: PEPE, amount_usdg: 5,
    user_op_hash: `0x${n.toString(16).padStart(64, "a")}`, tx_hash: `0x${n.toString(16).padStart(64, "b")}`, status: "landed", created_at: NOW + n,
    fill_side: "buy", fill_symbol: "PEPE", fill_qty_raw: "404878040000000000000000", fill_cash_usdg: 4.98, fill_price_usd: 4.98 / 404878.04, basis_source: "receipt",
    gas_wei: "700000000000", gas_usdg: 0.0021, ...over,
  });
  return n;
}
const sale = (over: Row = {}) => trade({ sell_token: PEPE, buy_token: CASH.USDG, fill_side: "sell", fill_cash_usdg: 6.1, fill_price_usd: 6.1 / 404878.04, realized_pnl_usdg: 1.12, ...over });
const practice = (over: Row = {}) => trade({ status: "paper", basis_source: "paper", user_op_hash: null, tx_hash: null, gas_wei: null, gas_usdg: null, ...over });

/** The limits count per owner and per minute, so each test speaks as somebody with a turn left. */
async function call(query: string, as: Address | null = OWNER_A): Promise<Response> {
  return GET(it.request(`/api/trades${query}`, as));
}
async function ask(query = "", as: Address | null = OWNER_A): Promise<Page> {
  const res = await call(query, as);
  assert.equal(res.status, 200, await res.clone().text());
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  return (await res.json()) as Page;
}
const ids = (page: Page) => page.trades.map((t) => Number(t.id));
async function refusal(res: Response): Promise<[number, string]> {
  return [res.status, ((await res.json()) as { code: string }).code];
}
/** Somebody new, with an agent of their own. */
let people = 0;
async function somebody(): Promise<{ owner: Address; account: Address }> {
  people += 1;
  const owner = `0x${String(people).padStart(40, "d")}` as Address, account = `0x${String(people).padStart(40, "e")}` as Address;
  await getIdentityStore().ensure(owner, account);
  insertAgent(it.ledger, account);
  return { owner, account };
}

test("one trade says what was asked, what was paid, what came, for which price, and what the network took", async () => {
  insert(it.ledger, "decisions", { id: "d1", agent_id: ACCOUNT_A, source: "strategist", action: "buy", symbol: "PEPE", display_name: "Pepe the Frog", reason: "Buyers came back.", at: NOW });
  const id = trade({ decision_id: "d1" });
  const page = await ask();
  assert.equal(page.practice, false);
  assert.ok(Math.abs(page.asOf - Date.now() / 1000) < 60);
  const { priceUsd, ...rest } = page.trades[0]!;
  assert.ok(Math.abs(priceUsd! - 4.98 / 404878.04) < 1e-15);
  const hash = `0x${id.toString(16).padStart(64, "b")}`;
  assert.deepEqual(rest, {
    id: String(id), at: NOW + id, real: true, state: "landed", kind: "trade", side: "buy",
    coin: PEPE, symbol: "PEPE", name: "Pepe the Frog",
    askedUsdg: 5, figures: "receipt", cashUsdg: 4.98, amount: "404878.04",
    fee: "mine", feeUsdg: 0.0021, madeUsdg: null, why: "Buyers came back.", refusal: null,
    hash, link: `https://robinhoodchain.blockscout.com/tx/${hash}`,
  });
});

test("what was only expected before the trade is never shown as what came", async () => {
  trade({ basis_source: "quote" });
  trade({ basis_source: null });
  for (const t of (await ask()).trades) {
    assert.deepEqual([t.state, t.figures, t.cashUsdg, t.amount, t.priceUsd], ["landed", null, null, null, null]);
    assert.equal(t.askedUsdg, 5);
  }
});

test("sent is not landed, and what came back bought nothing", async () => {
  trade({ status: "reverted", reject_rule: "price-moved", basis_source: "receipt" });
  trade({ status: "submitted", basis_source: "receipt", gas_wei: null, gas_usdg: null });
  const [sent, failed] = (await ask()).trades;
  assert.deepEqual([sent!.state, sent!.figures, sent!.amount, sent!.fee], ["sent", null, null, "not-read"]);
  assert.deepEqual([failed!.state, failed!.figures, failed!.amount, failed!.fee, failed!.feeUsdg], ["failed", null, null, "mine", 0.0021]);
});

test("a trade that came back says why in plain words, and nothing when there are none", async () => {
  trade({ status: "reverted", reject_rule: "slippage" });
  trade({ status: "reverted", reject_rule: "reverted on-chain (resolved)" });
  assert.deepEqual((await ask()).trades.map((t) => t.refusal), [null, "the price moved too far between quote and fill"]);
});

test("whose money the network fee was, and a fee nobody read is not free", async () => {
  trade({ gas_wei: null, gas_usdg: null });
  trade({ gas_wei: "700000000000", gas_usdg: null });
  trade({ gas_wei: null, gas_usdg: null, sponsored_gas_wei: "700000000000" });
  assert.deepEqual((await ask()).trades.map((t) => [t.fee, t.feeUsdg]), [["paid-for-me", 0], ["unpriced", null], ["not-read", null]]);
});

test("what a sale made is said only when both its ends were read", async () => {
  trade();
  sale();
  assert.equal((await ask()).trades[0]!.madeUsdg, 1.12);
  // Bought again, this time by what was expected: the next sale rests on a guess.
  trade({ basis_source: "quote" });
  sale();
  assert.equal((await ask()).trades[0]!.madeUsdg, null);
  // And never for a buy.
  trade({ realized_pnl_usdg: 3 });
  assert.equal((await ask()).trades[0]!.madeUsdg, null);
});

test("real and practice are two lists", async () => {
  const real = trade();
  const pretend = practice();
  const refused = practice({ status: "rejected", reject_rule: "paper: no price" });
  trade({ status: "rejected", reject_rule: "per-trade-cap" });
  assert.deepEqual(ids(await ask()), [real]);
  const page = await ask("?practice=1");
  assert.equal(page.practice, true);
  assert.deepEqual(ids(page), [refused, pretend]);
  assert.deepEqual(page.trades.map((t) => [t.real, t.state, t.figures, t.fee, t.link]), [[false, "turned-back", null, "none", null], [false, "practice", "practice", "none", null]]);
  assert.equal(page.trades[1]!.amount, "404878.04");
  // An old practice row that does not say how it was worked out is not taken for one that does.
  practice({ basis_source: null });
  const [old] = (await ask("?practice=1")).trades;
  assert.deepEqual([old!.state, old!.figures, old!.cashUsdg, old!.amount], ["practice", null, null, null]);
});

test("the test network is not real money", async () => {
  it.ledger.exec("DELETE FROM agents");
  insertAgent(it.ledger, ACCOUNT_A, { chain_id: 46630 });
  trade();
  const [t] = (await ask()).trades;
  assert.deepEqual([t!.real, t!.state], [false, "landed"]);
  assert.ok(t!.link && !t!.link.startsWith("https://robinhoodchain.blockscout.com/"), String(t!.link));
  // Nobody wrote down which network it was: then we do not say that it was real, and link nowhere.
  it.ledger.exec("DELETE FROM agents");
  const [unknown] = (await ask()).trades;
  assert.deepEqual([unknown!.real, unknown!.link], [false, null]);
  assert.ok(unknown!.hash);
});

test("whole coins, exactly, whatever decimals the coin has", async () => {
  trade({ fill_qty_raw: "1", fill_cash_usdg: 0.5, fill_price_usd: 0.5 });
  trade({ fill_qty_raw: "123456789012", fill_cash_usdg: 2, fill_price_usd: 2 / 123456.789012 });
  trade({ fill_qty_raw: "1234567890123456789012345678", fill_cash_usdg: 2, fill_price_usd: 2 / 1234567890.1234567 });
  assert.deepEqual((await ask()).trades.map((t) => t.amount), ["1234567890.123456789012345678", "123456.789012", "1"]);
  // A share has eighteen, whatever a split did to the price beside it.
  const apple = STOCK_TOKENS[0]!;
  trade({ buy_token: apple.address, fill_symbol: apple.symbol, fill_qty_raw: "500000000000000000", fill_cash_usdg: 50, fill_price_usd: 1000 });
  const [share] = (await ask()).trades;
  assert.deepEqual([share!.amount, share!.priceUsd, share!.symbol], ["0.5", 100, apple.symbol]);
});

test("a row that does not add up gives no amount and no price", async () => {
  trade({ fill_price_usd: 0.3 });
  trade({ fill_price_usd: null });
  trade({ fill_qty_raw: null });
  for (const t of (await ask()).trades) assert.deepEqual([t.figures, t.cashUsdg, t.amount, t.priceUsd], ["receipt", 4.98, null, null]);
});

test("a coin can not call itself by the name of a stock or of cash", async () => {
  const decision = (id: string, symbol: string, name: string) => insert(it.ledger, "decisions", { id, agent_id: ACCOUNT_A, source: "trencher", action: "buy", symbol, display_name: name, at: NOW });
  const apple = STOCK_TOKENS[0]!.symbol;
  decision("n1", apple, `$ ${apple}`);
  decision("n2", "T0123456789A", "Cash \u202eCat\n!");
  decision("n3", "CAT", "cat");
  decision("n4", "FROG", "0x9999");
  for (const id of ["n1", "n2", "n3", "n4"]) trade({ decision_id: id, fill_symbol: null });
  assert.deepEqual((await ask()).trades.map((t) => [t.symbol, t.name]), [["FROG", null], ["CAT", null], [null, "Cash Cat !"], [null, null]]);
});

test("savings, energy and money sent away are told apart from trades", async () => {
  const bare = { fill_side: null, fill_symbol: null, fill_qty_raw: null, fill_cash_usdg: null, fill_price_usd: null, basis_source: null, sell_token: null, buy_token: null };
  for (const kind of ["vault-deposit", "vault-withdraw", "transfer", "energy-buy", "something-new"]) trade({ ...bare, kind });
  trade({ ...bare, kind: "curve-trade", sell_token: CASH.USDG, buy_token: PEPE });
  // What a restart found on the chain: nobody knows what it was, and its 0 is no size.
  trade({ ...bare, target: ACCOUNT_A, amount_usdg: 0 });
  assert.deepEqual((await ask()).trades.map((t) => [t.kind, t.side, t.askedUsdg]), [
    ["other", null, null], ["trade", "buy", 5], ["other", null, 5], ["energy", null, 5], ["sent-away", null, 5], ["savings-out", null, 5], ["savings-in", null, 5],
  ]);
});

test("one operation written down twice is one trade", async () => {
  const id = trade({ user_op_hash: `0x${"f".repeat(64)}` });
  trade({ user_op_hash: `0x${"F".repeat(64)}`, target: ACCOUNT_A, fill_side: null, basis_source: null, sell_token: null, buy_token: null, amount_usdg: 0 });
  assert.deepEqual(ids(await ask()), [id]);
});

test("the reason comes from this agent's own decision, on one line and not endless", async () => {
  insert(it.ledger, "decisions", { id: "mine", agent_id: ACCOUNT_A, source: "strategist", action: "buy", reason: `Two\n\nlines.${" More.".repeat(200)}`, at: NOW });
  insert(it.ledger, "decisions", { id: "theirs", agent_id: ACCOUNT_B, source: "strategist", action: "buy", reason: "Not yours.", at: NOW });
  trade({ decision_id: "mine" });
  trade({ decision_id: "theirs" });
  const [theirs, mine] = (await ask()).trades;
  assert.equal(theirs!.why, null);
  assert.ok(mine!.why!.startsWith("Two lines. More."));
  assert.ok(mine!.why!.length <= 600 && mine!.why!.endsWith("…"));
});

test("page by page to the very first, nothing twice and nothing left out", async () => {
  const all: number[] = [];
  // Three of them in one and the same second.
  for (let n = 0; n < 7; n++) all.unshift(trade({ created_at: NOW + (n > 1 && n < 5 ? 2 : n) }));
  const seen: number[] = [];
  let older: string | null = null;
  for (let pages = 0; pages < 4; pages++) {
    const page: Page = await ask(`?limit=2${older === null ? "" : `&older=${older}`}`);
    seen.push(...ids(page));
    older = page.older;
    // One that comes in while they read moves nothing.
    trade({ created_at: NOW + 100 + pages });
  }
  assert.equal(older, null);
  assert.deepEqual(seen, all);
});

test("twenty at a time, fifty at most", async () => {
  for (let n = 0; n < 60; n++) trade();
  assert.equal((await ask()).trades.length, 20);
  assert.equal((await ask("?limit=50")).trades.length, 50);
});

test("a question we do not understand is refused, never answered with something else", async () => {
  const { owner } = await somebody();
  for (const query of ["limit=0", "limit=51", "limit=x", "limit=", "older=", "older=5", "older=5.x", "older=-5.1", "practice=true", "practice=0", "as=csv", "as="]) {
    assert.deepEqual(await refusal(await call(`?${query}`, owner)), [400, "trades-not-right"], query);
  }
  assert.deepEqual(await refusal(await call("?wallet=perps", owner)), [400, "wallet-not-supported"]);
});

test("an earlier account's trades are theirs too, a Perps account's are not here, and a stop hides none", async () => {
  const { owner, account } = await somebody();
  const later = `0x${"5".repeat(40)}` as Address, perps = `0x${"7".repeat(40)}` as Address;
  await getIdentityStore().ensure(owner, perps);
  await recordPerpsWallet(wrapSqlite(it.ledger), { smartAccount: perps, owner, chainId: 4663, nowSec: 1 });
  await getIdentityStore().ensure(owner, later);
  insertAgent(it.ledger, later);
  insertAgent(it.ledger, perps);
  const first = trade({ agent_id: account }), second = trade({ agent_id: later.toUpperCase().replace("0X", "0x") });
  trade({ agent_id: perps });
  assert.equal(await getGrantStore("spot").get(owner), null);
  assert.deepEqual(ids(await ask("", owner)), [second, first]);
});

test("nobody else's, and nothing without a sign-in", async () => {
  const mine = trade(), theirs = trade({ agent_id: ACCOUNT_B });
  assert.deepEqual(ids(await ask("", OWNER_A)), [mine]);
  assert.deepEqual(ids(await ask(`?owner=${OWNER_B}&tenant=${OWNER_B}&agent=${ACCOUNT_B}`, OWNER_A)), [mine]);
  assert.deepEqual(ids(await ask("", OWNER_B)), [theirs]);
  assert.deepEqual((await ask("", OWNER_NONE)).trades, []);
  assert.deepEqual(await refusal(await call("", null)), [401, "signed-out"]);
  assert.deepEqual(await refusal(await call("?as=file", null)), [401, "signed-out"]);
});

test("records that cannot be read are no empty list and no empty file", async () => {
  const { owner } = await somebody();
  for (const table of ["trades", "agents"]) {
    it.ledger.exec(`ALTER TABLE ${table} RENAME TO away`);
    try {
      for (const query of ["", "?as=file"]) assert.deepEqual(await refusal(await call(query, owner)), [503, "trades-unread"], table + query);
    } finally {
      it.ledger.exec(`ALTER TABLE away RENAME TO ${table}`);
    }
  }
  process.env.DATABASE_URL = "postgres://nobody@127.0.0.1:1/nothing";
  it.hosted(true);
  try {
    assert.deepEqual(await refusal(await call("", owner)), [503, "trades-unread"]);
  } finally {
    delete process.env.DATABASE_URL;
    it.hosted(true);
  }
});

test("on an own machine: the agent there, without a sign-in", async () => {
  it.hosted(false);
  const id = trade();
  assert.deepEqual(ids(await ask("", null)), [id]);
  const file = path.join(it.home, "merrymen.db");
  renameSync(file, `${file}.away`);
  try {
    assert.deepEqual((await ask("", null)).trades, []);
    // Something that is there and does not open is not a machine where nothing ever ran.
    mkdirSync(file);
    assert.deepEqual(await refusal(await call("", null)), [503, "trades-unread"]);
    rmdirSync(file);
  } finally {
    renameSync(`${file}.away`, file);
  }
});

test("the file is the same trades as a table, and an empty cell where nobody knows", async () => {
  const { owner } = await somebody();
  const account = (await getIdentityStore().get(owner))!.accounts[0]!;
  const buy = trade({ agent_id: account, created_at: 1_798_000_042 });
  const unread = trade({ agent_id: account, basis_source: "quote", gas_wei: null, gas_usdg: null, created_at: 1_798_000_050 });
  const res = await call("?as=file", owner);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/csv; charset=utf-8");
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("content-security-policy"), "default-src 'none'; sandbox");
  const today = new Date().toISOString().slice(0, 10);
  assert.equal(res.headers.get("content-disposition"), `attachment; filename="merrymen-trades-${today}.csv"`);
  const hash = (n: number) => `0x${n.toString(16).padStart(64, "b")}`;
  assert.equal(await res.text(), [
    "time_utc,real_money,state,kind,side,symbol,name,coin_address,asked_usdg,cash_usdg,amount,price_usd,figures_from,network_fee_usdg,network_fee,made_usdg,came_back_because,transaction,trade_id",
    `2026-12-23 04:27:30,true,landed,trade,buy,PEPE,,${PEPE},5,,,,,,not-read,,,${hash(unread)},${unread}`,
    `2026-12-23 04:27:22,true,landed,trade,buy,PEPE,,${PEPE},5,4.98,404878.04,${4.98 / 404878.04},receipt,0.0021,mine,,,${hash(buy)},${buy}`,
    "",
  ].join("\r\n"));
  practice({ agent_id: account });
  const pretend = await call("?as=file&practice=1", owner);
  assert.equal(pretend.headers.get("content-disposition"), `attachment; filename="merrymen-practice-trades-${today}.csv"`);
  assert.match(await pretend.text(), /\r\n[^,]+,false,practice,trade,buy,PEPE/);
});

test("a file that is not everything says so in its last line", async () => {
  const { owner, account } = await somebody();
  const many = (from: number, to: number) => it.ledger.exec(`WITH RECURSIVE n(i) AS (SELECT ${from} UNION ALL SELECT i + 1 FROM n WHERE i < ${to})
    INSERT INTO trades (agent_id, kind, target, amount_usdg, status, created_at) SELECT '${account}', 'swap', '${PEPE}', 5, 'landed', ${NOW} + i FROM n`);
  many(1, 20_000);
  const all = (await (await call("?as=file", owner)).text()).trimEnd().split("\r\n");
  assert.equal(all.length, 20_001);
  assert.match(all.at(-1)!, /^2026-/);
  many(20_001, 20_001);
  const cut = (await (await call("?as=file", owner)).text()).trimEnd().split("\r\n");
  assert.equal(cut.length, 20_002);
  assert.equal(cut.at(-1), "# Only the newest 20000 are in this file. There are older ones.");
});

test("a name that a spreadsheet would run opens as text", async () => {
  const { owner, account } = await somebody();
  insert(it.ledger, "decisions", { id: "f1", agent_id: account, source: "trencher", action: "buy", symbol: "CAT", display_name: '=HYPERLINK("http://bad.example","x")', at: NOW });
  trade({ agent_id: account, decision_id: "f1", fill_symbol: null });
  assert.ok((await (await call("?as=file", owner)).text()).includes(`,CAT,"'=HYPERLINK(""http://bad.example"",""x"")",`));
});

test("thirty questions and six files a minute for one owner", async () => {
  const { owner } = await somebody();
  const { owner: other } = await somebody();
  for (let n = 0; n < 30; n++) assert.equal((await call("?limit=1", owner)).status, 200);
  const late = await call("?limit=1", owner);
  assert.ok(Number(late.headers.get("retry-after")) > 0);
  assert.deepEqual(await refusal(late), [429, "trades-too-often"]);
  for (let n = 0; n < 6; n++) assert.equal((await call("?as=file", owner)).status, 200);
  assert.deepEqual(await refusal(await call("?as=file", owner)), [429, "trades-too-often"]);
  assert.equal((await call("?limit=1", other)).status, 200);
});
