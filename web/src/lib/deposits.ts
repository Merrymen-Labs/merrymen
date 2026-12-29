/**
 * WHICH ADDRESS BELONGS TO WHOM, AND WHAT CAME TO IT. Two tables of the web server's own.
 *
 * An address is made once for one owner, one account of theirs, one kind of network and one wallet that gets back what
 * cannot be turned into dollars. Two tabs that ask at once are given the same one: whoever writes first has made it.
 *
 * A deposit is one request of Relay's, by its id, so one that is read again is that one. Relay says how it goes. That the
 * dollars are HERE it does not say: the receipt on our own chain does, and after that nothing changes the row any more.
 * These rows are what a page shows. The agent's books never read them: they find the transfer on the chain by themselves
 * (worker/src/deposit-scan.ts).
 *
 * What cannot be read THROWS. It is never taken for "no address" or "nothing came".
 */
import { CASH } from "@merrymen/core";
import { NETWORKS, NETWORK_IDS, isNetwork, type DepositNetwork, type DepositRow, type DepositState, type DepositTerms, type NetworkKind } from "./deposit-networks";
import { askRelay, quoteFor, readAddress, readCoins, readDeposits, readPrice, requestsOf, same, type Told } from "./relay-address";
import type { DepositSource } from "./deposit-math";
import { priceRequest } from "./relay-deposit";
import { perRouteLimiter } from "./route-guard";
import { sharedAnswers } from "./shared-answer";
import { smallTable } from "./small-table";

const BOOK = smallTable({
  file: "deposits.sqlite",
  schema: `CREATE TABLE IF NOT EXISTS deposit_addresses (
    tenant TEXT NOT NULL,
    account TEXT NOT NULL,
    kind TEXT NOT NULL,
    refund_to TEXT NOT NULL,
    address TEXT NOT NULL,
    chosen_at INTEGER NOT NULL,
    asked_at INTEGER NOT NULL,
    PRIMARY KEY (tenant, account, kind, refund_to)
  );
  CREATE TABLE IF NOT EXISTS deposits (
    id TEXT PRIMARY KEY,
    tenant TEXT NOT NULL,
    account TEXT NOT NULL,
    state TEXT NOT NULL,
    chain_id INTEGER,
    coin TEXT,
    sum TEXT,
    usd TEXT,
    got TEXT,
    tx_in TEXT,
    tx_out TEXT,
    back_to TEXT NOT NULL,
    first_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS deposits_of ON deposits (tenant, account, first_at);`,
  lock: 1_297_692_173,
});

export interface Whose { tenant: string; account: string }
const low = (w: Whose): [string, string] => [w.tenant.toLowerCase(), w.account.toLowerCase()];
/** EVM addresses have two spellings and are kept in one. */
const kept = (address: string) => (/^0x/i.test(address) ? address.toLowerCase() : address);
interface Address { address: string; refundTo: string }

/** The one that is shown: made for this account, and chosen last. */
export async function addressOf(whose: Whose, kind: NetworkKind): Promise<Address | null> {
  const row = await BOOK.use((db) => db.prepare("SELECT address, refund_to FROM deposit_addresses WHERE tenant = ? AND account = ? AND kind = ? ORDER BY chosen_at DESC LIMIT 1").get(...low(whose), kind)) as { address: string; refund_to: string } | undefined;
  return row ? { address: row.address, refundTo: row.refund_to } : null;
}

/** Relay lets one key ask for 50 quotes and 200 lists of requests a minute. This stays below both, for everybody together. */
const quotes = perRouteLimiter(40), looks = perRouteLimiter(150);
/** Of those quotes so many may be prices for somebody who types a sum: there is always one left for an address. */
const prices = perRouteLimiter(20);
/** What so much ETH or SOL would bring this account, in Relay's own words, less the rest of its answer. Null: nobody could say. */
export async function priceOf(key: string, account: string, source: DepositSource, amount: bigint): Promise<object | null> {
  if (!prices("all").ok || !quotes("all").ok) return null;
  const said = await askRelay(key, "/quote/v3", { ...priceRequest(source, amount, account), indicativeQuote: true }, true) as Record<string, unknown> | null;
  return said && { details: said.details, fees: said.fees, originGas: said.originGas, errorCode: said.errorCode };
}
/** A mistyped return address can be put right, and nobody can have addresses made without end. */
const MOST = 5;

/** The address for this owner and this return address: the one there is, or a new one. Null: Relay gave none, or none that is right. */
export async function makeAddress(key: string, whose: Whose, network: DepositNetwork, refundTo: string, now = Date.now()): Promise<Address | "enough" | null> {
  const [tenant, account] = low(whose), back = kept(refundTo), { kind } = network;
  const choose = () => BOOK.use(async (db) => {
    await db.prepare("UPDATE deposit_addresses SET chosen_at = ? WHERE tenant = ? AND account = ? AND kind = ? AND refund_to = ?").run(now, tenant, account, kind, back);
    return (await db.prepare("SELECT refund_to, address FROM deposit_addresses WHERE tenant = ? AND account = ? AND kind = ?").all(tenant, account, kind)) as { refund_to: string; address: string }[];
  });
  const mine = (rows: { refund_to: string; address: string }[]) => { const row = rows.find((r) => r.refund_to === back); return row ? { address: row.address, refundTo: back } : null; };
  const all = await choose(), have = mine(all);
  if (have) return have;
  if (all.length >= MOST) return "enough";
  if (!quotes("all").ok) return null;
  const want = { network, account: whose.account, refundTo }, address = readAddress(await askRelay(key, "/quote/v3", quoteFor(want, 50)), want);
  if (!address) return null;
  await BOOK.use((db) => db.prepare("INSERT INTO deposit_addresses (tenant, account, kind, refund_to, address, chosen_at, asked_at) VALUES (?, ?, ?, ?, ?, ?, 0) ON CONFLICT DO NOTHING").run(tenant, account, kind, back, kept(address), now));
  return mine(await choose());
}

/** What the chain says one of its transactions brought this account, in millionths of a dollar. Null: nothing, or not there yet. */
export type SeenArrive = (tx: string, account: string, expected: bigint | null) => Promise<bigint | null>;
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
/** One transaction can pay several deposits. Then it is the transfer of the sum that Relay names, or none is claimed to be it. */
export function arrivedIn(receipt: { status: string; logs: readonly { address: string; topics: readonly string[]; data: string }[] }, account: string, expected: bigint | null): bigint | null {
  if (receipt.status !== "success") return null;
  const to = account.slice(2).toLowerCase(), sums = receipt.logs.filter((l) => same(l.address, CASH.USDG) && l.topics.length === 3 && l.topics[0] === TRANSFER && l.topics[2]!.slice(-40).toLowerCase() === to && /^0x[0-9a-fA-F]{64}$/.test(l.data)).map((l) => BigInt(l.data)).filter((n) => n > 0n);
  return sums.length === 1 ? sums[0]! : sums.find((n) => n === expected) ?? null;
}

/** While somebody looks at the address, and otherwise. One question serves every tab, whichever server it comes to. */
export const WATCHED_MS = 14_000, SELDOM_MS = 55_000;
/** Asks Relay what came to this account's addresses, where that was not asked a moment ago, and writes it down. */
export async function follow(key: string, whose: Whose, watched: boolean, seenArrive: SeenArrive, now = Date.now()): Promise<void> {
  const [tenant, account] = low(whose), due = now - (watched ? WATCHED_MS : SELDOM_MS);
  const addresses = await BOOK.use((db) => db.prepare("SELECT address, refund_to FROM deposit_addresses WHERE tenant = ? AND account = ? AND asked_at <= ?").all(tenant, account, due)) as { address: string; refund_to: string }[];
  await Promise.all(addresses.map(async ({ address, refund_to }) => {
    if (!looks("all").ok) return;
    const turn = await BOOK.use((db) => db.prepare("UPDATE deposit_addresses SET asked_at = ? WHERE address = ? AND asked_at <= ?").run(now, address, due));
    if (Number(turn?.changes) !== 1) return;
    const told = readDeposits(await askRelay(key, requestsOf(address)), { address, account });
    if (told?.length) await write(tenant, account, refund_to, told, seenArrive, now);
  }));
}
async function write(tenant: string, account: string, backTo: string, told: Told[], seenArrive: SeenArrive, now: number): Promise<void> {
  const over = new Set((await BOOK.use((db) => db.prepare("SELECT id FROM deposits WHERE tenant = ? AND account = ? AND state = 'here'").all(tenant, account)) as { id: string }[]).map((r) => r.id));
  // Relay's newest comes first; written the other way round, so that ones first seen together keep their order.
  for (const t of told.filter((x) => !over.has(x.id)).reverse()) {
    const got = t.done && t.txOut && /^0x/.test(t.txOut) ? await seenArrive(t.txOut, account, t.out).catch(() => null) : null, state: DepositState = got === null ? t.state : "here";
    await BOOK.use((db) => db.prepare(`INSERT INTO deposits (id, tenant, account, state, chain_id, coin, sum, usd, got, tx_in, tx_out, back_to, first_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET state = excluded.state, chain_id = excluded.chain_id, coin = excluded.coin, sum = excluded.sum, usd = excluded.usd, got = excluded.got, tx_in = excluded.tx_in, tx_out = excluded.tx_out
      WHERE deposits.state <> 'here' AND deposits.tenant = excluded.tenant AND deposits.account = excluded.account`)
      .run(t.id, tenant, account, state, t.chainId, t.coin, t.sum, t.usd === null ? null : String(t.usd), got === null ? null : got.toString(), t.txIn, t.txOut, backTo, Math.min(t.sentMs ?? now, now)));
  }
}

/** What came to this account, the newest first. */
export async function depositsOf(whose: Whose, most = 10): Promise<DepositRow[]> {
  const rows = await BOOK.use((db) => db.prepare("SELECT * FROM deposits WHERE tenant = ? AND account = ? ORDER BY first_at DESC, id LIMIT ?").all(...low(whose), most)) as Record<string, string | number | null>[];
  const word = (v: string | number | null | undefined) => (v === null || v === undefined ? null : String(v)), number = (v: string | number | null | undefined) => (v === null || v === undefined ? null : Number(v));
  return rows.map((r) => ({ id: String(r.id), state: r.state as DepositState, chainId: number(r.chain_id), coin: word(r.coin), sum: word(r.sum), usd: number(r.usd), got: r.got === null || r.got === undefined ? null : Number(r.got) / 1e6, txIn: word(r.tx_in), txOut: word(r.tx_out), backTo: String(r.back_to), atMs: Number(r.first_at) }));
}

/** An account that is nobody's, to ask a price for: a price says nothing about who sends. */
const NOBODY = { evm: "0x000000000000000000000000000000000000dEaD", solana: "7nYB5oUbdFGvZ1nVx4d6cGzJsHkRfqg5EoMNbWYbWfdo" } as const;
const OF_USD = 50, STEPS = [2, 5, 10, 20];
/** Nine tenths of it have to arrive. Relay has no smallest sum of its own: of too little, its cost leaves nothing. */
const WORTH = 0.9;
/** What Relay takes on a network and what it costs, asked once in ten minutes for everybody. The answer names nobody. */
export const termsBy = (key: string) => sharedAnswers<DepositTerms>({
  max: NETWORK_IDS.length, freshMs: 600_000, staleMs: 3_600_000, keepMs: 6 * 3_600_000, waitMs: 6_000, ok: (t) => t.coins !== null && t.comesUsd !== null,
  async read(id) {
    const network = NETWORKS[isNetwork(id) ? id : "base"], want = { network, account: NOBODY.evm, refundTo: NOBODY[network.kind] };
    const price = async (dollars: number) => (quotes("all").ok ? readPrice(await askRelay(key, "/quote/v3", quoteFor(want, dollars, true)), want) : null);
    const [list, whole] = await Promise.all([askRelay(key, "/currencies/v2", { chainIds: [network.chainId], depositAddressOnly: true, limit: 100 }), price(OF_USD)]);
    let least: number | null = null;
    for (const dollars of whole ? STEPS : []) { const part = await price(dollars); if (part && part.comesUsd >= dollars * WORTH) { least = dollars; break; } }
    return { coins: readCoins(list, network), leastUsd: least, ofUsd: OF_USD, comesUsd: whole?.comesUsd ?? null, seconds: whole?.seconds ?? null };
  },
});
