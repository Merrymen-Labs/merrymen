/**
 * THE FLAT PRICE'S LEDGER, in the database web and orchestrator share. Four small tables:
 *
 *   plan_payments     one row per transfer on the chain, by its transaction and log index: read twice, or handed in
 *                     by three people, it is one row. Who paid, how much and when come from the chain's own answer,
 *                     never from whoever reported it.
 *   plan_prices       the prices that stood, each from its moment on, so that a payment is counted at the price it was
 *                     asked for (reckon.ts)
 *   plan_standstills  the stretches in which the house did not run. An operator may add one by hand: days for everybody.
 *   plan_marks        when the house was last alive, and up to which block each address was read
 *
 * NOTHING ELSE IS TOUCHED: no trade, flow, grant, limit or claim is written from here. "Paid until" is stored nowhere.
 * Made by the orchestrator's first pass; the web never makes them, and an absent table is a ledger that cannot be read.
 */
import { tablePresent, translateSchema, type Db } from "../db";
import type { PlanFacts, PlanPayment, PlanPrice, Standstill } from "./reckon";
import { PLAN_CHAIN_ID } from "./settings";

export const PLAN_DDL = `CREATE TABLE IF NOT EXISTS plan_payments (
  chain_id INTEGER NOT NULL,
  tx_hash TEXT NOT NULL,
  log_index INTEGER NOT NULL,
  account TEXT NOT NULL,
  paid_to TEXT NOT NULL,
  amount_raw TEXT NOT NULL,
  block_number INTEGER NOT NULL,
  block_time INTEGER NOT NULL,
  seen_at INTEGER NOT NULL,
  seen_by TEXT NOT NULL,
  PRIMARY KEY (chain_id, tx_hash, log_index)
);
CREATE INDEX IF NOT EXISTS plan_payments_account ON plan_payments (account);
CREATE TABLE IF NOT EXISTS plan_prices (
  from_at INTEGER PRIMARY KEY,
  usd6 TEXT NOT NULL,
  days INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS plan_standstills (
  from_at INTEGER PRIMARY KEY,
  to_at INTEGER NOT NULL,
  why TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS plan_marks (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  at INTEGER NOT NULL
);`;

/** Longer than this without a pass of the fleet is a standstill; shorter is a restart. */
export const STANDSTILL_SEC = 3_600;

/** One transfer to a plan address, as the chain tells it. Addresses and hashes in lowercase. */
export interface ChainPayment {
  txHash: string;
  logIndex: number;
  account: string;
  paidTo: string;
  amountRaw: bigint;
  block: number;
  at: number;
}

export async function makePlanTables(db: Db): Promise<void> {
  if (await planTablesThere(db)) return;
  await db.exec(translateSchema(PLAN_DDL));
}
export const planTablesThere = (db: Db): Promise<boolean> => tablePresent(db, "plan_marks");

/** Book them. One that is there already is left as it is; the answer is how many are new. */
export async function bookPayments(db: Db, payments: readonly ChainPayment[], by: "scan" | "page", now: number): Promise<number> {
  let fresh = 0;
  for (const p of payments) {
    const r = await db.prepare(
      `INSERT INTO plan_payments (chain_id, tx_hash, log_index, account, paid_to, amount_raw, block_number, block_time, seen_at, seen_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (chain_id, tx_hash, log_index) DO NOTHING`,
    ).run(PLAN_CHAIN_ID, p.txHash.toLowerCase(), p.logIndex, p.account.toLowerCase(), p.paidTo.toLowerCase(), p.amountRaw.toString(), p.block, p.at, now, by);
    fresh += Number(r.changes);
  }
  return fresh;
}

/** The price as it stands now, noted when it differs from the last one. */
export async function notePrice(db: Db, price: { usd6: bigint; days: number }, now: number): Promise<boolean> {
  const last = await db.prepare(`SELECT usd6, days FROM plan_prices ORDER BY from_at DESC LIMIT 1`).get() as { usd6: string; days: number } | undefined;
  if (last && BigInt(last.usd6) === price.usd6 && Number(last.days) === price.days) return false;
  await db.prepare(`INSERT INTO plan_prices (from_at, usd6, days) VALUES (?, ?, ?) ON CONFLICT (from_at) DO NOTHING`).run(now, price.usd6.toString(), price.days);
  return true;
}

export async function markOf(db: Db, name: string): Promise<{ value: string; at: number } | null> {
  const r = await db.prepare(`SELECT value, at FROM plan_marks WHERE name = ?`).get(name) as { value: string; at: number } | undefined;
  return r ? { value: String(r.value), at: Number(r.at) } : null;
}

/** Never backwards: of two orchestrators during a deploy the slower one does not undo the other's. */
export async function setMark(db: Db, name: string, value: string, at: number): Promise<void> {
  await db.prepare(
    `INSERT INTO plan_marks (name, value, at) VALUES (?, ?, ?)
     ON CONFLICT (name) DO UPDATE SET value = excluded.value, at = excluded.at WHERE plan_marks.at <= excluded.at`,
  ).run(name, value, at);
}

/** THE HOUSE RUNS. Said by each pass of a fleet that is not halted; after a silence longer than STANDSTILL_SEC that silence is written down. */
export async function noteAlive(db: Db, now: number): Promise<Standstill | null> {
  return db.tx(async (tx) => {
    const last = await markOf(tx, "alive");
    const gap = last && now - last.at > STANDSTILL_SEC ? { from: last.at, to: now } : null;
    if (gap) await tx.prepare(`INSERT INTO plan_standstills (from_at, to_at, why) VALUES (?, ?, 'the fleet did not run') ON CONFLICT (from_at) DO NOTHING`).run(gap.from, gap.to);
    await setMark(tx, "alive", "", now);
    return gap;
  });
}

export async function readPrices(db: Db): Promise<PlanPrice[]> {
  const rows = await db.prepare(`SELECT from_at, usd6, days FROM plan_prices ORDER BY from_at`).all() as { from_at: number; usd6: string; days: number }[];
  return rows.map((r) => ({ from: Number(r.from_at), usd6: BigInt(r.usd6), days: Number(r.days) }));
}

/** The standstills that are over, and the one that is going on now, if the house has been silent. */
export async function readStandstills(db: Db, now: number): Promise<Standstill[]> {
  const rows = await db.prepare(`SELECT from_at, to_at FROM plan_standstills ORDER BY from_at`).all() as { from_at: number; to_at: number }[];
  const all = rows.map((r) => ({ from: Number(r.from_at), to: Number(r.to_at) }));
  const alive = await markOf(db, "alive");
  if (alive && now - alive.at > STANDSTILL_SEC) all.push({ from: alive.at, to: now });
  return all;
}

interface Account { account: string; owner: string; since: number }

/** Whose account is whose: every account a login has ever had, its Perps wallet too. `owner` null reads them all. */
async function accountsOf(db: Db, owner: string | null): Promise<Account[]> {
  const out: Account[] = [];
  const read = async (table: string, sql: string) => {
    if (!(await tablePresent(db, table))) return;
    const rows = await (owner === null ? db.prepare(sql).all() : db.prepare(`${sql} WHERE owner = ?`).all(owner.toLowerCase())) as { account: string; owner: string; since: number }[];
    for (const r of rows) out.push({ account: String(r.account), owner: String(r.owner), since: Number(r.since) });
  };
  await read("agent_account", `SELECT account, owner, since FROM (SELECT LOWER(smart_account) AS account, LOWER(tenant) AS owner, claimed_at AS since FROM agent_account) a`);
  await read("perps_wallets", `SELECT account, owner, since FROM (SELECT LOWER(smart_account) AS account, LOWER(owner) AS owner, first_seen_at AS since FROM perps_wallets) p`);
  return out;
}

/** The first real buy of each of these accounts. One that was found once never changes, so `known` spares the question. */
async function firstBuys(db: Db, accounts: readonly string[], known: Map<string, number>): Promise<Map<string, number>> {
  const ask = accounts.filter((a) => !known.has(a));
  for (let i = 0; i < ask.length; i += 200) {
    const some = ask.slice(i, i + 200);
    const rows = await db.prepare(
      `SELECT LOWER(agent_id) AS account, MIN(created_at) AS at FROM trades
        WHERE LOWER(agent_id) IN (${some.map(() => "?").join(", ")}) AND status = 'landed' AND fill_side = 'buy' GROUP BY LOWER(agent_id)`,
    ).all(...some) as { account: string; at: number }[];
    for (const r of rows) known.set(String(r.account), Number(r.at));
  }
  return known;
}

export interface OwnersFacts extends PlanFacts { owner: string; accounts: string[]; last: { txHash: string; at: number; usd6: bigint } | null }

/**
 * WHAT IS KNOWN ABOUT ONE OWNER, or about all of them. An owner's payments are those that came from any account they
 * ever had, or from their own wallet: a new account after starting over does not lose what was paid, and does not
 * begin a second free week.
 */
export async function planFacts(db: Db, owner: string | null, known: Map<string, number> = new Map()): Promise<OwnersFacts[]> {
  const by = new Map<string, OwnersFacts>();
  const make = (o: string): OwnersFacts => {
    let f = by.get(o);
    if (!f) by.set(o, (f = { owner: o, accounts: [], firstBuyAt: null, knownSince: null, payments: [], last: null }));
    return f;
  };
  if (owner !== null) make(owner.toLowerCase());
  const whose = new Map<string, string>();
  for (const a of await accountsOf(db, owner)) {
    const f = make(a.owner);
    if (!f.accounts.includes(a.account)) f.accounts.push(a.account);
    whose.set(a.account, a.owner);
    if (a.since > 0) f.knownSince = f.knownSince === null ? a.since : Math.min(f.knownSince, a.since);
  }
  const buys = await firstBuys(db, [...whose.keys()], known);
  for (const f of by.values()) {
    whose.set(f.owner, f.owner);
    for (const a of f.accounts) {
      const at = buys.get(a);
      if (at !== undefined) f.firstBuyAt = f.firstBuyAt === null ? at : Math.min(f.firstBuyAt, at);
    }
  }
  const payers = [...whose.keys()];
  const rows = (owner === null
    ? await db.prepare(`SELECT account, tx_hash, log_index, amount_raw, block_number, block_time FROM plan_payments WHERE chain_id = ? ORDER BY block_time, block_number, log_index`).all(PLAN_CHAIN_ID)
    : await db.prepare(`SELECT account, tx_hash, log_index, amount_raw, block_number, block_time FROM plan_payments WHERE chain_id = ? AND account IN (${payers.map(() => "?").join(", ")}) ORDER BY block_time, block_number, log_index`).all(PLAN_CHAIN_ID, ...payers)
  ) as { account: string; tx_hash: string; log_index: number; amount_raw: string; block_number: number; block_time: number }[];
  for (const r of rows) {
    const f = by.get(whose.get(String(r.account)) ?? "");
    if (!f) continue;
    const p: PlanPayment = { at: Number(r.block_time), block: Number(r.block_number), logIndex: Number(r.log_index), usd6: BigInt(r.amount_raw) };
    (f.payments as PlanPayment[]).push(p);
    f.last = { txHash: String(r.tx_hash), at: p.at, usd6: p.usd6 };
  }
  return [...by.values()];
}

/** What came in since a moment, whoever sent it: how many payments, how much, and how much of it from nobody the house knows. */
export async function paidSince(db: Db, from: number): Promise<{ account: string; usd6: bigint }[]> {
  const rows = await db.prepare(`SELECT account, amount_raw FROM plan_payments WHERE chain_id = ? AND block_time >= ?`).all(PLAN_CHAIN_ID, from) as { account: string; amount_raw: string }[];
  return rows.map((r) => ({ account: String(r.account), usd6: BigInt(r.amount_raw) }));
}
