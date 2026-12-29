/**
 * THE PROVING GROUND'S TABLES, in the database web and orchestrator share: its looks, its paper trades, its days, and the
 * coins they speak of by number. Nothing else is read or written here: no trade, balance, grant or setting of anybody.
 *
 *   proving_looks   what the chain said at each look, kept for five hours, every third one for three days
 *   proving_coins   which pool is which number
 *   proving_trades  one row per paper purchase; what becomes of it is filled in once
 *   proving_days    where each way stood at the end of each day: all the page needs
 *
 * ONE LOOK, ONE TRANSACTION. What a look showed, what was bought and sold at it and where that leaves everybody go in
 * together or not at all. A look that is there already turns the whole of it away, so that a second process (a deploy
 * overlaps the old one with the new) can add nothing twice.
 */
import { tablePresent, type Db } from "../db";
import type { DayRow, Fact, Trade } from "./book";
import type { Coin, Look, Seen } from "./market";
import { isWayId } from "./rules";

export const PROVING_DDL = `CREATE TABLE IF NOT EXISTS proving_looks (
  n INTEGER PRIMARY KEY,
  block INTEGER NOT NULL,
  at INTEGER NOT NULL,
  ether REAL NOT NULL,
  gas REAL NOT NULL,
  judged INTEGER NOT NULL,
  choice INTEGER NOT NULL,
  pools TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS proving_coins (
  id INTEGER PRIMARY KEY,
  pool TEXT NOT NULL UNIQUE,
  token TEXT NOT NULL,
  cash_first INTEGER NOT NULL,
  weth INTEGER NOT NULL,
  fee INTEGER NOT NULL,
  part REAL NOT NULL,
  born INTEGER,
  supply REAL
);
CREATE TABLE IF NOT EXISTS proving_trades (
  way TEXT NOT NULL,
  no INTEGER NOT NULL,
  look INTEGER NOT NULL,
  block INTEGER NOT NULL,
  coin INTEGER NOT NULL,
  token TEXT NOT NULL,
  stake REAL NOT NULL,
  paid TEXT NOT NULL,
  could TEXT NOT NULL,
  got TEXT,
  gone INTEGER NOT NULL DEFAULT 0,
  out_look INTEGER,
  out_block INTEGER,
  why TEXT,
  unit REAL,
  gas REAL NOT NULL,
  back TEXT,
  result REAL,
  calc REAL,
  others TEXT,
  PRIMARY KEY (way, no)
);
CREATE TABLE IF NOT EXISTS proving_days (
  way TEXT NOT NULL,
  day INTEGER NOT NULL,
  trades INTEGER NOT NULL,
  open INTEGER NOT NULL,
  stake REAL NOT NULL,
  dollars REAL NOT NULL,
  middle REAL,
  ahead INTEGER,
  low REAL NOT NULL,
  mid REAL NOT NULL,
  high REAL NOT NULL,
  gate TEXT,
  PRIMARY KEY (way, day)
);`;

export const provingTablesThere = (db: Db): Promise<boolean> => tablePresent(db, "proving_days");
export async function makeProvingTables(db: Db): Promise<void> {
  if (!(await provingTablesThere(db))) await db.exec(PROVING_DDL);
}

/** A look as it is kept. `judged`: the ways were asked at it; one that was read later is only looked back to. `choice`: how many coins could have been bought. */
export interface KeptLook extends Omit<Look, "seen"> { judged: boolean; choice: number; pools: string }
export const poolsText = (seen: ReadonlyMap<number, Seen>): string => JSON.stringify([...seen].map(([id, s]) => [id, ...s]));
export const lookOf = (k: KeptLook): Look => ({ n: k.n, block: k.block, at: k.at, ether: k.ether, gas: k.gas, seen: new Map((JSON.parse(k.pools) as [number, ...Seen][]).map(([id, a, b, c, d]) => [id, [a, b, c, d]])) });

/** All that is written at once. */
export interface Batch {
  /** The look the ways were just asked at. */
  look?: KeptLook;
  /** Looks that were read later, only to be looked back to. */
  past?: KeptLook[];
  coins?: Coin[];
  trades?: Trade[];
  facts?: Fact[];
  days?: DayRow[];
  /** Looks before these numbers go: all but the long ones, and the long ones. */
  drop?: { short: number; long: number };
}

/** A look, or a purchase, that somebody else has written already. */
export class AlreadyThere extends Error {}

const LOOK_SQL = `INSERT INTO proving_looks (n, block, at, ether, gas, judged, choice, pools) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (n) DO NOTHING`;
const lookRow = (l: KeptLook) => [l.n, l.block, l.at, l.ether, l.gas, l.judged ? 1 : 0, l.choice, l.pools];

export async function saveBatch(db: Db, b: Batch): Promise<void> {
  checkBatch(b);
  await db.tx(async (tx) => {
    const put = async (sql: string, ...row: unknown[]) => Number((await tx.prepare(sql).run(...row)).changes);
    if (b.look && !(await put(LOOK_SQL, ...lookRow(b.look)))) throw new AlreadyThere(`look ${b.look.n}`);
    for (const l of b.past ?? []) await put(LOOK_SQL, ...lookRow(l));
    for (const c of b.coins ?? []) {
      if (!(await put(`INSERT INTO proving_coins (id, pool, token, cash_first, weth, fee, part, born, supply) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`, c.id, c.pool, c.token, c.cashFirst ? 1 : 0, c.weth ? 1 : 0, c.fee, c.part, c.born, c.supply))) throw new AlreadyThere(`coin ${c.id}`);
    }
    for (const t of b.trades ?? []) {
      if (!(await put(`INSERT INTO proving_trades (way, no, look, block, coin, token, stake, paid, could, gas) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (way, no) DO NOTHING`, t.way, t.no, t.look, t.block, t.coin, t.token, t.stake, t.paid, JSON.stringify(t.could), t.gas))) throw new AlreadyThere(`trade ${t.no} of ${t.way}`);
    }
    // Each fact once: only where nothing stands yet.
    for (const f of b.facts ?? []) {
      const of = `WHERE way = ? AND no = ?`;
      if ("gone" in f) await put(`UPDATE proving_trades SET gone = 1 ${of} AND got IS NULL`, f.way, f.no);
      else if ("got" in f) await put(`UPDATE proving_trades SET got = ? ${of} AND got IS NULL AND gone = 0`, f.got, f.way, f.no);
      else if ("outBlock" in f) await put(`UPDATE proving_trades SET out_look = ?, out_block = ?, why = ?, unit = ?, gas = ? ${of} AND out_look IS NULL`, f.out, f.outBlock, f.why, f.unit, f.gas, f.way, f.no);
      else if ("back" in f) await put(`UPDATE proving_trades SET back = ?, result = ? ${of} AND result IS NULL`, f.back, f.result, f.way, f.no);
      else await put(`UPDATE proving_trades SET calc = ?, others = ? ${of} AND calc IS NULL`, f.calc, JSON.stringify(f.others), f.way, f.no);
    }
    for (const d of b.days ?? []) {
      await put(
        `INSERT INTO proving_days (way, day, trades, open, stake, dollars, middle, ahead, low, mid, high, gate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (way, day) DO UPDATE SET trades = excluded.trades, open = excluded.open, stake = excluded.stake, dollars = excluded.dollars, middle = excluded.middle,
           ahead = excluded.ahead, low = excluded.low, mid = excluded.mid, high = excluded.high, gate = excluded.gate`,
        d.way, d.day, d.trades, d.open, d.stake, d.dollars, d.middle, d.ahead, d.low, d.mid, d.high, d.gate && JSON.stringify(d.gate),
      );
    }
    if (b.drop) await put(`DELETE FROM proving_looks WHERE n < ? OR (n < ? AND n % 3 <> 0)`, b.drop.long, b.drop.short);
  });
}

/** What a process that starts has to know. In pages, so that neither side holds it all at once. */
export type Asked = "coins" | "looks" | "trades" | "ways";
export const PAGE: Record<Asked, number> = { coins: 1_000, looks: 20, trades: 200, ways: 1_000 };
export interface Way { way: string; first: number; last: number }

type Row = Record<string, unknown>;
const num = (x: unknown) => Number(x), maybe = (x: unknown) => (x === null || x === undefined ? null : Number(x)), text = (x: unknown) => (x === null || x === undefined ? null : String(x));

export async function readPage(db: Db, asked: Asked, after: readonly (string | number)[]): Promise<unknown[]> {
  const rows = async (sql: string, ...p: unknown[]) => (await db.prepare(`${sql} LIMIT ${PAGE[asked]}`).all(...p)) as Row[];
  if (asked === "coins") return (await rows(`SELECT * FROM proving_coins WHERE id > ? ORDER BY id`, after[0] ?? 0)).map((r): Coin => ({ id: num(r.id), pool: String(r.pool), token: String(r.token), cashFirst: num(r.cash_first) === 1, weth: num(r.weth) === 1, fee: num(r.fee), part: num(r.part), born: maybe(r.born), supply: maybe(r.supply) }));
  if (asked === "looks") return (await rows(`SELECT * FROM proving_looks WHERE n > ? ORDER BY n`, after[0] ?? 0)).map((r): KeptLook => ({ n: num(r.n), block: num(r.block), at: num(r.at), ether: num(r.ether), gas: num(r.gas), judged: num(r.judged) === 1, choice: num(r.choice), pools: String(r.pools) }));
  if (asked === "ways") return (await rows(`SELECT way, MIN(day) AS first, MAX(day) AS last FROM proving_days WHERE way > ? GROUP BY way ORDER BY way`, after[0] ?? "")).map((r): Way => ({ way: String(r.way), first: num(r.first), last: num(r.last) }));
  return (await rows(`SELECT * FROM proving_trades WHERE way = ? AND no > ? ORDER BY no`, after[0] ?? "", after[1] ?? -1)).map((r): Trade => ({
    way: String(r.way), no: num(r.no), look: num(r.look), block: num(r.block), coin: num(r.coin), token: String(r.token), stake: num(r.stake), paid: String(r.paid), could: JSON.parse(String(r.could)) as number[], got: text(r.got), gone: num(r.gone) === 1,
    out: maybe(r.out_look), outBlock: maybe(r.out_block), why: text(r.why) as Trade["why"], unit: maybe(r.unit), gas: num(r.gas), back: text(r.back), result: maybe(r.result), calc: maybe(r.calc), others: r.others === null || r.others === undefined ? null : (JSON.parse(String(r.others)) as number[]),
  }));
}

/** The rows the page's answer is made of, and the newest look. */
export async function readDays(db: Db): Promise<{ days: DayRow[]; newest: { at: number; choice: number } | null } | null> {
  if (!(await provingTablesThere(db))) return null;
  const days = ((await db.prepare(`SELECT * FROM proving_days ORDER BY way, day`).all()) as Row[]).map((r): DayRow => ({
    way: String(r.way), day: num(r.day), trades: num(r.trades), open: num(r.open), stake: num(r.stake), dollars: num(r.dollars), middle: maybe(r.middle), ahead: maybe(r.ahead), low: num(r.low), mid: num(r.mid), high: num(r.high),
    gate: r.gate === null || r.gate === undefined ? null : (JSON.parse(String(r.gate)) as DayRow["gate"]),
  }));
  const l = (await db.prepare(`SELECT at, choice FROM proving_looks WHERE judged = 1 ORDER BY n DESC LIMIT 1`).get()) as Row | undefined;
  return { days, newest: l ? { at: num(l.at), choice: num(l.choice) } : null };
}

/** THE OTHER SIDE IS A PROCESS OF ITS OWN: what it sends is held to its shape before any of it is written. */
export function checkBatch(b: Batch): void {
  const ok = (yes: boolean, what: string) => { if (!yes) throw new Error(`not a batch of the proving ground: ${what}`); };
  const n = (x: unknown) => typeof x === "number" && Number.isFinite(x), whole = (x: unknown) => Number.isSafeInteger(x), orNull = (x: unknown) => x === null || n(x), list = (x: unknown, most: number) => x === undefined || (Array.isArray(x) && x.length <= most);
  const address = (x: unknown) => typeof x === "string" && /^0x[0-9a-f]{40}$/.test(x), amount = (x: unknown) => typeof x === "string" && /^[0-9]{1,78}$/.test(x), short = (x: unknown, most: number) => typeof x === "string" && x.length <= most;
  ok(!!b && typeof b === "object" && list(b.past, 50) && list(b.coins, 500) && list(b.trades, 50) && list(b.facts, 500) && list(b.days, 1_000), "too long");
  for (const l of [...(b.look ? [b.look] : []), ...(b.past ?? [])]) ok(whole(l.n) && whole(l.block) && whole(l.at) && n(l.ether) && n(l.gas) && whole(l.choice) && short(l.pools, 200_000), "a look");
  for (const c of b.coins ?? []) ok(whole(c.id) && address(c.pool) && address(c.token) && whole(c.fee) && n(c.part) && orNull(c.born) && orNull(c.supply), "a coin");
  for (const t of b.trades ?? []) ok(isWayId(t.way) && whole(t.no) && whole(t.look) && whole(t.block) && whole(t.coin) && address(t.token) && n(t.stake) && amount(t.paid) && n(t.gas) && list(t.could, 2_000) && t.could.every(whole), "a trade");
  for (const f of b.facts ?? []) {
    ok(isWayId(f.way) && whole(f.no), "a fact");
    if ("got" in f) ok(amount(f.got), "what it got");
    else if ("outBlock" in f) ok(whole(f.out) && whole(f.outBlock) && short(f.why, 10) && n(f.unit) && n(f.gas), "a sale");
    else if ("back" in f) ok(amount(f.back) && n(f.result), "what came back");
    else if ("calc" in f) ok(n(f.calc) && list(f.others, 2_000) && f.others.every(n), "a comparison");
    else ok(f.gone === true, "a fact");
  }
  for (const d of b.days ?? []) ok(isWayId(d.way) && whole(d.day) && whole(d.trades) && whole(d.open) && orNull(d.ahead) && [d.stake, d.dollars, d.low, d.mid, d.high].every(n) && orNull(d.middle) && (d.gate === null || typeof d.gate === "object"), "a day");
}
