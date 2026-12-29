/**
 * THE RECORDS' TABLES, in the database web and orchestrator share. Nothing of anybody is in them: no wallet, no agent.
 *
 *   record_lines   the lines, only ever added to; the database itself refuses to change or delete one
 *   record_now     where each record stands after its last line: all the page needs
 *   record_memory  what the program remembers beside them (prices, the 600), written over
 *
 * ONE LINE AFTER THE OTHER. A line goes in when it follows the last one, and not otherwise. So of two processes that write
 * at the same time (a deploy overlaps the old one with the new) one is turned away, ends, and begins again from what is kept.
 */
import { tablePresent, type Db } from "../../db";
import type { Summary } from "./answer";
import { FIRST, misfit, type Row } from "./lines";
import { KEYS, type Key } from "./rules";

const TABLES = `CREATE TABLE IF NOT EXISTS record_now (
  record TEXT NOT NULL,
  number INTEGER NOT NULL,
  n INTEGER NOT NULL,
  hash TEXT NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (record, number)
);
CREATE TABLE IF NOT EXISTS record_memory (
  key TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  body TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS record_lines (
  record TEXT NOT NULL,
  number INTEGER NOT NULL,
  n INTEGER NOT NULL,
  at TEXT NOT NULL,
  kind TEXT NOT NULL,
  line TEXT NOT NULL,
  prev TEXT NOT NULL,
  hash TEXT NOT NULL,
  PRIMARY KEY (record, number, n)
);`;
const NEVER = "a line of a record is never changed or deleted";
const POSTGRES_GUARD = `CREATE OR REPLACE FUNCTION record_lines_stay() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '${NEVER}'; END $$;
DROP TRIGGER IF EXISTS record_lines_stay ON record_lines;
CREATE TRIGGER record_lines_stay BEFORE UPDATE OR DELETE OR TRUNCATE ON record_lines FOR EACH STATEMENT EXECUTE FUNCTION record_lines_stay();`;
const SQLITE_GUARD = ["UPDATE", "DELETE"].map((what) => `CREATE TRIGGER IF NOT EXISTS record_lines_no_${what.toLowerCase()} BEFORE ${what} ON record_lines BEGIN SELECT RAISE(ABORT, '${NEVER}'); END;`).join("\n");

export const recordTablesThere = (db: Db): Promise<boolean> => tablePresent(db, "record_lines");
export async function makeRecordTables(db: Db): Promise<void> {
  if (await recordTablesThere(db)) return;
  const sqlite = await db.prepare("SELECT 1 AS yes FROM sqlite_master LIMIT 1").get().then(() => true, () => false);
  // The tables and their guard come together or not at all.
  await db.tx(async (tx) => { await tx.exec(TABLES); await tx.exec(sqlite ? SQLITE_GUARD : POSTGRES_GUARD); });
}

type Raw = Record<string, unknown>;
const rowOf = (r: Raw): Row => ({ record: String(r.record) as Key, number: Number(r.number), n: Number(r.n), at: String(r.at), kind: String(r.kind), line: String(r.line), prev: String(r.prev), hash: String(r.hash) });

/** Writes one line and where it leaves the record. The same line twice is one line; one that does not follow the last is turned away. */
export async function saveLine(db: Db, row: Row, now: Summary): Promise<void> {
  if (!KEYS.includes(row.record) || !Number.isSafeInteger(row.number) || !Number.isSafeInteger(row.n) || typeof row.line !== "string" || row.line.length > 200_000) throw new Error("not a line of a record");
  await db.tx(async (tx) => {
    const last = (await tx.prepare(`SELECT n, hash FROM record_lines WHERE record = ? AND number = ? ORDER BY n DESC LIMIT 1`).get(row.record, row.number)) as Raw | undefined, before = { n: Number(last?.n ?? 0), hash: String(last?.hash ?? FIRST) };
    if (before.n === row.n && before.hash === row.hash) return;
    const wrong = misfit(row, before);
    if (wrong) throw new Error(wrong);
    await tx.prepare(`INSERT INTO record_lines (record, number, n, at, kind, line, prev, hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(row.record, row.number, row.n, row.at, row.kind, row.line, row.prev, row.hash);
    await tx.prepare(`INSERT INTO record_now (record, number, n, hash, body) VALUES (?, ?, ?, ?, ?) ON CONFLICT (record, number) DO UPDATE SET n = excluded.n, hash = excluded.hash, body = excluded.body`).run(row.record, row.number, row.n, row.hash, JSON.stringify(now));
  });
}
/** Lines of a record in pages, so that neither side holds them all at once. */
export const LINES = 500;
export async function readLines(db: Db, record: Key, number: number, after: number): Promise<Row[]> {
  return ((await db.prepare(`SELECT * FROM record_lines WHERE record = ? AND number = ? AND n > ? ORDER BY n LIMIT ${LINES}`).all(record, number, after)) as Raw[]).map(rowOf);
}

export async function saveMemory(db: Db, key: string, body: string, at: number): Promise<void> {
  if (!/^[a-z0-9-]{1,40}$/.test(key) || typeof body !== "string" || body.length > 30_000_000) throw new Error("not a memory of the records");
  await db.prepare(`INSERT INTO record_memory (key, at, body) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET at = excluded.at, body = excluded.body`).run(key, at, body);
}
export async function readMemory(db: Db, key: string): Promise<string | null> {
  const r = (await db.prepare(`SELECT body FROM record_memory WHERE key = ?`).get(key)) as Raw | undefined;
  return r ? String(r.body) : null;
}

export interface Standing { record: Key; number: number; n: number; hash: string; body: Summary }
/** Where every record stands, and the last sign of life of who keeps them. Null: there are no records here. */
export async function readStanding(db: Db): Promise<{ records: Standing[]; alive: number | null } | null> {
  if (!(await recordTablesThere(db))) return null;
  const rows = (await db.prepare(`SELECT * FROM record_now ORDER BY record, number`).all()) as Raw[], life = (await db.prepare(`SELECT at FROM record_memory WHERE key = 'alive'`).get()) as Raw | undefined;
  return { records: rows.map((r) => ({ record: String(r.record) as Key, number: Number(r.number), n: Number(r.n), hash: String(r.hash), body: JSON.parse(String(r.body)) as Summary })), alive: life ? Number(life.at) : null };
}
