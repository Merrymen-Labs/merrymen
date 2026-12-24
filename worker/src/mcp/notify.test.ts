/**
 * The notification pass against an in-memory ledger: dedupe that survives a
 * lost cursor and a second replica, retry with backoff and a dead letter,
 * Telegram's 429 retry_after, the owner's own switches (never overridden),
 * authority resolved from the identity tables rather than the row, paper and
 * live kept apart, and price alerts only where a Chainlink feed exists.
 *
 * Every send goes to a recording fake and global fetch is replaced with one
 * that fails the test, so nothing here can reach Telegram or a chain.
 */
import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { getAddress, type PublicClient } from "viem";
import { wrapSqlite, type Db } from "../db";
import { applyLedgerSchema } from "../store";
import { breakerResetLine } from "../idle-notice";
import { renderWhy } from "../strategies/reasons";
import { TRENCH_FEED_DOWN_NOTICE, TRENCH_NOTHING_PASSES_NOTICE } from "../trencher-brain";
import { TELEGRAM_STATE_DDL } from "../telegram-store";
import { STOCK_TOKENS } from "../../../packages/core/src/tokens";
import { ensureMcpSchema } from "./schema";
import { TG_CALL_TIMEOUT_MS, type FetchLike } from "../telegram/api";
import {
  ALERT_WINDOW_SEC, DELIVERY_ERROR_TEXT, MAX_ATTEMPTS, PNL_NOT_STATED, PROVIDER_TEXT, QUEUE_MAX_AGE_SEC, RETRY_BACKOFF_SEC, UNCHECKED_AFTER_SEC, alertUnchecked, alertsManagedSince, canonicalParams, chainlinkPriceReader, classifyAlertEvent, estimatedCostSells, hostedRecipient,
  normalizeNotifyParams, plain, priceUnread, runNotifyPass, sendErrorCode, staleAfterSec, summaryPeriod, telegramSend, vouchedSells, type FeedClient, type NotifyDeps, type NotifyParams,
  type NotifyRecipient, type PriceReading, type SendResult,
} from "./notify";

const NOW = 1_800_000_000; // 2027-01-15 08:00 UTC, a Friday
const OWNER_A = "0x00000000000000000000000000000000000000aa";
const OWNER_B = "0x00000000000000000000000000000000000000bb";
const ACCOUNT_A = "0x000000000000000000000000000000000000a001";
const ACCOUNT_B = "0x000000000000000000000000000000000000b001";
const SLUG_A = "aaaaaaaaaaaaaaaa";
const SLUG_B = "bbbbbbbbbbbbbbbb";
const TOKEN = "123456:SECRET-BOT-TOKEN";
const CHAT = 777_000_111;
const NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
const NO_FEED = STOCK_TOKENS.find((t) => t.chainlinkFeed === null)!;
const tx = (n: number) => `0x${n.toString(16).padStart(64, "0")}`;

// ── no network, ever ───────────────────────────────────────────────────────

const realFetch = globalThis.fetch;
const fetchCalls: string[] = [];
before(() => {
  globalThis.fetch = (async (url: unknown) => {
    fetchCalls.push(String(url).replace(/bot[^/]+/, "bot<redacted>"));
    throw new Error("network is not allowed in these tests");
  }) as typeof fetch;
});
after(() => {
  globalThis.fetch = realFetch;
  assert.deepEqual(fetchCalls, [], "a test reached the network");
});

// ── fixtures ───────────────────────────────────────────────────────────────

interface Fixture {
  raw: DatabaseSync;
  db: Db;
  clock: { t: number };
  calls: Array<{ token: string; chatId: number; text: string }>;
  logs: string[];
  deps: NotifyDeps;
  sub(kind: string, params?: NotifyParams, o?: { tenant?: string; slug?: string | null; createdAt?: number; status?: string }): string;
  deliveries(): Array<{ id: string; subscription_id: string; status: string; attempts: number; next_attempt_at: number; last_error_code: string | null; payload_json: string; dedupe_key: string; sent_at: number | null }>;
  pass(over?: Partial<NotifyDeps>, o?: Parameters<typeof runNotifyPass>[2]): ReturnType<typeof runNotifyPass>;
  advance(sec: number): void;
}

let subSeq = 0;
let connSeq = 0;

function connect(raw: DatabaseSync, tenant: string, o: { scopes?: string; status?: string } = {}): string {
  const id = `mcpcon_${++connSeq}`;
  raw.prepare(`INSERT INTO mcp_connections (id, tenant, client_id, client_name, client_host, kind, scopes, agent_slugs, status, created_at, updated_at)
    VALUES (?, ?, ?, 'Test', 'test', 'oauth', ?, '[]', ?, 1, 1)`)
    .run(id, tenant, `client_${connSeq}`, o.scopes ?? "agents:read notifications:manage", o.status ?? "active");
  return id;
}

async function setup(o: {
  recipients?: Record<string, NotifyRecipient | null>;
  send?: (n: number, text: string) => SendResult;
  price?: (token: `0x${string}`) => Promise<PriceReading | null>;
} = {}): Promise<Fixture> {
  const raw = new DatabaseSync(":memory:");
  const db = wrapSqlite(raw);
  await applyLedgerSchema(db);
  await ensureMcpSchema(db, "sqlite");
  await db.exec(TELEGRAM_STATE_DDL);
  raw.exec("CREATE TABLE grants (tenant TEXT PRIMARY KEY, chain_id INTEGER NOT NULL, grant_json TEXT NOT NULL, sealed_session_key TEXT NOT NULL, updated_at INTEGER NOT NULL)");
  raw.exec("CREATE TABLE agent_identity (tenant TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, accounts TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)");
  for (const [tenant, slug, account, name] of [[OWNER_A, SLUG_A, ACCOUNT_A, "Shogun"], [OWNER_B, SLUG_B, ACCOUNT_B, "SirSendIt"]] as const) {
    raw.prepare("INSERT INTO agent_identity (tenant, slug, accounts, created_at, updated_at) VALUES (?, ?, ?, 1, 1)").run(tenant, slug, JSON.stringify([account]));
    // The grant stores the account checksummed, as the web does.
    raw.prepare("INSERT INTO grants (tenant, chain_id, grant_json, sealed_session_key, updated_at) VALUES (?, 4663, ?, 'sealed', 1)")
      .run(tenant, JSON.stringify({ smartAccount: getAddress(account), sessionKey: "never-read" }));
    raw.prepare(`INSERT INTO agents (smart_account, name, owner_address, session_key_address, chain_id, caps, granted_at, expires_at, status, mode, beat_at, epoch)
      VALUES (?, ?, ?, '0x1', 4663, '{}', 1700000000, 4102444800, 'armed', 'live', ?, 1)`).run(account, name, tenant, NOW - 30);
    // A connected app allowed to manage alerts: without one nothing is evaluated.
    connect(raw, tenant);
  }
  const clock = { t: NOW };
  const calls: Fixture["calls"] = [];
  const logs: string[] = [];
  const recipients = o.recipients ?? {
    [OWNER_A]: { botToken: TOKEN, chatId: CHAT, enabled: true },
    [OWNER_B]: { botToken: TOKEN, chatId: CHAT + 1, enabled: true },
  };
  const deps: NotifyDeps = {
    now: () => clock.t,
    async send(token, chatId, text) {
      calls.push({ token, chatId, text });
      return o.send ? o.send(calls.length, text) : { ok: true };
    },
    async recipient(tenant) {
      return recipients[tenant] ?? null;
    },
    tickSeconds: async () => 60,
    ...(o.price ? { price: o.price } : {}),
    log: (line) => logs.push(line),
  };
  return {
    raw, db, clock, calls, logs, deps,
    sub(kind, params = {}, s = {}) {
      const id = `nsub_${(++subSeq).toString(16).padStart(32, "0")}`;
      raw.prepare(`INSERT INTO notify_subscriptions (id, tenant, agent_slug, channel, kind, params_json, status, connection_id, cursor_json, created_at, updated_at, last_evaluated_at)
        VALUES (?, ?, ?, 'telegram', ?, ?, ?, 'conn', NULL, ?, ?, NULL)`)
        .run(id, s.tenant ?? OWNER_A, s.slug === undefined ? SLUG_A : s.slug, kind, canonicalParams(params), s.status ?? "active", s.createdAt ?? NOW - 3600, s.createdAt ?? NOW - 3600);
      return id;
    },
    deliveries() {
      return raw.prepare("SELECT * FROM notify_deliveries ORDER BY created_at, id").all() as ReturnType<Fixture["deliveries"]>;
    },
    pass(over = {}, scope = undefined) {
      return runNotifyPass(db, { ...deps, ...over }, scope);
    },
    advance(sec) {
      clock.t += sec;
    },
  };
}

function trade(f: Fixture, o: {
  account?: string; status?: string; tx?: string | null; at?: number; side?: string | null; symbol?: string; cash?: number;
  op?: string | null; kind?: string;
  /** The order size; defaults to `cash`. */
  amount?: number;
  /** fill_cash_usdg; null for a row with no filled amount. Defaults to `cash`. */
  fill?: number | null;
  /** basis_source; defaults to 'receipt' ('paper' for a paper fill). */
  basis?: string | null;
  qty?: string | null; buyToken?: string | null; sellToken?: string | null; pnl?: number | null; decision?: string | null;
}): number {
  const status = o.status ?? "landed";
  const r = f.raw.prepare(`INSERT INTO trades (agent_id, kind, target, amount_usdg, user_op_hash, tx_hash, status, fill_side, fill_symbol, fill_cash_usdg,
      basis_source, fill_qty_raw, buy_token, sell_token, realized_pnl_usdg, decision_id, created_at)
    VALUES (?, ?, '0x1', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(o.account ?? ACCOUNT_A, o.kind ?? "swap", o.amount ?? o.cash ?? 10, o.op ?? null, o.tx ?? null, status, o.side === undefined ? "buy" : o.side,
      o.symbol ?? "NVDA", o.fill === undefined ? o.cash ?? 10 : o.fill, o.basis === undefined ? (status === "paper" ? "paper" : "receipt") : o.basis,
      o.qty ?? null, o.buyToken ?? null, o.sellToken ?? null, o.pnl ?? null, o.decision ?? null, o.at ?? NOW - 60);
  return Number(r.lastInsertRowid);
}

function event(f: Fixture, level: string, message: string, at: number, account = ACCOUNT_A): void {
  f.raw.prepare("INSERT INTO events (agent_id, level, message, created_at) VALUES (?, ?, ?, ?)").run(account, level, message, at);
}

function equity(f: Fixture, mode: string, value: number, at: number, account = ACCOUNT_A): void {
  f.raw.prepare("INSERT INTO equity (agent_id, eth_wei, cash_usdg, vault_usdg, equity_usdg, at, mode, epoch) VALUES (?, '0', ?, 0, ?, ?, ?, 1)").run(account, value, value, at, mode);
}

const texts = (f: Fixture) => f.deliveries().map((d) => (JSON.parse(d.payload_json) as { text: string }).text);
const utcOf = (sec: number) => `${new Date(sec * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC`;

// ── dedupe ─────────────────────────────────────────────────────────────────

test("trade_confirmed: evaluating twice queues one message, and a lost cursor cannot queue it again", async () => {
  const f = await setup();
  f.sub("trade_confirmed");
  // Stored checksummed: the pass must find the account however the ledger spelled it.
  trade(f, { account: getAddress(ACCOUNT_A), tx: tx(1), side: "buy", symbol: "NVDA", cash: 12.5 });
  trade(f, { status: "paper", tx: null });
  const first = await f.pass();
  assert.equal(first.queued, 1);
  assert.equal(first.sent, 1);
  assert.equal(f.calls.length, 1);
  assert.match(f.calls[0]!.text, /LIVE/);
  assert.match(f.calls[0]!.text, /Bought NVDA for 12\.50 USDG/);
  assert.ok(f.calls[0]!.text.includes(tx(1)));

  f.advance(61);
  assert.equal((await f.pass()).queued, 0);
  // A redeploy that lost the cursor re-reads the same ledger rows: the dedupe key holds.
  f.raw.prepare("UPDATE notify_subscriptions SET cursor_json = NULL").run();
  f.advance(61);
  assert.equal((await f.pass()).queued, 0);
  assert.equal(f.deliveries().length, 1);
  assert.equal(f.calls.length, 1);
});

test("two replicas running the same pass at once evaluate each subscription once and send once", async () => {
  const f = await setup();
  f.sub("trade_confirmed");
  trade(f, { tx: tx(2) });
  const [a, b] = await Promise.all([f.pass(), f.pass()]);
  assert.equal(a.evaluated + b.evaluated, 1);
  assert.equal(a.queued + b.queued, 1);
  assert.equal(a.sent + b.sent, 1);
  assert.equal(f.calls.length, 1);
});

test("a trade still in flight is re-checked and sent once it lands, exactly once", async () => {
  const f = await setup();
  f.sub("trade_confirmed");
  const id = trade(f, { status: "submitted", tx: null });
  await f.pass();
  assert.equal(f.deliveries().length, 0);
  const cursor = JSON.parse(String((f.raw.prepare("SELECT cursor_json FROM notify_subscriptions").get() as { cursor_json: string }).cursor_json)) as { p: number[] };
  assert.deepEqual(cursor.p, [id]);
  f.raw.prepare("UPDATE trades SET status = 'landed', tx_hash = ? WHERE id = ?").run(tx(3), id);
  f.advance(61);
  await f.pass();
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 1);
  assert.equal(f.calls.length, 1);
});

// ── retry, backoff, dead letter, 429 ───────────────────────────────────────

test("a failing sender is retried after 60 s, 5 min, 30 min, 2 h, then dead-lettered after 5 attempts", async () => {
  const f = await setup({ send: () => ({ ok: false, reason: "HTTP 502" }) });
  f.sub("trade_confirmed");
  trade(f, { tx: tx(4) });
  await f.pass();
  let d = f.deliveries()[0]!;
  assert.equal(d.status, "retry");
  assert.equal(d.attempts, 1);
  assert.equal(d.next_attempt_at, f.clock.t + RETRY_BACKOFF_SEC[0]);
  assert.equal(d.last_error_code, "network");

  // Not before it is due.
  f.advance(RETRY_BACKOFF_SEC[0] - 1);
  await f.pass();
  assert.equal(f.calls.length, 1);

  for (let attempt = 2; attempt <= MAX_ATTEMPTS; attempt += 1) {
    f.clock.t = f.deliveries()[0]!.next_attempt_at;
    await f.pass();
    d = f.deliveries()[0]!;
    assert.equal(d.attempts, attempt);
    if (attempt < MAX_ATTEMPTS) {
      assert.equal(d.status, "retry");
      assert.equal(d.next_attempt_at, f.clock.t + RETRY_BACKOFF_SEC[attempt - 1]!);
    }
  }
  assert.equal(d.status, "dead");
  assert.equal(d.last_error_code, "network");
  assert.equal(f.calls.length, MAX_ATTEMPTS);
  f.advance(86_400);
  await f.pass();
  assert.equal(f.calls.length, MAX_ATTEMPTS, "a dead letter is never sent again");
});

test("429: retry_after is honoured for that message and pauses the owner's other queued messages", async () => {
  const f = await setup({ send: (n) => (n === 1 ? { ok: false, reason: "Too Many Requests: retry after 900", retryAfterSec: 900 } : { ok: true }) });
  f.sub("trade_confirmed");
  trade(f, { tx: tx(5) });
  trade(f, { tx: tx(6) });
  const out = await f.pass();
  assert.equal(f.calls.length, 1, "the second message waits in the same pass");
  assert.ok(out.deferred >= 1);
  // Both were queued in the same second: tell them apart by which one was tried.
  const a = f.deliveries().find((d) => d.attempts === 1);
  const b = f.deliveries().find((d) => d.attempts === 0);
  assert.equal(a!.status, "retry");
  assert.equal(a!.last_error_code, "rate_limited");
  assert.equal(a!.next_attempt_at, NOW + 900);
  assert.equal(b!.status, "pending");
  assert.equal(b!.next_attempt_at, NOW + 900, "the whole queue waits out the bot's limit");

  f.advance(300);
  await f.pass();
  assert.equal(f.calls.length, 1, "nothing is sent inside retry_after");
  f.clock.t = NOW + 900;
  await f.pass();
  assert.equal(f.calls.length, 3);
  assert.deepEqual(f.deliveries().map((d) => d.status), ["sent", "sent"]);
});

// ── the owner's switches ───────────────────────────────────────────────────

test("hosted recipient: unlinked or switched-off owners are skipped and the pass never calls send for them", async () => {
  const OWNER_C = "0x00000000000000000000000000000000000000cc";
  const OWNER_D = "0x00000000000000000000000000000000000000dd";
  const OWNER_E = "0x00000000000000000000000000000000000000ee";
  const f = await setup();
  // A: linked, Telegram on, alerts off. B: never linked. C: linked once, then unlinked.
  // D: linked, Telegram never switched on (it defaults off). E: linked, on, but no bot token.
  f.raw.prepare("INSERT INTO tenant_telegram (tenant, link_code, owner_id, linked_at, updated_at) VALUES (?, 'code', ?, 1, 1)").run(OWNER_A, CHAT);
  f.raw.prepare("INSERT INTO tenant_telegram (tenant, link_code, owner_id, linked_at, updated_at) VALUES (?, 'code', NULL, 1, 1)").run(OWNER_C);
  f.raw.prepare("INSERT INTO tenant_telegram (tenant, link_code, owner_id, linked_at, updated_at) VALUES (?, 'code', ?, 1, 1)").run(OWNER_D, CHAT + 3);
  f.raw.prepare("INSERT INTO tenant_telegram (tenant, link_code, owner_id, linked_at, updated_at) VALUES (?, 'code', ?, 1, 1)").run(OWNER_E, CHAT + 4);
  const settings: Record<string, Record<string, unknown>> = {
    [OWNER_A]: { telegramEnabled: true, telegramNotifyEnabled: false, telegramBotToken: TOKEN },
    [OWNER_B]: { telegramEnabled: true, telegramBotToken: TOKEN },
    [OWNER_C]: { telegramEnabled: true, telegramBotToken: TOKEN },
    [OWNER_D]: { telegramBotToken: TOKEN },
    [OWNER_E]: { telegramEnabled: true },
  };
  const recipient = hostedRecipient(f.db, { async get(t) { return settings[t] ?? null; } });
  const subs: Record<string, string> = {};
  for (const owner of [OWNER_A, OWNER_B, OWNER_C, OWNER_D, OWNER_E]) {
    subs[owner] = f.sub("provider_failure", {}, { tenant: owner });
    f.raw.prepare(`INSERT INTO notify_deliveries (id, subscription_id, tenant, dedupe_key, kind, channel, status, attempts, next_attempt_at, payload_json, created_at)
      VALUES (?, ?, ?, ?, 'provider_failure', 'telegram', 'pending', 0, ?, ?, ?)`).run(`ndl_${owner}`, subs[owner], owner, `k:${owner}`, NOW, JSON.stringify({ v: 1, text: "hello" }), NOW);
  }
  const out = await f.pass({ recipient });
  assert.equal(f.calls.length, 0, "no send for an owner who is unlinked or switched off");
  assert.equal(out.skipped, 5);
  const by = Object.fromEntries(f.deliveries().map((d) => [d.subscription_id, d]));
  assert.equal(by[subs[OWNER_A]!]!.last_error_code, "owner_disabled");
  assert.equal(by[subs[OWNER_B]!]!.last_error_code, "no_linked_telegram");
  assert.equal(by[subs[OWNER_C]!]!.last_error_code, "no_linked_telegram");
  assert.equal(by[subs[OWNER_D]!]!.last_error_code, "owner_disabled");
  assert.equal(by[subs[OWNER_E]!]!.last_error_code, "no_linked_telegram");
  for (const d of f.deliveries()) assert.equal(d.status, "skipped");
});

test("hosted recipient: a chat its owner has removed in Settings is sent nothing more, and the log says why; only an old link from inside a group still counts", async () => {
  const OLD = Date.UTC(2026, 8, 29) / 1000, SINCE = Date.UTC(2026, 9, 1) / 1000;
  for (const [name, list, on, linkedAt, want] of [
    ["still allowed", [CHAT], true, SINCE, "sent"],
    ["still allowed, beside others", [CHAT + 9, CHAT], true, SINCE, "sent"],
    ["still allowed, beside a group", [-1001234, CHAT], true, SINCE, "sent"],
    ["removed, and another chat linked since", [CHAT + 9], true, OLD, "chat_removed"],
    ["removed, and no other", [], true, OLD, "chat_removed"],
    ["the list cannot be read", undefined, true, OLD, "chat_removed"],
    ["linked from inside a group while that was possible, which is what was listed", [-1001234], true, OLD, "sent"],
    // A group added beside the owner's own chat does not speak for that chat once it is gone.
    ["linked in private, then removed with a group left on the list", [-1001234], true, SINCE, "chat_removed"],
    ["the same, when nobody knows when it was linked", [-1001234], true, null, "chat_removed"],
    ["an old link, removed, with a private chat and a group left", [CHAT + 9, -1001234], true, OLD, "chat_removed"],
    ["removed, with alerts off as well", [CHAT + 9], false, OLD, "owner_disabled"],
  ] as const) {
    const f = await setup();
    f.raw.prepare("INSERT INTO tenant_telegram (tenant, link_code, owner_id, linked_at, updated_at) VALUES (?, 'code', ?, ?, 1)").run(OWNER_A, CHAT, linkedAt);
    f.sub("trade_confirmed");
    trade(f, { tx: tx(70) });
    const settings = { telegramEnabled: true, telegramNotifyEnabled: on, telegramBotToken: TOKEN, ...(list ? { telegramAllowlist: list } : {}) };
    await f.pass({ recipient: hostedRecipient(f.db, { async get() { return settings; } }) });
    const d = f.deliveries()[0]!;
    assert.equal(want === "sent" ? d.status : d.last_error_code, want, name);
    assert.equal(f.calls.length, want === "sent" ? 1 : 0, name);
  }
  assert.match(DELIVERY_ERROR_TEXT.chat_removed!, /from that same chat/);
});

test("one owner's slow price reads use up their own time, never the time other owners' messages are sent in", async () => {
  const f = await setup({ price: () => new Promise((resolve) => setTimeout(() => resolve(null), 60)) });
  // B asked first, so B's reads come first.
  for (const above of [1, 2, 3]) f.sub("watchlist_price", { token: NVDA.address.toLowerCase(), above }, { tenant: OWNER_B, slug: null, createdAt: NOW - 90_000 });
  const mine = f.sub("trade_confirmed");
  f.raw.prepare(`INSERT INTO notify_deliveries (id, subscription_id, tenant, dedupe_key, kind, channel, status, attempts, next_attempt_at, payload_json, created_at)
    VALUES ('ndl_a', ?, ?, 'k:a', 'trade_confirmed', 'telegram', 'pending', 0, ?, '{"text":"A waits"}', ?)`).run(mine, OWNER_A, NOW - 10, NOW - 60);
  const out = await f.pass({ maxMs: 40 });
  assert.ok(out.warnings.includes("time_budget_reached:evaluate"), "the looking ran out of time");
  assert.deepEqual(f.calls.map((c) => c.text), ["A waits"], "and the sending did not");
});

test("a recipient lookup that fails is an outage: the message waits, it is not skipped or sent", async () => {
  const f = await setup();
  f.sub("trade_confirmed");
  trade(f, { tx: tx(7) });
  const out = await f.pass({ recipient: async () => { throw new Error("settings store down"); } });
  assert.equal(out.deferred, 1);
  assert.equal(f.calls.length, 0);
  assert.equal(f.deliveries()[0]!.status, "pending");
  assert.ok(out.warnings.includes("recipient_unavailable"));
});

test("a queued message of a removed subscription is skipped, never sent", async () => {
  const f = await setup();
  const id = f.sub("trade_confirmed", {}, { status: "deleted" });
  f.raw.prepare(`INSERT INTO notify_deliveries (id, subscription_id, tenant, dedupe_key, kind, channel, status, attempts, next_attempt_at, payload_json, created_at)
    VALUES ('ndl_x', ?, ?, 'k1', 'trade_confirmed', 'telegram', 'pending', 0, ?, '{"text":"x"}', ?)`).run(id, OWNER_A, NOW, NOW);
  await f.pass();
  assert.equal(f.calls.length, 0);
  assert.equal(f.deliveries()[0]!.last_error_code, "unsubscribed");
});

test("a message claimed by a sender that died is written off as interrupted, never sent twice", async () => {
  const f = await setup();
  const id = f.sub("trade_confirmed");
  f.raw.prepare(`INSERT INTO notify_deliveries (id, subscription_id, tenant, dedupe_key, kind, channel, status, attempts, next_attempt_at, payload_json, created_at)
    VALUES ('ndl_y', ?, ?, 'k2', 'trade_confirmed', 'telegram', 'sending', 1, ?, '{"text":"x"}', ?)`).run(id, OWNER_A, NOW - 1, NOW - 700);
  const out = await f.pass();
  assert.equal(out.interrupted, 1);
  assert.equal(f.calls.length, 0);
  assert.deepEqual([f.deliveries()[0]!.status, f.deliveries()[0]!.last_error_code], ["dead", "interrupted"]);
});

// ── authority ──────────────────────────────────────────────────────────────

test("authority comes from the identity tables: a row naming another owner's agent, or tampered params, sends nothing", async () => {
  const f = await setup();
  f.sub("trade_confirmed", {}, { tenant: OWNER_A, slug: SLUG_B });
  f.sub("inactivity", { hours: 1 }, { tenant: OWNER_A });
  f.sub("trade_confirmed", {}, { tenant: OWNER_A, slug: null });
  trade(f, { account: ACCOUNT_B, tx: tx(8) });
  const out = await f.pass();
  assert.equal(out.unresolved, 1);
  assert.equal(out.invalid, 2);
  assert.equal(f.deliveries().length, 0);
  assert.equal(f.calls.length, 0);
});

test("no token or chat id reaches a log line, a stored row or an error code", async () => {
  const f = await setup({ send: () => ({ ok: false, reason: `request failed: https://api.telegram.org/bot${TOKEN}/sendMessage chat ${CHAT}` }) });
  f.sub("trade_confirmed");
  trade(f, { tx: tx(9) });
  await f.pass();
  assert.equal(f.calls[0]!.token, TOKEN, "the token reaches the sender and nothing else");
  const stored = JSON.stringify([
    f.raw.prepare("SELECT * FROM notify_deliveries").all(),
    f.raw.prepare("SELECT * FROM notify_subscriptions").all(),
  ]);
  for (const secret of [TOKEN, "SECRET", String(CHAT)]) {
    assert.ok(!stored.includes(secret), `stored rows contain ${secret}`);
    assert.ok(!f.logs.join("\n").includes(secret), `logs contain ${secret}`);
  }
  assert.equal(f.deliveries()[0]!.last_error_code, "network");
});

// ── kinds ──────────────────────────────────────────────────────────────────

test("risk_halt and provider_failure: a breaker or provider failure at most once per 6 h, event text never forwarded", async () => {
  const f = await setup();
  const windowStart = Math.floor(NOW / ALERT_WINDOW_SEC) * ALERT_WINDOW_SEC;
  f.clock.t = windowStart + 600;
  f.sub("risk_halt", {}, { createdAt: windowStart - 100 });
  f.sub("provider_failure", {}, { createdAt: windowStart - 100 });
  for (const dt of [20, 260, 500]) event(f, "err", "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped", windowStart + dt);
  event(f, "warn", "the market could not be read this tick (3 read(s) failed) — nothing was traded.", windowStart + 30);
  event(f, "err", "brain unreachable: fetch https://brain.internal/?key=hunter2 failed", windowStart + 40);
  event(f, "err", "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped", windowStart + 50, ACCOUNT_B);
  event(f, "warn", "a warn that is neither", windowStart + 60);
  await f.pass();
  const t = texts(f);
  const PROVIDER = /could not be read|decision service/;
  assert.equal(t.filter((x) => /Drawdown breaker tripped/.test(x)).length, 1);
  assert.equal(t.filter((x) => PROVIDER.test(x)).length, 1);
  assert.equal(t.length, 2);
  assert.ok(t.every((x) => /LIVE/.test(x)), "the book is labelled");
  assert.ok(!t.join("\n").includes("hunter2"), "raw event text is never forwarded");

  // Still tripped just past the clock window's edge, but under 6 h since the
  // last alert: quiet. A fixed window alone would have alerted again here.
  f.clock.t = windowStart + ALERT_WINDOW_SEC + 15;
  event(f, "err", "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped", windowStart + ALERT_WINDOW_SEC + 5);
  event(f, "warn", "the market could not be read this tick (1 read(s) failed) — nothing was traded.", windowStart + ALERT_WINDOW_SEC + 6);
  await f.pass();
  assert.equal(texts(f).filter((x) => /Drawdown breaker tripped/.test(x)).length, 1, "at most one breaker alert in 6 h");
  assert.equal(texts(f).filter((x) => PROVIDER.test(x)).length, 1, "at most one provider alert in 6 h");

  // Counted from the message, not from the line it was about: still quiet.
  f.clock.t = windowStart + 500 + ALERT_WINDOW_SEC;
  event(f, "err", "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped", f.clock.t - 1);
  await f.pass();
  assert.equal(texts(f).filter((x) => /Drawdown breaker tripped/.test(x)).length, 1);

  // Six hours after the last one: one more message, not one per tick.
  f.clock.t = windowStart + 600 + ALERT_WINDOW_SEC;
  event(f, "err", "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped", f.clock.t - 60);
  event(f, "err", "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped", f.clock.t - 50);
  event(f, "warn", "the market could not be read this tick (1 read(s) failed) — nothing was traded.", f.clock.t - 40);
  await f.pass();
  assert.equal(texts(f).filter((x) => /Drawdown breaker tripped/.test(x)).length, 2);
  assert.equal(texts(f).filter((x) => PROVIDER.test(x)).length, 2);
});

test("risk_halt: a tripped breaker raises its alert in every wording it has been stored in; its reset raises none", async () => {
  const lines = [
    "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped",
    renderWhy({ code: "breaker-tripped", limitBps: 1_000 }),
    // As older builds wrote them: rows still in the table when a newer build reads it.
    "on-chain drawdown breaker TRIPPED — trading halted at the wall",
    "nothing bought — the book is at least 10% below its peak, the drawdown limit in the signed key, so the breaker refuses buys until it recovers. A wider limit needs a re-sign at /grant. Selling is never blocked by this",
  ];
  for (const line of lines) {
    assert.equal(classifyAlertEvent(line), "breaker", line);
    const f = await setup();
    f.sub("risk_halt");
    event(f, "warn", line, NOW - 5);
    await f.pass();
    assert.equal(texts(f).length, 1, line);
    if (/on-chain/.test(line)) {
      // The tick ends before the strategy and its exits: a sentence that promised sells would be false.
      assert.match(texts(f)[0]!, /Drawdown breaker tripped: the breaker contract you set has stopped your agent's strategy, so it places no trades, its stop-losses and other automatic sells included, until you reset it on the contract\./);
      assert.doesNotMatch(texts(f)[0]!, /never blocked|recovers/);
    } else assert.match(texts(f)[0]!, /Drawdown breaker tripped: the account is down from its best value by at least the loss limit you set, so Merrymen's software refuses buys until it recovers\. Selling is never blocked\./);
    assert.doesNotMatch(texts(f)[0]!, /signed|permission/, "the loss stop is the worker's own count, never the signature's");
  }
  for (const reset of [breakerResetLine(null), breakerResetLine("another reason")]) assert.equal(classifyAlertEvent(reset), null, reset);
});

test("provider_failure: every way the worker writes that a provider failed is heard, and a decision not to act is not one", async () => {
  const says = async (line: string) => {
    const f = await setup();
    f.sub("provider_failure");
    event(f, "warn", line, NOW - 5);
    await f.pass();
    return texts(f);
  };
  for (const [line, kind] of [
    ["the market could not be read this tick (3 read(s) failed) — nothing was traded.", "market"],
    [`Trencher: ${TRENCH_FEED_DOWN_NOTICE}`, "coins"],
    ["brain unreachable: brain returned HTTP 502", "brain"],
    ["brain malformed: response carried no usable decision", "brain"],
    // The service answers, and says that the AI provider behind it did not (services/brain graph.py).
    ["brain refused: provider-unavailable: groq answered HTTP 403: organization restricted", "brain"],
    ["brain refused: output-invalid: missing action", "brain"],
    ["strategist driver failed: 429 Too Many Requests", "model"],
    ["desk: the model could not be reached — fetch failed", "model"],
  ] as const) {
    assert.equal(classifyAlertEvent(line), kind, line);
    const told = await says(line);
    assert.equal(told.length, 1, line);
    assert.ok(told[0]!.includes(PROVIDER_TEXT[kind]), line);
    assert.doesNotMatch(told[0]!, /HTTP|organization|429|fetch failed/, "the raw reason is never forwarded");
  }
  for (const line of ["brain refused: budget: today's reviews are used up", "brain refused: hold: nothing changed", "desk: the model stopped without submitting a view", `Trencher: ${TRENCH_NOTHING_PASSES_NOTICE}`]) {
    assert.equal(classifyAlertEvent(line), null, line);
    assert.deepEqual(await says(line), [], line);
  }
  assert.match(PROVIDER_TEXT.coins, /automatic sells still run/);
});

// ── the kill switch ────────────────────────────────────────────────────────

/** What every kill does to the shared store (the website's, Start over's and Telegram's): the row goes. */
const discard = (f: Fixture, tenant = OWNER_A) => f.raw.prepare("DELETE FROM grants WHERE tenant = ?").run(tenant);
const sign = (f: Fixture, at: number, extra: Record<string, unknown> = {}, tenant = OWNER_A, account = ACCOUNT_A) =>
  f.raw.prepare("INSERT INTO grants (tenant, chain_id, grant_json, sealed_session_key, updated_at) VALUES (?, 4663, ?, 'sealed', ?) ON CONFLICT (tenant) DO UPDATE SET grant_json = excluded.grant_json, updated_at = excluded.updated_at")
    .run(tenant, JSON.stringify({ smartAccount: getAddress(account), ...extra }), at);
const kills = (f: Fixture) => texts(f).filter((x) => /Kill switch/.test(x));

test("risk_halt: a kill is told once, wherever it was used and with no word from the agent, and names the agent it stopped", async () => {
  const f = await setup();
  f.sub("risk_halt");
  await f.pass();
  assert.equal(f.deliveries().length, 0, "the permission is there");

  // The website's kill: the permission goes, the worker is stopped, nothing is written.
  discard(f);
  f.advance(61);
  await f.pass();
  assert.deepEqual(kills(f), ["Shogun · LIVE\nKill switch: this agent's trading permission was discarded, so it has stopped trading. It trades again only after a new permission is signed in Merrymen."]);
  // The worker's own line and Telegram's can come later, and are the same kill.
  event(f, "warn", "Telegram: KILL by chat 4242", f.clock.t);
  event(f, "warn", "KILL SWITCH — grant discarded, session key destroyed; trading halted", f.clock.t);
  for (let i = 0; i < 3; i += 1) { f.advance(61); await f.pass(); }
  assert.equal(f.deliveries().length, 1);

  // Signed again, and killed again: a second kill is a second message.
  sign(f, f.clock.t);
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 1, "signing is not a kill");
  discard(f);
  f.advance(61);
  await f.pass();
  assert.equal(kills(f).length, 2);
});

test("risk_halt: asked for while no permission is stored, it says nothing until one was seen and has gone", async () => {
  const f = await setup();
  discard(f);
  f.sub("risk_halt");
  for (let i = 0; i < 3; i += 1) { await f.pass(); f.advance(61); }
  assert.equal(f.deliveries().length, 0, "that kill was before the alert");
  sign(f, f.clock.t);
  await f.pass();
  discard(f);
  f.advance(61);
  await f.pass();
  assert.equal(kills(f).length, 1);
});

test("risk_halt: a renewal, an expiry and a kill that kept the permission are not kills", async () => {
  const f = await setup();
  f.sub("risk_halt");
  await f.pass();
  // Stopped for its replacement, then signed: the row is rewritten, never deleted.
  sign(f, 1, { expiresAt: 0, replacementStop: { sessionKeyHash: "x", stoppedAt: f.clock.t } });
  f.advance(61);
  await f.pass();
  sign(f, f.clock.t);
  f.advance(61);
  await f.pass();
  f.raw.prepare("UPDATE agents SET expires_at = ? WHERE smart_account = ?").run(f.clock.t - 1, ACCOUNT_A);
  // Asked for from the chat, and refused: the permission is still there.
  event(f, "warn", "Telegram: KILL by chat 4242 kept the grant (disk full) and paused instead", f.clock.t);
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 0);
});

test("risk_halt: two looks at once, and a cursor that was lost, tell a kill once", async () => {
  const f = await setup();
  const id = f.sub("risk_halt");
  await f.pass();
  const before = (f.raw.prepare("SELECT cursor_json AS c FROM notify_subscriptions WHERE id = ?").get(id) as { c: string }).c;
  discard(f);
  f.advance(61);
  await Promise.all([f.pass(), f.pass()]);
  assert.equal(kills(f).length, 1);
  f.raw.prepare("UPDATE notify_subscriptions SET cursor_json = ? WHERE id = ?").run(before, id);
  f.advance(61);
  await f.pass();
  assert.equal(kills(f).length, 1, "found again, it has the same key");
});

// ── a breaker that is over, or trips again ─────────────────────────────────

const ON_CHAIN = "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped";
const HELD_BY_BREAKER = renderWhy({ code: "breaker-tripped", limitBps: 1_000 });
const breakers = (f: Fixture) => texts(f).filter((x) => /Drawdown breaker tripped/.test(x));

test("risk_halt: a trip that was reset before anyone looked is not told, and one that may still stand says when it was reported", async () => {
  for (const [name, lines, want] of [
    ["reset an hour later", [[HELD_BY_BREAKER, 21 * 3600], [breakerResetLine(null), 20 * 3600]], null],
    ["reset for another reason", [[ON_CHAIN, 21 * 3600], [HELD_BY_BREAKER, 21 * 3600 - 5], [breakerResetLine("the market is closed"), 20 * 3600]], null],
    ["written on every tick, and not for hours", [[ON_CHAIN, 21 * 3600], [ON_CHAIN, 20 * 3600]], null],
    ["reset, and tripped again since", [[HELD_BY_BREAKER, 21 * 3600], [breakerResetLine(null), 20 * 3600], [HELD_BY_BREAKER, 3 * 3600]], 3 * 3600],
    ["said once a trip, and no reset since", [[HELD_BY_BREAKER, 21 * 3600]], 21 * 3600],
    ["on every tick, and reset minutes ago", [[ON_CHAIN, 700], [breakerResetLine(null), 300]], null],
    ["on every tick, the last a moment ago", [[ON_CHAIN, 21 * 3600], [ON_CHAIN, 30]], 0],
    ["just now", [[HELD_BY_BREAKER, 120]], 0],
  ] as const) {
    const f = await setup();
    const id = f.sub("risk_halt");
    pausedFor(f, id, 2 * 86_400);
    for (const [line, ago] of lines) event(f, "warn", line, NOW - ago);
    await f.pass();
    const told = breakers(f);
    assert.equal(told.length, want === null ? 0 : 1, name);
    if (want === null) continue;
    if (want === 0) assert.match(told[0]!, lines.at(-1)![0] === ON_CHAIN
      ? /tripped: the breaker contract you set has stopped your agent's strategy.*until you reset it on the contract\./
      : /tripped: the account is down from its best value.*refuses buys until it recovers\. Selling is never blocked\./, name);
    else {
      assert.ok(told[0]!.includes(`tripped, last reported ${utcOf(NOW - want)}: the account was down`), name);
      assert.match(told[0]!, /It may have recovered since\. Selling is never blocked\./, name);
    }
    for (let i = 0; i < 5; i += 1) { f.advance(61); await f.pass(); }
    assert.equal(breakers(f).length, 1, `${name}: and once`);
  }
});

test("risk_halt: a second trip inside the six hours is told when they are over if it still stands, and never if it was reset", async () => {
  for (const resetAgain of [false, true]) {
    const f = await setup();
    f.sub("risk_halt");
    const at = async (h: number, line: string | null) => {
      f.clock.t = NOW + h * 3600;
      if (line) event(f, "warn", line, f.clock.t - 5);
      await f.pass();
    };
    await at(0, HELD_BY_BREAKER);
    assert.equal(breakers(f).length, 1);
    await at(2, breakerResetLine(null));
    // The worker says a trip once. Read here and passed over, it would never
    // come again. (Three hours on is still the clock window of the first.)
    await at(3, HELD_BY_BREAKER);
    assert.equal(breakers(f).length, 1, "at most one in six hours");
    if (resetAgain) await at(3.5, breakerResetLine(null));
    await at(5.9, null);
    assert.equal(breakers(f).length, 1);
    await at(6.01, null);
    assert.equal(breakers(f).length, resetAgain ? 1 : 2);
    if (!resetAgain) assert.ok(breakers(f)[1]!.includes(`last reported ${utcOf(NOW + 3 * 3600 - 5)}`));
    for (const h of [6.1, 8, 13, 30]) await at(h, null);
    assert.equal(breakers(f).length, resetAgain ? 1 : 2, "said once, told once");
  }
});

test("risk_halt: a trip kept for later is let go after a day in which nothing looked", async () => {
  const f = await setup();
  f.sub("risk_halt");
  const at = async (h: number, line: string | null) => {
    f.clock.t = NOW + h * 3600;
    if (line) event(f, "warn", line, f.clock.t - 5);
    await f.pass();
  };
  await at(0, HELD_BY_BREAKER);
  await at(2, breakerResetLine(null));
  await at(3, HELD_BY_BREAKER);
  await at(3 + 72, null);
  assert.equal(breakers(f).length, 1, "three days old, it is no longer news");
});

test("a line written on every tick is judged by that agent's own tick: an hourly one ninety minutes ago may still stand", async () => {
  for (const [tick, want] of [[3_600, 1], [60, 0]] as const) {
    const f = await setup();
    const id = f.sub("risk_halt");
    pausedFor(f, id, 7 * 3600);
    event(f, "err", ON_CHAIN, NOW - 5_400);
    await f.pass({ tickSeconds: async () => tick });
    assert.equal(breakers(f).length, want, `a tick every ${tick} s`);
  }
});

test("provider_failure: one that ended hours ago is not told as now, and one from the last hour says when it was seen", async () => {
  for (const [ago, want] of [[5 * 3600, 0], [2400, 1], [60, 1]] as const) {
    const f = await setup();
    const id = f.sub("provider_failure");
    pausedFor(f, id, 2 * 86_400);
    event(f, "warn", "the market could not be read this tick (1 read(s) failed) — nothing was traded.", NOW - ago);
    await f.pass();
    assert.equal(f.deliveries().length, want, `${ago} s ago`);
    if (want) assert.equal(/Last seen .* UTC; it may be over by now\./.test(texts(f)[0]!), ago > 900, `${ago} s ago`);
  }
});

test("stale_data: a running agent with an old heartbeat alerts once per 6 h; killed or expired agents never do", async () => {
  const f = await setup();
  f.sub("stale_data");
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(NOW - staleAfterSec(60) - 1, ACCOUNT_A);
  await f.pass();
  assert.equal(f.deliveries().length, 1);
  assert.match(texts(f)[0]!, /No heartbeat for \d+ minutes/);
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 1, "once per window");

  f.raw.prepare("UPDATE agents SET status = 'killed' WHERE smart_account = ?").run(ACCOUNT_A);
  f.advance(ALERT_WINDOW_SEC);
  await f.pass();
  assert.equal(f.deliveries().length, 1, "a killed agent is silent by design");

  f.raw.prepare("UPDATE agents SET status = 'armed', expires_at = ? WHERE smart_account = ?").run(f.clock.t - 1, ACCOUNT_A);
  f.advance(ALERT_WINDOW_SEC);
  await f.pass();
  assert.equal(f.deliveries().length, 1, "an expired permission is silent by design");
});

test("stale_data: fresh heartbeats are quiet, and a missing tick reader is a warning, not an alert", async () => {
  const f = await setup();
  f.sub("stale_data");
  await f.pass();
  assert.equal(f.deliveries().length, 0);
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(NOW - 5000, ACCOUNT_A);
  f.advance(61);
  const out = await f.pass({ tickSeconds: undefined });
  assert.equal(f.deliveries().length, 0);
  assert.ok(out.warnings.includes("stale_data_not_evaluated:no_tick_reader"));
});

test("inactivity: one message per window of the requested hours without a live or paper fill", async () => {
  const f = await setup();
  f.sub("inactivity", { hours: 6 }, { createdAt: NOW - 7 * 3600 });
  await f.pass();
  assert.equal(f.deliveries().length, 1);
  assert.match(texts(f)[0]!, /No live or paper fill for 7 hours/);
  f.advance(3600);
  await f.pass();
  assert.equal(f.deliveries().length, 1);
  f.advance(6 * 3600);
  await f.pass();
  assert.equal(f.deliveries().length, 2);
  // A paper fill counts as activity.
  trade(f, { status: "paper", at: f.clock.t - 60 });
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 2);
});

test("summary: live and paper books are separate lines, each labelled, never summed", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 1000, start - 100);
  equity(f, "live", 1100, end - 100);
  equity(f, "paper", 5000, start - 50);
  equity(f, "paper", 4900, end - 50);
  trade(f, { tx: tx(10), op: "0xop1", at: start + 10 });
  trade(f, { tx: tx(11), op: "0xop2", at: start + 20 });
  for (const dt of [30, 40, 50]) trade(f, { status: "paper", at: start + dt });
  await f.pass();
  const [text] = texts(f);
  assert.ok(text, "one summary queued");
  assert.match(text!, /daily summary/);
  const lines = text!.split("\n");
  assert.ok(lines.includes(`LIVE: equity 1100.00 USDG as of ${utcOf(end - 100)} (1000.00 at the start, +100.00). 2 trades landed.`), text);
  assert.ok(lines.includes(`PAPER (practice, no real money): equity 4900.00 USDG as of ${utcOf(end - 50)} (5000.00 at the start, −100.00). 3 paper fills.`), text);
  assert.ok(!/6000/.test(text!), "the two books are never added together");
  assert.equal((JSON.parse(f.deliveries()[0]!.payload_json) as { book: string }).book, "separate");
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 1, "once per period");
});

test("summary: a paper-only agent gets no LIVE line, and the first summary waits for a whole period", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: end + 60 });
  equity(f, "paper", 1000, start + 10);
  equity(f, "paper", 1010, end - 10);
  await f.pass();
  assert.equal(f.deliveries().length, 0, "subscribed after the period ended: nothing until the next one");
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 60 });
  f.advance(61);
  await f.pass();
  const [text] = texts(f);
  assert.match(text!, /^PAPER \(practice, no real money\): equity 1010\.00 USDG/m);
  assert.ok(!/LIVE/.test(text!));
});

// ── price alerts ───────────────────────────────────────────────────────────

test("watchlist_price is only for stock tokens with a Chainlink feed; everything else is unsupported at subscribe time", () => {
  const random = normalizeNotifyParams("watchlist_price", { token: "0x000000000000000000000000000000000000dead", above: 10 });
  assert.equal(random.ok, false);
  assert.equal(!random.ok && random.code, "unsupported");
  const noFeed = normalizeNotifyParams("watchlist_price", { token: NO_FEED.address, above: 10 });
  assert.equal(!noFeed.ok && noFeed.code, "unsupported");
  const ok = normalizeNotifyParams("watchlist_price", { token: NVDA.address, below: 90, above: 110 });
  assert.deepEqual(ok, { ok: true, params: { token: NVDA.address.toLowerCase(), above: 110, below: 90 } });
  assert.equal(normalizeNotifyParams("watchlist_price", { token: NVDA.address }).ok, false);
  assert.equal(normalizeNotifyParams("watchlist_price", { token: NVDA.address, above: 100, below: 100 }).ok, false);
  assert.equal(normalizeNotifyParams("watchlist_price", { token: NVDA.address, above: 100, hours: 6 }).ok, false);
  assert.equal(normalizeNotifyParams("inactivity", { hours: 5 }).ok, false);
  assert.equal(normalizeNotifyParams("inactivity", { hours: 169 }).ok, false);
  assert.equal(normalizeNotifyParams("summary", { period: "month", hour_utc: 1 }).ok, false);
  assert.equal(normalizeNotifyParams("trade_confirmed", { anything: 1 }).ok, false);
  assert.equal(normalizeNotifyParams("nope", {}).ok, false);
});

test("watchlist_price: a crossing alerts once, a price sitting on the line does not flap, and a failed read is never a crossing", async () => {
  let price: number | null = 90;
  let updatedAt = NOW;
  const f = await setup({ price: async () => (price === null ? null : { priceUsd: price, updatedAt }) });
  f.sub("watchlist_price", { token: NVDA.address.toLowerCase(), above: 100 }, { slug: null });
  const step = async (p: number | null, advance = 61) => {
    price = p;
    f.advance(advance);
    updatedAt = f.clock.t;
    await f.pass();
    return f.deliveries().length;
  };
  assert.equal(await step(90, 0), 0);
  assert.equal(await step(101), 1);
  assert.match(texts(f)[0]!, /NVDA is at or above 100 USD: now 101\.00 USD/);
  assert.equal(await step(102), 1);
  assert.equal(await step(99.8), 1, "inside the hysteresis band: still above");
  assert.equal(await step(null), 1, "no price, no alert");
  assert.equal(await step(95), 1);
  assert.equal(await step(101), 1, "re-crossing inside the cooldown is quiet");
  assert.equal(await step(95), 1);
  assert.equal(await step(101, 3700), 2);
  // A dead feed is not a price.
  assert.equal(await step(90), 2);
  updatedAt = 0;
  price = 150;
  f.advance(3700);
  await f.pass();
  assert.equal(f.deliveries().length, 2);
});

test("watchlist_price: a crossing inside the hour after a message is told once the hour is over, if the price is still past the line", async () => {
  /** Prices a minute apart from `at`, and what was sent: [minute, text]. */
  const walk = async (params: NotifyParams, path: ReadonlyArray<readonly [number, number]>, minutes: number) => {
    let price = 95;
    const f = await setup({ price: async () => ({ priceUsd: price, updatedAt: f.clock.t }) });
    f.sub("watchlist_price", { token: NVDA.address.toLowerCase(), ...params }, { slug: null });
    const told: Array<[number, string]> = [];
    for (let m = 0; m <= minutes; m += 1) {
      price = path.filter(([at]) => at <= m).at(-1)?.[1] ?? 95;
      const before = f.calls.length;
      await f.pass();
      for (const c of f.calls.slice(before)) told.push([m, /at or above/.test(c.text) ? "above" : "below"]);
      f.advance(60);
    }
    return told;
  };
  // Up, down, and up again while the hour from the first message runs; then it stays up.
  assert.deepEqual(await walk({ above: 100, below: 90 }, [[1, 101], [2, 89], [3, 102]], 300), [[1, "above"], [2, "below"], [61, "above"]], "the owner's last word is not 'below 90'");
  assert.deepEqual(await walk({ above: 100 }, [[1, 101], [20, 80], [41, 101], [90, 150]], 600), [[1, "above"], [61, "above"]]);
  // Back over the line when the hour ends: there is nothing left to tell.
  assert.deepEqual(await walk({ above: 100 }, [[1, 101], [20, 80], [41, 101], [50, 80]], 300), [[1, "above"]]);
  // And a price that simply stays past the line is told once, however long.
  assert.deepEqual(await walk({ above: 100 }, [[1, 101]], 600), [[1, "above"]]);
});

test("watchlist_price: a price nobody can read is kept account of, so its alert is not called watched", async () => {
  let reading: PriceReading | null = { priceUsd: 90, updatedAt: NOW };
  const f = await setup({ price: async () => reading });
  const id = f.sub("watchlist_price", { token: NVDA.address.toLowerCase(), above: 100 }, { slug: null });
  const row = () => f.raw.prepare("SELECT kind, cursor_json, last_evaluated_at FROM notify_subscriptions WHERE id = ?").get(id) as { kind: string; cursor_json: string | null; last_evaluated_at: number };
  const look = async (r: PriceReading | null, sec = 61) => { reading = r; f.advance(sec); return f.pass(); };
  await f.pass();
  assert.equal(priceUnread(row(), f.clock.t), false);

  // Refused; then a feed that has not moved for over a week. Neither says anything.
  const since = f.clock.t + 61;
  const out = await look(null);
  assert.ok(out.warnings.includes("watchlist_price_unread:NVDA"), "and the operator is told which");
  for (let i = 0; i < 14; i += 1) await look(i % 2 ? null : { priceUsd: 150, updatedAt: NOW - 8 * 86_400 });
  assert.equal(row().last_evaluated_at, f.clock.t, "looked at every minute all the same");
  assert.equal(f.clock.t - since, 14 * 61);
  assert.equal(priceUnread(row(), since + UNCHECKED_AFTER_SEC), false);
  assert.equal(priceUnread(row(), since + UNCHECKED_AFTER_SEC + 1), true);
  assert.equal(priceUnread({ ...row(), kind: "risk_halt" }, since + 86_400), false, "a price alert's own rule");
  assert.equal(f.deliveries().length, 0);

  // Back: judged against the zone it was last in, and watched again.
  await look({ priceUsd: 101, updatedAt: f.clock.t });
  assert.equal(f.deliveries().length, 1);
  assert.equal(priceUnread(row(), f.clock.t + 86_400), false);
});

test("watchlist_price: one Chainlink read per token per pass, and a read that hangs is cut off rather than waited on", async () => {
  let reads = 0;
  const f = await setup({ price: async () => { reads += 1; return { priceUsd: 50, updatedAt: NOW }; } });
  f.sub("watchlist_price", { token: NVDA.address.toLowerCase(), above: 100 }, { slug: null });
  f.sub("watchlist_price", { token: NVDA.address.toLowerCase(), below: 10 }, { slug: null });
  await f.pass();
  assert.equal(reads, 1, "two subscriptions on one token share a read");

  f.advance(61);
  const started = Date.now();
  const out = await f.pass({ price: () => new Promise<never>(() => {}), priceTimeoutMs: 50 });
  assert.ok(Date.now() - started < 2000, "the pass did not wait on the hung read");
  assert.equal(out.error, null);
  assert.equal(out.evaluated, 2);
  assert.equal(f.deliveries().length, 0, "no price is never a crossing");
});

// ── more failure modes ─────────────────────────────────────────────────────

test("stale_data: a heartbeat still missing just after a 6-hour clock boundary does not alert twice", async () => {
  const f = await setup();
  const boundary = (Math.floor(NOW / ALERT_WINDOW_SEC) + 1) * ALERT_WINDOW_SEC;
  f.clock.t = boundary - 60;
  f.sub("stale_data", {}, { createdAt: boundary - 7200 });
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(boundary - 3600, ACCOUNT_A);
  await f.pass();
  assert.equal(f.deliveries().length, 1);
  f.clock.t = boundary + 60;
  await f.pass();
  assert.equal(f.deliveries().length, 1, "two minutes later, across the boundary: still one");
  f.clock.t = boundary - 60 + ALERT_WINDOW_SEC;
  await f.pass();
  assert.equal(f.deliveries().length, 2, "six hours after the last one: the next");
});

test("nothing new is queued once the owner has no connected app allowed to manage alerts; reconnecting resumes them", async () => {
  const f = await setup();
  const id = f.sub("trade_confirmed");
  f.raw.prepare(`INSERT INTO notify_deliveries (id, subscription_id, tenant, dedupe_key, kind, channel, status, attempts, next_attempt_at, payload_json, created_at)
    VALUES ('ndl_q', ?, ?, 'k:q', 'trade_confirmed', 'telegram', 'pending', 0, ?, '{"text":"queued before"}', ?)`).run(id, OWNER_A, NOW, NOW);
  f.raw.prepare("UPDATE mcp_connections SET status = 'revoked' WHERE tenant = ?").run(OWNER_A);
  // Still connected, but not allowed to manage alerts — and a scope that merely contains the name.
  connect(f.raw, OWNER_A, { scopes: "agents:read portfolio:read" });
  connect(f.raw, OWNER_A, { scopes: "agents:read xnotifications:manage" });
  trade(f, { tx: tx(30) });
  const out = await f.pass();
  assert.equal(out.evaluated, 0, "not evaluated without a connection holding notifications:manage");
  assert.deepEqual(f.calls.map((c) => c.text), ["queued before"], "a message queued while connected still goes out");

  connect(f.raw, OWNER_A);
  f.advance(61);
  const back = await f.pass();
  assert.equal(back.queued, 1);
  assert.equal(f.calls.length, 2);
});

test("an owner whose chat cannot be read does not starve other owners' alerts", async () => {
  const f = await setup();
  const subA = f.sub("provider_failure", {}, { tenant: OWNER_A });
  const subB = f.sub("provider_failure", {}, { tenant: OWNER_B, slug: SLUG_B });
  const insert = f.raw.prepare(`INSERT INTO notify_deliveries (id, subscription_id, tenant, dedupe_key, kind, channel, status, attempts, next_attempt_at, payload_json, created_at)
    VALUES (?, ?, ?, ?, 'provider_failure', 'telegram', 'pending', 0, ?, '{"text":"x"}', ?)`);
  for (let i = 0; i < 60; i += 1) insert.run(`ndl_a${i}`, subA, OWNER_A, `k:a${i}`, NOW - 1000 + i, NOW - 1000 + i);
  insert.run("ndl_b", subB, OWNER_B, "k:b", NOW - 10, NOW - 10);
  const recipient = async (t: string): Promise<NotifyRecipient> => {
    if (t === OWNER_A) throw new Error("settings could not be unsealed");
    return { botToken: TOKEN, chatId: CHAT + 1, enabled: true };
  };
  await f.pass({ recipient });
  f.advance(15);
  await f.pass({ recipient });
  assert.deepEqual(f.calls.map((c) => c.chatId), [CHAT + 1], "B's alert went out while A's queue waits");
  const a = f.deliveries().filter((d) => d.subscription_id === subA);
  assert.equal(a.length, 60);
  assert.ok(a.every((d) => d.status === "pending" && d.attempts === 0), "A's messages wait, uncounted");
});

test("an evaluation overtaken by an unsubscribe, or by another pass that re-claimed the row, writes nothing", async () => {
  const f = await setup();
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(NOW - 5000, ACCOUNT_A);
  const id = f.sub("stale_data");
  // The owner unsubscribes while the pass is mid-evaluation (the tick read happens inside it).
  const out = await f.pass({
    tickSeconds: async () => { f.raw.prepare("UPDATE notify_subscriptions SET status = 'deleted' WHERE id = ?").run(id); return 60; },
  });
  assert.equal(f.deliveries().length, 0, "no message for a removed alert");
  assert.ok(out.warnings.includes("evaluation_superseded"));

  const id2 = f.sub("stale_data");
  f.advance(61);
  const out2 = await f.pass({
    tickSeconds: async () => { f.raw.prepare("UPDATE notify_subscriptions SET last_evaluated_at = ? WHERE id = ?").run(f.clock.t + 1, id2); return 60; },
  });
  assert.equal(f.deliveries().length, 0);
  assert.ok(out2.warnings.includes("evaluation_superseded"));
  const row = f.raw.prepare("SELECT cursor_json FROM notify_subscriptions WHERE id = ?").get(id2) as { cursor_json: string | null };
  assert.equal(row.cursor_json, null, "the overtaken pass did not write its cursor");
});

test("a message sent long after it was written says when that was; one sent at once does not", async () => {
  const f = await setup({ send: (n) => (n === 1 ? { ok: false, reason: "HTTP 502" } : { ok: true }) });
  f.sub("provider_failure");
  event(f, "warn", "the market could not be read this tick (3 read(s) failed) — nothing was traded.", NOW - 5);
  await f.pass();
  assert.equal(f.calls.length, 1);
  assert.doesNotMatch(f.calls[0]!.text, /delivered late/);
  // Telegram was down for two hours: the words were fixed when the alert was raised, and read as now.
  f.advance(2 * 3600);
  await f.pass();
  assert.equal(f.calls.length, 2);
  assert.ok(f.calls[1]!.text.startsWith(f.calls[0]!.text), "the alert itself is unchanged");
  assert.ok(f.calls[1]!.text.endsWith(`\nWritten ${utcOf(NOW)} and delivered late: this may have changed since.`), f.calls[1]!.text);

  // A trade is done: it says when, and does not cast doubt on itself.
  const t = await setup({ send: (n) => (n === 1 ? { ok: false, reason: "HTTP 502" } : { ok: true }) });
  t.sub("trade_confirmed");
  trade(t, { tx: tx(71) });
  await t.pass();
  t.advance(2 * 3600);
  await t.pass();
  assert.ok(t.calls[1]!.text.endsWith(`\nWritten ${utcOf(NOW)} and delivered late.`), t.calls[1]!.text);
});

test("a message that could not be sent within a day is dropped as expired, never delivered late", async () => {
  const f = await setup();
  const id = f.sub("trade_confirmed");
  const insert = f.raw.prepare(`INSERT INTO notify_deliveries (id, subscription_id, tenant, dedupe_key, kind, channel, status, attempts, next_attempt_at, payload_json, created_at)
    VALUES (?, ?, ?, ?, 'trade_confirmed', 'telegram', ?, ?, ?, ?, ?)`);
  insert.run("ndl_old", id, OWNER_A, "k:old", "retry", 2, NOW - 10, '{"text":"old"}', NOW - QUEUE_MAX_AGE_SEC - 1);
  insert.run("ndl_new", id, OWNER_A, "k:new", "pending", 0, NOW - 10, '{"text":"new"}', NOW - 60);
  const out = await f.pass();
  assert.equal(out.expired, 1);
  assert.deepEqual(f.calls.map((c) => c.text), ["new"]);
  const old = f.deliveries().find((d) => d.id === "ndl_old")!;
  assert.deepEqual([old.status, old.last_error_code], ["dead", "expired"]);
});

test("trade_confirmed: a landed trade first seen more than a day late is history, not news", async () => {
  const f = await setup();
  f.sub("trade_confirmed", {}, { createdAt: NOW - 30 * 86_400 });
  trade(f, { tx: tx(20), at: NOW - 8 * 86_400 });
  trade(f, { tx: tx(22), at: NOW - 86_400 - 1 });
  trade(f, { tx: tx(21), at: NOW - 60 });
  await f.pass();
  assert.equal(f.calls.length, 1);
  assert.ok(f.calls[0]!.text.includes(tx(21)));
});

// ── after a pause ──────────────────────────────────────────────────────────
//
// The pass was switched off for ten weeks while the agents went on (2026-10-05
// to 2026-12). These are what the first minutes back must and must not say.

/** A subscription last looked at `ago` seconds before now, as a pause leaves it. */
function pausedFor(f: Fixture, id: string, ago: number, cursor: Record<string, unknown> | null = null): void {
  f.raw.prepare("UPDATE notify_subscriptions SET created_at = ?, last_evaluated_at = ?, cursor_json = ? WHERE id = ?")
    .run(NOW - ago - 86_400, NOW - ago, cursor ? JSON.stringify(cursor) : null, id);
}

test("trade_confirmed after a pause: the last day's trades are announced on the first look, past any number of refused orders", async () => {
  const f = await setup();
  const id = f.sub("trade_confirmed");
  const first = trade(f, { tx: tx(40), at: NOW - 30 * 86_400 });
  pausedFor(f, id, 30 * 86_400, { t: first });
  // More real trades than one look reads, all of them old news by now.
  for (let i = 0; i < 150; i += 1) trade(f, { tx: tx(1000 + i), at: NOW - 20 * 86_400 + i * 3600 });
  // Refused orders, one a minute, on both sides of a real trade.
  for (let i = 0; i < 300; i += 1) trade(f, { status: "rejected", at: NOW - 40_000 + i * 60 });
  trade(f, { tx: tx(41), at: NOW - 3 * 86_400 });
  trade(f, { tx: tx(42), at: NOW - 20_000 });
  for (let i = 0; i < 300; i += 1) trade(f, { status: "rejected", at: NOW - 19_000 + i * 60 });
  await f.pass();
  assert.equal(f.calls.length, 1, "one look, one message: nothing older than a day, and no waiting behind the refusals");
  assert.ok(f.calls[0]!.text.includes(tx(42)));
  f.advance(61);
  trade(f, { tx: tx(43), at: f.clock.t - 5 });
  await f.pass();
  assert.equal(f.calls.length, 2, "and the next trade is told the minute it lands");
  assert.ok(f.calls[1]!.text.includes(tx(43)));
});

test("a breaker that stayed tripped through a pause is one message, not one per six hours missed, nor one per page read", async () => {
  const f = await setup();
  const id = f.sub("risk_halt");
  const provider = f.sub("provider_failure");
  for (const s of [id, provider]) pausedFor(f, s, 20 * 86_400);
  // Every minute for two days: more rows than one page holds, over eight windows.
  for (let at = NOW - 2 * 86_400; at < NOW; at += 60) {
    event(f, "err", "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped", at);
    event(f, "warn", "the market could not be read this tick (1 read(s) failed) — nothing was traded.", at);
  }
  await f.pass();
  assert.equal(texts(f).filter((x) => /Drawdown breaker tripped/.test(x)).length, 1);
  assert.equal(texts(f).filter((x) => /could not be read/.test(x)).length, 1);
  for (let i = 0; i < 5; i += 1) {
    f.advance(61);
    await f.pass();
  }
  assert.equal(f.deliveries().length, 2, "the minutes after say nothing more");
  // It is still tripped, and still unread: the lines go on, one a minute.
  for (let i = 0; i < 90; i += 1) {
    f.advance(61);
    event(f, "err", "on-chain drawdown breaker TRIPPED — the strategy places no trades while it stays tripped", f.clock.t - 5);
    event(f, "warn", "the market could not be read this tick (1 read(s) failed) — nothing was traded.", f.clock.t - 5);
    await f.pass();
  }
  assert.equal(f.deliveries().length, 2, "and nor do the next ninety, however old the lines behind the first message were");
});

test("a kill made while nothing was looking is told after a pause of up to a day; after a longer one nobody can say when it was", async () => {
  for (const [away, want] of [[6 * 3600, 1], [20 * 86_400, 0]] as const) {
    const f = await setup();
    const id = f.sub("risk_halt");
    pausedFor(f, id, away, { c: 1 });
    discard(f);
    await f.pass();
    assert.equal(kills(f).length, want, `${away} s away`);
    f.advance(61);
    await f.pass();
    assert.equal(kills(f).length, want);
  }
});

test("stale_data after a pause: an agent that starts again with the pass is never called stopped; one that stays silent is, one threshold later", async () => {
  const f = await setup();
  const a = f.sub("stale_data");
  const b = f.sub("stale_data", {}, { tenant: OWNER_B, slug: SLUG_B });
  // Both were last heard from, and last looked at, 26 days ago.
  for (const s of [a, b]) pausedFor(f, s, 26 * 86_400);
  f.raw.prepare("UPDATE agents SET beat_at = ?").run(NOW - 26 * 86_400);
  await f.pass();
  assert.equal(f.deliveries().length, 0, "the first look back says nothing");
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(NOW + 40, ACCOUNT_A);
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 0, "nor the second: B may still be starting");
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(NOW + staleAfterSec(60), ACCOUNT_A);
  f.clock.t = NOW + staleAfterSec(60) + 1;
  await f.pass();
  assert.deepEqual(f.deliveries().map((d) => d.subscription_id), [b], "B alone, which really is down");
  assert.match(texts(f)[0]!, /No heartbeat for 26 days \(one is expected every 60 s\)/, "in days, not in tens of thousands of minutes");
});

test("stale_data after a pause: an agent already known to be down before it gets the same minutes to come back", async () => {
  const f = await setup();
  const id = f.sub("stale_data");
  // It went quiet, and was reported, five days before the pass itself was switched off.
  pausedFor(f, id, 26 * 86_400, { g: NOW - 31 * 86_400 });
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(NOW - 31 * 86_400, ACCOUNT_A);
  await f.pass();
  assert.equal(f.deliveries().length, 0, "whatever switched the pass on may be starting the agent this minute");
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(NOW + 45, ACCOUNT_A);
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 0);
});

test("stale_data over a restart of the orchestrator: agent and pass stop together, and that is not told as the agent's fault", async () => {
  const f = await setup();
  const id = f.sub("stale_data");
  await f.pass(); // looked at, and healthy: the last beat was 30 s ago
  assert.equal((f.raw.prepare("SELECT last_evaluated_at AS at FROM notify_subscriptions WHERE id = ?").get(id) as { at: number }).at, NOW);
  // Ten minutes down. The pass is back before the agent's first beat.
  f.advance(600);
  await f.pass();
  assert.equal(f.deliveries().length, 0);
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(f.clock.t + 50, ACCOUNT_A);
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 0);

  // And a silence that starts while the pass IS watching is told on time.
  const beat = f.clock.t;
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(beat, ACCOUNT_A);
  while (f.clock.t - beat <= staleAfterSec(60)) {
    f.advance(61);
    await f.pass();
  }
  assert.equal(f.deliveries().length, 1);
  assert.match(texts(f)[0]!, /No heartbeat for \d+ minutes/);
});

test("stale_data over a restart shorter than the heartbeat limit: silence is counted from the new process's start, and a real stop is still told", async () => {
  for (const comesBack of [true, false]) {
    const f = await setup();
    f.sub("stale_data");
    f.raw.prepare("UPDATE agents SET beat_at = ?").run(NOW - 55);
    await f.pass();
    // Down for two minutes: shorter than the limit, so the pass was never "away".
    const back = NOW + 120;
    const agentStarts = back + 170; // its first beat, inside what a start may take
    for (f.clock.t = back; f.clock.t <= back + staleAfterSec(60); f.advance(17)) {
      if (comesBack && f.clock.t >= agentStarts) f.raw.prepare("UPDATE agents SET beat_at = ?").run(f.clock.t);
      await f.pass({ startedAt: back });
      assert.equal(f.deliveries().length, 0, `${f.clock.t - back} s after the restart`);
    }
    f.advance(61);
    if (comesBack) f.raw.prepare("UPDATE agents SET beat_at = ?").run(f.clock.t);
    await f.pass({ startedAt: back });
    assert.equal(f.deliveries().length, comesBack ? 0 : 1);
    if (!comesBack) assert.match(texts(f)[0]!, /No heartbeat for \d+ minutes/, "with its whole length");
  }
});

test("stale_data: an agent signed again after a kill is not called stopped while it starts; one that never starts is, one limit after the signing", async () => {
  const f = await setup();
  f.sub("stale_data");
  await f.pass();
  discard(f);
  // Two days with no permission, the pass looking all the while. The website's
  // kill leaves the agent's row as it was: armed, with its last beat.
  for (let h = 1; h <= 48; h += 1) { f.clock.t = NOW + h * 3600; await f.pass(); }
  const signed = f.clock.t + 10;
  sign(f, signed);
  for (f.clock.t = signed + 5; f.clock.t <= signed + staleAfterSec(60); f.advance(61)) {
    await f.pass();
    assert.equal(f.deliveries().length, 0, `${f.clock.t - signed} s after signing`);
  }
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 1);
  assert.match(texts(f)[0]!, /No heartbeat for 2 days/);
});

test("stale_data: a permission stopped for its renewal gets half an hour to be signed, and then the message says what is missing", async () => {
  const f = await setup();
  f.sub("stale_data");
  await f.pass();
  const stopped = NOW + 60;
  sign(f, 1, { replacementStop: { sessionKeyHash: "x", sessionKeyAddress: "0x1", stoppedAt: stopped } });
  for (f.clock.t = stopped + 61; f.clock.t <= stopped + 1_800; f.advance(61)) {
    await f.pass();
    assert.equal(f.deliveries().length, 0, `${f.clock.t - stopped} s into the renewal`);
  }
  f.advance(61);
  await f.pass();
  assert.equal(f.deliveries().length, 1);
  assert.ok(texts(f)[0]!.includes(`Its old trading permission was stopped ${utcOf(stopped)} so that a new one could replace it, and the new one has not been signed.`));
  assert.doesNotMatch(texts(f)[0]!, /stopped or stuck|No heartbeat/);
});

// ── whose alerts ───────────────────────────────────────────────────────────

test("an owner we hold ourselves is left out of a pass for everybody: no look, no message, and nothing of theirs tidied up", async () => {
  const f = await setup();
  const held = f.sub("stale_data", {}, { tenant: OWNER_B, slug: SLUG_B });
  f.sub("trade_confirmed");
  trade(f, { tx: tx(60) });
  f.raw.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(NOW - 5 * 86_400, ACCOUNT_B);
  f.raw.prepare(`INSERT INTO notify_deliveries (id, subscription_id, tenant, dedupe_key, kind, channel, status, attempts, next_attempt_at, payload_json, created_at)
    VALUES ('ndl_b', ?, ?, 'k:b', 'stale_data', 'telegram', 'pending', 0, ?, '{"text":"B waits"}', ?)`).run(held, OWNER_B, NOW - 10, NOW - 60);
  for (const tenants of [null, new Set([OWNER_A, OWNER_B])]) {
    const out = await f.pass({}, { tenants, except: new Set([OWNER_B]) });
    assert.equal(out.evaluated, 1);
    assert.ok(f.calls.every((c) => c.chatId === CHAT), "only A's bot spoke");
    f.advance(61);
  }
  assert.equal(f.calls.length, 1);
  // Let go again: both are looked at, and what waited is sent.
  await f.pass({}, { tenants: null, except: new Set() });
  assert.ok(f.calls.some((c) => c.chatId === CHAT + 1 && c.text === "B waits"));
});

test("a pass given the owners it may work for reads, sends and tidies up theirs alone, and the others wait untouched", async () => {
  const f = await setup();
  const mine = f.sub("trade_confirmed");
  const theirs = f.sub("trade_confirmed", {}, { tenant: OWNER_B, slug: SLUG_B });
  trade(f, { tx: tx(50) });
  trade(f, { tx: tx(51), account: ACCOUNT_B });
  const row = f.raw.prepare(`INSERT INTO notify_deliveries (id, subscription_id, tenant, dedupe_key, kind, channel, status, attempts, next_attempt_at, payload_json, created_at)
    VALUES (?, ?, ?, ?, 'trade_confirmed', 'telegram', ?, 0, ?, '{"text":"B waits"}', ?)`);
  row.run("ndl_due", theirs, OWNER_B, "k:due", "pending", NOW - 10, NOW - 60);
  row.run("ndl_stuck", theirs, OWNER_B, "k:stuck", "sending", NOW - 10, NOW - 60);
  row.run("ndl_old", theirs, OWNER_B, "k:old", "retry", NOW - 10, NOW - QUEUE_MAX_AGE_SEC - 5);
  const before = f.raw.prepare("SELECT * FROM notify_subscriptions WHERE id = ?").get(theirs);
  const waiting = () => f.raw.prepare("SELECT * FROM notify_deliveries WHERE tenant = ? ORDER BY id").all(OWNER_B);
  const queue = waiting();

  const out = await f.pass({}, { tenants: new Set([OWNER_A]) });
  assert.deepEqual([out.evaluated, out.sent, out.interrupted, out.expired], [1, 1, 0, 0]);
  assert.deepEqual(f.calls.map((c) => c.chatId), [CHAT], "only A's bot spoke");
  assert.deepEqual(f.raw.prepare("SELECT * FROM notify_subscriptions WHERE id = ?").get(theirs), before, "B's alert keeps the time it was last looked at");
  assert.deepEqual(waiting(), queue, "and B's queue is as it was");
  assert.ok(f.deliveries().some((d) => d.subscription_id === mine));

  // B is admitted: the next pass takes them up, and drops what waited too long.
  f.advance(61);
  const next = await f.pass({}, { tenants: new Set([OWNER_A, OWNER_B]) });
  assert.deepEqual([next.interrupted, next.expired], [1, 1]);
  const toB = f.calls.filter((c) => c.chatId === CHAT + 1).map((c) => c.text);
  assert.equal(toB.length, 2);
  assert.ok(toB.includes("B waits") && toB.some((t) => t.includes(tx(51))));
});

test("owners a pass may not work for cannot crowd out the ones it may, however many wait and however long", async () => {
  const f = await setup();
  // Far more than one pass takes, every one of them older than the alert that matters.
  for (let i = 0; i < 120; i += 1) f.sub("provider_failure", {}, { tenant: OWNER_B, slug: SLUG_B, createdAt: NOW - 90_000 });
  f.sub("trade_confirmed");
  trade(f, { tx: tx(52) });
  const out = await f.pass({}, { tenants: new Set([OWNER_A]) });
  assert.equal(out.evaluated, 1);
  assert.equal(f.calls.length, 1);
});

test("no owners is nobody, and everybody is said as null or not at all", async () => {
  const f = await setup();
  f.sub("trade_confirmed");
  f.sub("trade_confirmed", {}, { tenant: OWNER_B, slug: SLUG_B });
  const none = await runNotifyPass({ ...f.db, prepare: () => { throw new Error("a pass for nobody asked the database something"); } }, f.deps, { tenants: new Set() });
  assert.deepEqual([none.evaluated, none.error, none.warnings], [0, null, []]);
  assert.equal((await f.pass({}, { tenants: null })).evaluated, 2);
  f.advance(61);
  assert.equal((await f.pass()).evaluated, 2);
});

test("an alert counts as unwatched only after 15 minutes its owner could have been served in", async () => {
  const f = await setup();
  f.raw.prepare("UPDATE mcp_connections SET updated_at = ? WHERE tenant = ?").run(NOW - 5000, OWNER_A);
  connect(f.raw, OWNER_A, { scopes: "agents:read" });
  assert.equal(await alertsManagedSince(f.db, OWNER_A.toUpperCase().replace("0X", "0x")), NOW - 5000, "whatever case it is asked in; a connection without the scope does not count");
  const since = NOW - 5000;
  const old = { created_at: NOW - 90_000, last_evaluated_at: null };
  assert.equal(alertUnchecked(old, since, NOW), true, "never looked at");
  assert.equal(alertUnchecked({ ...old, last_evaluated_at: NOW - UNCHECKED_AFTER_SEC }, since, NOW), false);
  assert.equal(alertUnchecked({ ...old, last_evaluated_at: NOW - UNCHECKED_AFTER_SEC - 1 }, since, NOW), true);
  assert.equal(alertUnchecked({ created_at: NOW - 60, last_evaluated_at: null }, since, NOW), false, "just made");
  assert.equal(alertUnchecked(old, NOW - 60, NOW), false, "an app that may manage alerts was connected a minute ago");
  assert.equal(alertUnchecked(old, null, NOW), false, "none is: the alerts rest, as the owner was told they would");
  f.raw.prepare("UPDATE mcp_connections SET status = 'revoked' WHERE tenant = ?").run(OWNER_A);
  assert.equal(await alertsManagedSince(f.db, OWNER_A), null);
});

test("summary: only money moved between the two readings is said to be inside the change, and an epoch carry never is", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 1000, start - 100);
  equity(f, "live", 1300, end - 100);
  const flow = f.raw.prepare("INSERT INTO flows (agent_id, direction, amount_usdg, tx_hash, source, at, epoch) VALUES (?, ?, ?, NULL, ?, ?, 1)");
  flow.run(ACCOUNT_A, "in", 999, "chain-log", start - 500); // before the opening reading: already inside it
  flow.run(ACCOUNT_A, "in", 777, "epoch-carry", start + 50); // an opening balance, not a deposit
  flow.run(ACCOUNT_A, "in", 200, "chain-log", start + 100);
  flow.run(ACCOUNT_A, "out", 50, "transfer-intent", start + 200);
  await f.pass();
  const [text] = texts(f);
  assert.ok(text!.split("\n").some((l) => l.startsWith(`LIVE: equity 1300.00 USDG as of ${utcOf(end - 100)} (1000.00 at the start, +300.00). Deposits 200.00 USDG and withdrawals 50.00 USDG are inside that change.`)), text);
});

/**
 * USDG SET ASIDE AS ENERGY IS NOT A WITHDRAWAL.
 *
 * The worker books an energy purchase as an 'out' flow with source
 * 'energy-buy' (capital leaving the trading book), so the change arithmetic
 * already includes it. What changes is the SENTENCE: counted under
 * "withdrawals" it sent an owner looking for money they never took out.
 */
test("summary: energy bought is said apart from withdrawals, and the arithmetic is unchanged", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 1000, start - 100);
  equity(f, "live", 1130, end - 100);
  const flow = f.raw.prepare("INSERT INTO flows (agent_id, direction, amount_usdg, tx_hash, log_index, chain_id, source, at, epoch) VALUES (?, ?, ?, ?, ?, 4663, ?, ?, 1)");
  flow.run(ACCOUNT_A, "in", 200, tx(60), 1, "chain-log", start + 100);
  flow.run(ACCOUNT_A, "out", 50, tx(61), 1, "transfer-intent", start + 200);
  flow.run(ACCOUNT_A, "out", 20, tx(62), 4, "energy-buy", start + 300);
  await f.pass();
  const [text] = texts(f);
  const live = text!.split("\n").find((l) => l.startsWith("LIVE:"))!;
  assert.ok(live.includes("(1000.00 at the start, +130.00)."), live);
  assert.ok(live.includes("Deposits 200.00 USDG and withdrawals 50.00 USDG are inside that change."), live);
  assert.ok(live.includes("So is 20.00 USDG set aside as energy ($MERRYMEN)"), live);
  assert.doesNotMatch(live, /withdrawals 70\.00/, "energy is not counted as a withdrawal");
});

test("summary: an energy purchase alone is said on its own, never as 'withdrawals'", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 1000, start - 100);
  equity(f, "live", 980, end - 100);
  f.raw.prepare("INSERT INTO flows (agent_id, direction, amount_usdg, tx_hash, log_index, chain_id, source, at, epoch) VALUES (?, 'out', 20, ?, 4, 4663, 'energy-buy', ?, 1)")
    .run(ACCOUNT_A, tx(63), start + 300);
  await f.pass();
  const [text] = texts(f);
  const live = text!.split("\n").find((l) => l.startsWith("LIVE:"))!;
  assert.ok(live.includes("Inside that change is 20.00 USDG set aside as energy ($MERRYMEN)"), live);
  assert.doesNotMatch(live, /withdrawals|Deposits/);
  assert.doesNotMatch(live, /price|returns?\b|profit/i);
});

/**
 * A VALUATION TAKEN WHILE FLOW INFERENCE WAS HELD IS NEITHER END OF THE CHANGE.
 *
 * The worker writes it flagged `flows_held` (store.ts): its cash can carry a
 * deposit or a withdrawal the flows table has not booked yet. Measured to it,
 * a top-up still settling was part of the change with no deposit listed
 * beside it — trading, to anybody reading the line. It is still the book's
 * value, so the line states it.
 */
function heldEquity(f: Fixture, mode: string, value: number, at: number, account = ACCOUNT_A): void {
  f.raw.prepare("INSERT INTO equity (agent_id, eth_wei, cash_usdg, vault_usdg, equity_usdg, at, mode, epoch, flows_held) VALUES (?, '0', ?, 0, ?, ?, ?, 1, 1)").run(account, value, value, at, mode);
}

test("summary: a held newest valuation is stated, and the change stops at the last measured one", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 1000, start - 100);
  equity(f, "live", 1100, end - 200);
  heldEquity(f, "live", 1150, end - 100); // a 50 USDG top-up the flows table has not booked yet
  await f.pass();
  const [text] = texts(f);
  const live = text!.split("\n").find((l) => l.startsWith("LIVE:"))!;
  assert.equal(
    live,
    `LIVE: equity 1150.00 USDG as of ${utcOf(end - 100)} (1000.00 at the start, +100.00 by ${utcOf(end - 200)}; valuations after that were taken while a deposit, withdrawal or purchase was still settling and are not measured). 0 trades landed.`,
  );
  assert.doesNotMatch(live, /\+150\.00/, "the owner's own top-up is not part of the change");
});

test("summary: a held valuation is never the opening either, so a deposit booked after it is inside the change", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 1000, start - 100);
  heldEquity(f, "live", 1200, start - 50); // 200 arrived; booked only after the period opened
  f.raw.prepare("INSERT INTO flows (agent_id, direction, amount_usdg, tx_hash, log_index, chain_id, source, at, epoch) VALUES (?, 'in', 200, ?, 0, 4663, 'chain-log', ?, 1)")
    .run(ACCOUNT_A, tx(64), start + 10);
  equity(f, "live", 1300, end - 100);
  await f.pass();
  const live = texts(f)[0]!.split("\n").find((l) => l.startsWith("LIVE:"))!;
  // Opened on the held valuation it read +100 with a 200 deposit inside: a 100 loss that never happened.
  assert.ok(live.includes("(1000.00 at the start, +300.00). Deposits 200.00 USDG and withdrawals 0.00 USDG are inside that change."), live);
});

test("summary: a period valued only while held measures no change, and says why", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 1000, start - 100);
  heldEquity(f, "live", 1050, start + 100);
  heldEquity(f, "live", 1060, end - 100);
  await f.pass();
  const live = texts(f)[0]!.split("\n").find((l) => l.startsWith("LIVE:"))!;
  assert.equal(
    live,
    `LIVE: equity 1060.00 USDG as of ${utcOf(end - 100)} (no change is measured: the valuations after the start were taken while a deposit, withdrawal or purchase was still settling). 0 trades landed.`,
  );
});

test("summary: one on-chain deposit recorded under both spellings of the account is counted once", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 1000, start - 100);
  equity(f, "live", 1100, end - 100);
  const flow = f.raw.prepare("INSERT INTO flows (agent_id, direction, amount_usdg, tx_hash, log_index, chain_id, source, at, epoch) VALUES (?, 'in', 100, ?, 3, 4663, 'chain-log', ?, 1)");
  flow.run(ACCOUNT_A, "0xDEP", start + 100);
  flow.run(getAddress(ACCOUNT_A), "0xdep", start + 100); // the same log, the other spelling
  await f.pass();
  const [text] = texts(f);
  assert.ok(text!.includes("Deposits 100.00 USDG and withdrawals 0.00 USDG are inside that change."), text);
});

// ── honest numbers ─────────────────────────────────────────────────────────

const CHUMP = "0x00000000000000000000000000000000000c0001";
const GOOD = "0x00000000000000000000000000000000000c0002";
const QUOTED = "0x00000000000000000000000000000000000c0003";

test("trade_confirmed: a realised P&L is stated only when its cost and proceeds were both read from receipts", async () => {
  const f = await setup();
  f.sub("trade_confirmed", {}, { createdAt: NOW - 3600 });
  // Before the subscription, so not announced — but in the cost the sells below realised against.
  trade(f, { side: "buy", symbol: "CHUMP", buyToken: CHUMP, qty: "10", cash: 10, basis: "quote", tx: tx(40), op: "0xb1", at: NOW - 7200 });
  trade(f, { side: "buy", symbol: "GOOD", buyToken: GOOD, qty: "10", cash: 10, tx: tx(41), op: "0xb2", at: NOW - 7100 });
  trade(f, { side: "buy", symbol: "QUOTED", buyToken: QUOTED, qty: "5", cash: 6, tx: tx(42), op: "0xb3", at: NOW - 7000 });
  // Receipt-read proceeds against a cost the quote booked: the P&L is an estimate.
  trade(f, { side: "sell", symbol: "CHUMP", sellToken: CHUMP, qty: "10", cash: 14, pnl: 4, tx: tx(43), op: "0xs1", at: NOW - 300 });
  // Both sides read from receipts: a measurement.
  trade(f, { side: "sell", symbol: "GOOD", sellToken: GOOD, qty: "10", cash: 13, pnl: 3, tx: tx(44), op: "0xs2", at: NOW - 290 });
  // Proceeds booked from the quote: an estimated cash leg and no P&L.
  trade(f, { side: "sell", symbol: "QUOTED", sellToken: QUOTED, qty: "5", cash: 7, pnl: 1, basis: "quote", tx: tx(45), op: "0xs3", at: NOW - 280 });
  // No filled amount at all: the order size, said to be one.
  trade(f, { side: "buy", symbol: "NVDA", fill: null, amount: 25, basis: null, tx: tx(46), op: "0xb4", at: NOW - 270 });
  // CHUMP went flat above, so the quote-booked cost is gone: a new receipt round trip is measured.
  trade(f, { side: "buy", symbol: "CHUMP", buyToken: CHUMP, qty: "10", cash: 10, tx: tx(47), op: "0xb5", at: NOW - 260 });
  trade(f, { side: "sell", symbol: "CHUMP", sellToken: CHUMP, qty: "10", cash: 12, pnl: 2, tx: tx(48), op: "0xs4", at: NOW - 250 });
  await f.pass();
  const byTx = (n: number) => f.calls.map((c) => c.text).find((t) => t.includes(tx(n)))!;
  assert.equal(f.calls.length, 6);

  assert.doesNotMatch(byTx(43), /Realised P&L [+−]/, "a P&L against a quote-booked cost is not stated as a result");
  // The replay SAW the quote-booked buy still in the basis, so "estimated" is a shown fact here.
  assert.ok(byTx(43).includes(
    "Sold CHUMP for 14.00 USDG. Realised P&L is not stated: part of the cost it sold against was estimated from the quote, not read from a receipt.\n",
  ), byTx(43));

  assert.match(byTx(44), /Sold GOOD for 13\.00 USDG\. Realised P&L \+3\.00 USDG\./);

  assert.doesNotMatch(byTx(45), /Realised P&L [+−]/);
  assert.ok(byTx(45).includes(
    "Sold QUOTED for about 7.00 USDG (estimated from the quote: the receipt could not be read). Realised P&L is not stated: its proceeds were estimated from the quote, not read from a receipt.\n",
  ), byTx(45));

  assert.match(byTx(46), /Bought NVDA \(order size 25\.00 USDG; the filled amount is not recorded\)\./);
  assert.doesNotMatch(byTx(46), /for 25\.00/, "an order size is never printed as what was paid");

  assert.match(byTx(48), /Sold CHUMP for 12\.00 USDG\. Realised P&L \+2\.00 USDG\./);
});

test("trade_confirmed: an account the ledger spells two ways vouches for no P&L (the replay would see half the tape)", async () => {
  const f = await setup();
  // An account whose checksummed spelling differs from its lowercase one.
  const MIXED = "0x000000000000000000000000000000000000abcd";
  assert.notEqual(getAddress(MIXED), MIXED);
  f.raw.prepare("UPDATE agent_identity SET accounts = ? WHERE tenant = ?").run(JSON.stringify([MIXED]), OWNER_A);
  f.raw.prepare("UPDATE grants SET grant_json = ? WHERE tenant = ?").run(JSON.stringify({ smartAccount: getAddress(MIXED), sessionKey: "never-read" }), OWNER_A);
  f.raw.prepare("UPDATE agents SET smart_account = ? WHERE smart_account = ?").run(MIXED, ACCOUNT_A);
  f.sub("trade_confirmed", {}, { createdAt: NOW - 3600 });
  trade(f, { account: MIXED, side: "buy", symbol: "GOOD", buyToken: GOOD, qty: "10", cash: 10, tx: tx(50), op: "0xb6", at: NOW - 7200 });
  trade(f, { account: MIXED, side: "sell", symbol: "GOOD", sellToken: GOOD, qty: "10", cash: 13, pnl: 3, tx: tx(51), op: "0xs5", at: NOW - 300 });
  await f.pass();
  assert.match(f.calls[0]!.text, /Sold GOOD for 13\.00 USDG\. Realised P&L \+3\.00 USDG\./, "one spelling: the replay reads the whole tape");

  // The same account's rows now also carry its checksummed spelling.
  trade(f, { account: getAddress(MIXED), side: "buy", symbol: "CHUMP", buyToken: CHUMP, qty: "10", cash: 10, tx: tx(52), op: "0xb7", at: NOW - 200 });
  trade(f, { account: MIXED, side: "sell", symbol: "CHUMP", sellToken: CHUMP, qty: "10", cash: 11, pnl: 1, tx: tx(53), op: "0xs6", at: NOW - 100 });
  f.advance(61);
  await f.pass();
  const sell = f.calls.map((c) => c.text).find((t) => t.includes(tx(53)))!;
  // Both sides here ARE receipts: the replay could not run, which is not evidence of an estimate.
  assert.ok(sell.includes(
    "Sold CHUMP for 11.00 USDG. Realised P&L is not stated: it could not be confirmed that both its cost and its proceeds were read from receipts.\n",
  ), sell);
  assert.doesNotMatch(sell, /estimated/);
});

test("trade_confirmed: a cost of unknown provenance is not stated as a P&L, and not called estimated either", async () => {
  const f = await setup();
  f.sub("trade_confirmed", {}, { createdAt: NOW - 3600 });
  // A buy the ledger holds no basis source for: not evidence, but not known to be a quote.
  trade(f, { side: "buy", symbol: "GOOD", buyToken: GOOD, qty: "10", cash: 10, basis: null, tx: tx(54), op: "0xb8", at: NOW - 7200 });
  trade(f, { side: "sell", symbol: "GOOD", sellToken: GOOD, qty: "10", cash: 13, pnl: 3, tx: tx(55), op: "0xs7", at: NOW - 300 });
  await f.pass();
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0]!.text, `Shogun · LIVE\nSold GOOD for 13.00 USDG. ${PNL_NOT_STATED.unconfirmed}\nConfirmed on chain: ${tx(55)}`);
  assert.equal(PNL_NOT_STATED.unconfirmed, "Realised P&L is not stated: it could not be confirmed that both its cost and its proceeds were read from receipts.");
});

test("trade_confirmed announces trades only: a transfer, a vault move, or a redeploy's copy of one (or of an older trade) is not news", async () => {
  const f = await setup();
  f.sub("trade_confirmed", {}, { createdAt: NOW - 3600 });
  // Money moves, not trades.
  trade(f, { kind: "transfer", side: null, fill: null, basis: null, tx: tx(90), at: NOW - 500 });
  trade(f, { kind: "vault-deposit", side: null, fill: null, basis: null, op: "0xd9", decision: "dv", tx: tx(91), at: NOW - 400 });
  // A redeploy re-recorded the deposit as a bare swap (the hash spelled differently): it is still the deposit.
  trade(f, { side: null, fill: null, basis: null, op: "0xD9", tx: tx(91), at: NOW - 100 });
  // A deposit still IN FLIGHT when a redeploy re-recorded it: its own row stays 'submitted',
  // so the landed bare-swap copy is the row that speaks for it — and it is still not a trade.
  trade(f, { kind: "vault-deposit", status: "submitted", side: null, fill: null, basis: null, amount: 50, op: "0xd7", decision: "dv2", tx: null, at: NOW - 300 });
  trade(f, { side: null, fill: null, basis: null, amount: 50, op: "0xD7", tx: tx(96), at: NOW - 95 });
  // A swap from before the subscription, and the redeploy's fresh-looking copy of it.
  trade(f, { side: "buy", op: "0xe1", decision: "de", tx: tx(92), at: NOW - 5000 });
  trade(f, { side: null, fill: null, basis: null, op: "0xE1", tx: tx(92), at: NOW - 90 });
  // Trades: a launchpad curve buy, a swap, and a swap whose fill side was never recorded.
  trade(f, { kind: "curve-trade", side: "buy", symbol: "PONS", op: "0xc9", decision: "dc", tx: tx(93), at: NOW - 80 });
  trade(f, { side: "buy", symbol: "NVDA", cash: 12, op: "0xf8", decision: "df", tx: tx(94), at: NOW - 70 });
  trade(f, { side: null, fill: null, basis: null, amount: 25, op: "0xf9", tx: tx(95), at: NOW - 60 });
  await f.pass();
  assert.deepEqual(f.calls.map((c) => c.text), [
    `Shogun · LIVE\nBought PONS for 10.00 USDG.\nConfirmed on chain: ${tx(93)}`,
    `Shogun · LIVE\nBought NVDA for 12.00 USDG.\nConfirmed on chain: ${tx(94)}`,
    `Shogun · LIVE\nA swap landed (25.00 USDG requested).\nConfirmed on chain: ${tx(95)}`,
  ]);
  assert.equal(f.deliveries().length, 3);
});

test("estimatedCostSells: 'estimated' only where a quote-booked buy is provably still in the basis, even on a cut read", () => {
  const b = (op: string, qty: string | null, source: string | null) => ({ op, side: "buy" as const, token: "0xm", qty, source });
  const s = (op: string, qty: string | null) => ({ op, side: "sell" as const, token: "0xm", qty, source: "receipt" });
  // A quote buy, part sold, then the rest: both sales realised against it.
  assert.deepEqual([...estimatedCostSells([b("q", "10", "quote"), s("s1", "4"), s("s2", "6")])], ["s1", "s2"]);
  // Once the floor reaches zero the coin may have gone flat: the next round trip is not called estimated.
  assert.deepEqual([...estimatedCostSells([b("q", "10", "quote"), s("s1", "10"), b("r", "5", "receipt"), s("s2", "5")])], ["s1"]);
  // Receipt buys on top keep the quote buy in the basis until the holding it proves is sold.
  assert.deepEqual([...estimatedCostSells([b("q", "10", "quote"), b("r", "5", "receipt"), s("s1", "12"), s("s2", "3"), s("s3", "1")])], ["s1", "s2"]);
  // Unknown provenance, or no side, or a sell of unknown size, proves nothing.
  assert.deepEqual([...estimatedCostSells([b("n", "10", null), s("s1", "10")])], []);
  assert.deepEqual([...estimatedCostSells([b("q", "10", "quote"), { op: "x", side: null, token: "0xm", qty: null, source: "receipt" }, s("s1", "1")])], []);
  assert.deepEqual([...estimatedCostSells([b("q", "10", "quote"), s("s1", null), s("s2", "1")])], ["s1"]);
  // A buy of unknown size cannot lower a holding: the proof carries through it.
  assert.deepEqual([...estimatedCostSells([b("q", "10", "quote"), b("u", null, "receipt"), s("s1", "1")])], ["s1"]);
  // Coins are kept apart.
  assert.deepEqual([...estimatedCostSells([b("q", "10", "quote"), { ...s("s1", "1"), token: "0xother" }])], []);
});

test("vouchedSells mirrors the web replay: it vouches for nothing it could not read whole", () => {
  // The same cases as web/src/lib/profile-trades.test.ts, against this copy of the rule.
  const fills = [
    { op: "b", side: "buy" as const, token: "0xm", qty: "10", source: "receipt" },
    { op: "s", side: "sell" as const, token: "0xm", qty: "10", source: "receipt" },
  ];
  assert.deepEqual([...vouchedSells(fills, true)], ["s"]);
  assert.deepEqual([...vouchedSells(fills, false)], [], "a truncated read cannot know what came before its first row");
  assert.deepEqual([...vouchedSells([{ ...fills[0]!, source: null }, fills[1]!], true)], [], "a cost of unknown provenance is not evidence");
  assert.deepEqual([...vouchedSells([{ ...fills[0]!, source: "paper" }, { ...fills[1]!, source: "paper" }], true)], ["s"], "a paper fill is exact");
  assert.deepEqual([...vouchedSells([{ op: "r", side: null, token: "0xm", qty: null, source: "quote" }, fills[1]!], true)], []);
  assert.deepEqual(
    [...vouchedSells([fills[0]!, { op: "s1", side: "sell", token: "0xm", qty: null, source: "quote" }, { ...fills[1]!, op: "s2", qty: "5" }], true)],
    ["s1", "s2"],
  );
  // Flat resets the basis: an estimate bought and fully sold is not under the next round trip.
  assert.deepEqual(
    [...vouchedSells([{ ...fills[0]!, op: "q", source: "quote" }, { ...fills[1]!, op: "s1" }, { ...fills[0]!, op: "b2" }, { ...fills[1]!, op: "s2" }], true)],
    ["s2"],
  );
});

test("inactivity: a transfer or vault move is not a fill, and a redeploy's copy of an old fill is that old fill", async () => {
  const f = await setup();
  f.sub("inactivity", { hours: 6 }, { createdAt: NOW - 30 * 3600 });
  const lastFill = NOW - 10 * 3600;
  trade(f, { side: "buy", op: "0xf1", decision: "d1", tx: tx(60), at: lastFill });
  // The owner moved money out an hour ago, and parked cash in the vault before that.
  trade(f, { kind: "transfer", side: null, fill: null, basis: null, tx: tx(61), at: NOW - 3600 });
  trade(f, { kind: "vault-deposit", side: null, fill: null, basis: null, op: "0xv1", decision: "d2", tx: tx(62), at: NOW - 2 * 3600 });
  // A redeploy re-recorded both as bare swaps stamped at the restart (the hash spelled differently).
  trade(f, { side: null, fill: null, basis: null, op: "0xV1", tx: tx(62), at: NOW - 1800 });
  trade(f, { side: null, fill: null, basis: null, op: "0xF1", tx: tx(60), at: NOW - 1200 });
  await f.pass();
  assert.equal(f.deliveries().length, 1, "ten hours without a fill is past the six asked for");
  assert.ok(texts(f)[0]!.includes(`No live or paper fill for 10 hours (you asked to hear after 6). The last fill was at ${utcOf(lastFill)}.`), texts(f)[0]);
});

test("summary: only fills are counted as trades, one per operation", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 1000, start - 100);
  equity(f, "live", 1000, end - 100);
  trade(f, { op: "0xa1", decision: "d1", tx: tx(70), at: start + 10 });
  trade(f, { op: "0xb1", decision: "d2", tx: tx(71), at: start + 20 });
  // A redeploy's copies: of a fill in the period, and of one from the day before.
  trade(f, { side: null, fill: null, basis: null, op: "0xA1", tx: tx(70), at: start + 500 });
  trade(f, { op: "0xc1", decision: "d3", tx: tx(72), at: start - 3600 });
  trade(f, { side: null, fill: null, basis: null, op: "0xC1", tx: tx(72), at: start + 510 });
  // Money moves, not trades.
  trade(f, { kind: "transfer", side: null, fill: null, basis: null, tx: tx(73), at: start + 40 });
  trade(f, { kind: "vault-deposit", side: null, fill: null, basis: null, op: "0xd1", tx: tx(74), at: start + 50 });
  await f.pass();
  assert.match(texts(f)[0]!, /^LIVE: .* 2 trades landed\.$/m);
});

test("summary: a valuation taken hours before the period ended is stated with its time, never as the close", async () => {
  const f = await setup();
  const { start, end } = summaryPeriod("day", 0, NOW);
  f.sub("summary", { period: "day", hour_utc: 0 }, { createdAt: start - 3600 });
  equity(f, "live", 100, start - 60);
  equity(f, "live", 120, start + 3600); // then the worker stopped valuing
  await f.pass();
  const [text] = texts(f);
  assert.ok(text!.split("\n").includes(
    `LIVE: last valued at ${utcOf(start + 3600)}, 23 hours before the period ended, and not since: equity then 120.00 USDG (100.00 at the start, +20.00 by then). 0 trades landed.`,
  ), text);
  assert.doesNotMatch(text!, /LIVE: equity 120\.00/);
  assert.equal(end - (start + 3600), 23 * 3600);
});

test("plain(): control, format and separator characters a stranger wrote never reach a message", async () => {
  const C = (...cps: number[]) => String.fromCodePoint(...cps);
  // C1 CSI and NEL, the Arabic letter mark, line and paragraph separators, a
  // bidi override and isolate, zero-width space, BOM, soft hyphen, DEL, ESC, tab, newline.
  const dirty = `abc${C(0x9b)}31mX${C(0x85)}Y${C(0x61c)}Z${C(0x2028)}W${C(0x2029)}V${C(0x202e)}U${C(0x2066)}T${C(0x200b)}S${C(0xfeff)}R${C(0xad)}Q${C(0x7f)}P${C(0x1b)}[0m${C(0x9)}O${C(0xa)}N`;
  assert.equal(plain(dirty, 100), "abc31mXYZ W VUTSRQP[0m O N");
  assert.equal(plain(C(0x200e, 0x2067), 10), null, "nothing printable is nothing");
  const cut = plain(C(0x1f600).repeat(20), 16)!;
  assert.equal(Array.from(cut).length, 17, "sixteen code points and the ellipsis");
  assert.doesNotMatch(cut, /\p{Cs}/u, "no half of a surrogate pair at the cut");

  const f = await setup();
  f.raw.prepare("UPDATE agents SET name = ? WHERE smart_account = ?").run(`Sho${C(0x202e)}gun${C(0x9b)}`, ACCOUNT_A);
  f.sub("trade_confirmed");
  trade(f, { symbol: `NV${C(0x85)}DA${C(0x2028)}`, tx: tx(80) });
  await f.pass();
  const text = f.calls[0]!.text;
  assert.match(text, /^Shogun · LIVE\nBought NVDA for 10\.00 USDG\./);
  assert.doesNotMatch(text.replace(/\n/g, ""), /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u);
});

// ── adapters ───────────────────────────────────────────────────────────────

test("telegramSend: 429 retry_after is read from Telegram's description, and the plain text is HTML-escaped", async () => {
  const bodies: string[] = [];
  const reply = (status: number, body: unknown) => ({ ok: status === 200, status, async json() { return body; } });
  let next = reply(429, { ok: false, error_code: 429, description: "Too Many Requests: retry after 17", parameters: { retry_after: 17 } });
  const send = telegramSend({ fetchFn: async (_url, init) => { bodies.push(String(init?.body)); return next; } });
  assert.deepEqual(await send(TOKEN, CHAT, "x"), { ok: false, reason: "Too Many Requests: retry after 17", retryAfterSec: 17 });
  next = reply(200, { ok: true, result: { message_id: 1 } });
  assert.deepEqual(await send(TOKEN, CHAT, "a <b> & c"), { ok: true });
  assert.equal((JSON.parse(bodies[1]!) as { text: string }).text, "a &lt;b&gt; &amp; c");
});

/** Turn the loop until `ready()` holds, bounded by the real clock (only setTimeout is mocked). */
async function waitFor(ready: () => boolean, what: string): Promise<void> {
  const t0 = performance.now();
  while (!ready()) {
    if (performance.now() - t0 > 10_000) assert.fail(`never happened: ${what}`);
    await new Promise((r) => setImmediate(r));
  }
}
function settled<T>(p: Promise<T>): { done: boolean; value?: T } {
  const box: { done: boolean; value?: T } = { done: false };
  void p.then((v) => {
    box.done = true;
    box.value = v;
  });
  return box;
}
const turns = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
};

test("telegramSend: a send that never answers is cut off by call()'s one deadline, and that deadline aborts the request itself", async () => {
  // Through the default transport, the global fetch. telegramSend used to hand
  // fetch a timer of its own in place of call()'s signal, so call() gave up at
  // its deadline while the socket stayed open until the other timer fired.
  const signals: (AbortSignal | undefined)[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = ((_url: string, init?: { signal?: AbortSignal }) => {
    signals.push(init?.signal);
    return new Promise(() => {}); // not even to its signal
  }) as typeof fetch;
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const r = settled(telegramSend()(TOKEN, CHAT, "hello"));
    mock.timers.tick(TG_CALL_TIMEOUT_MS - 1);
    await turns();
    assert.equal(r.done, false, "still inside the bound");
    mock.timers.tick(1);
    await waitFor(() => r.done, "the send gives up");
    assert.deepEqual(r.value, { ok: false, reason: "request failed: timed out" });
    assert.equal(sendErrorCode(r.value!), "network", "filed as a transport failure, retried as one");
    assert.equal(signals.length, 1);
    assert.equal(signals[0]?.aborted, true, "the request that never answered was told to stop at the same moment");
  } finally {
    mock.timers.reset();
    globalThis.fetch = realFetch;
  }
});

test("telegramSend: its timeoutMs is the bound call() keeps, so a longer one is really waited for", async () => {
  const signals: (AbortSignal | undefined)[] = [];
  const deaf: FetchLike = (_url, init) => {
    signals.push(init?.signal);
    return new Promise(() => {});
  };
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const r = settled(telegramSend({ fetchFn: deaf, timeoutMs: 30_000 })(TOKEN, CHAT, "hello"));
    mock.timers.tick(TG_CALL_TIMEOUT_MS);
    await turns();
    assert.equal(r.done, false, "not cut at the default ten seconds");
    assert.equal(signals[0]?.aborted, false);
    mock.timers.tick(30_000 - TG_CALL_TIMEOUT_MS);
    await waitFor(() => r.done, "the send gives up at its own bound");
    assert.deepEqual(r.value, { ok: false, reason: "request failed: timed out" });
    assert.equal(signals[0]?.aborted, true);
  } finally {
    mock.timers.reset();
  }
});

// Compile-time only: the orchestrator's viem client can be handed to the reader as it is.
export function publicClientIsAFeedClient(c: PublicClient): FeedClient {
  return c;
}

test("chainlinkPriceReader: scales by the feed's decimals, and a failed or non-positive read is null, never a price", async () => {
  const fake = (answer: bigint, o: { throws?: boolean } = {}): FeedClient => ({
    async readContract({ address, functionName }) {
      assert.equal(address, NVDA.chainlinkFeed, "reads the token's own feed");
      if (o.throws) throw new Error("rpc down");
      return functionName === "decimals" ? 8 : [1n, answer, 0n, BigInt(NOW - 60), 1n];
    },
  });
  assert.deepEqual(await chainlinkPriceReader(fake(123_45000000n))(NVDA.address), { priceUsd: 123.45, updatedAt: NOW - 60 });
  assert.equal(await chainlinkPriceReader(fake(0n))(NVDA.address), null);
  assert.equal(await chainlinkPriceReader(fake(-5n))(NVDA.address), null);
  assert.equal(await chainlinkPriceReader(fake(1n, { throws: true }))(NVDA.address), null);
  assert.equal(await chainlinkPriceReader(fake(1n))(NO_FEED.address), null, "no feed, no read");
});

test("send errors map to stable codes; the raw reason is never stored", () => {
  assert.equal(sendErrorCode({ reason: "Too Many Requests: retry after 3" }), "rate_limited");
  assert.equal(sendErrorCode({ reason: "x", retryAfterSec: 3 }), "rate_limited");
  assert.equal(sendErrorCode({ reason: "Forbidden: bot was blocked by the user" }), "bot_blocked");
  assert.equal(sendErrorCode({ reason: "Bad Request: chat not found" }), "chat_not_found");
  assert.equal(sendErrorCode({ reason: "Unauthorized" }), "bot_token_rejected");
  assert.equal(sendErrorCode({ reason: "request failed: fetch failed" }), "network");
  assert.equal(sendErrorCode({ reason: "Bad Request: message is too long" }), "send_failed");
});

test("an exhausted time budget stops the pass with a warning, never an exception", async () => {
  const f = await setup();
  f.sub("trade_confirmed");
  trade(f, { tx: tx(12) });
  const out = await f.pass({ maxMs: -1 });
  assert.equal(out.error, null);
  assert.equal(out.evaluated, 0);
  assert.ok(out.warnings.includes("time_budget_reached:evaluate"));
  assert.equal(f.calls.length, 0);
});
