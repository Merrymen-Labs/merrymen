/** Final, operator-approved checkpoint of stopped homes through the EXISTING mirror. */
import { lstatSync } from "node:fs";
import path from "node:path";
import type { Db } from "./db";
import { MIRROR_STATE_DDL, mirrorTenant, openChildLedger, type MirrorReport } from "./ledger-mirror";
import { readMemoryRoster, type MemoryBackup } from "./memory-safeguard";
import { acquireTenantLease, type TenantLease } from "./tenant-lease";
import { ensureTgGroupsSchema, forgetStoredTgGroups, publishTgGroups } from "./tg-groups-ferry";
import { openSecret } from "./store-crypto";
import { parseTgGroupsState } from "./telegram/tg-groups/store";

const refuse = () => new Error("Final checkpoint refused; retain the old deployment and review source, lease, held book, pending operation or mirror failure.");
const silent = () => {};
function groupContent(tenant: string, sealed: string, dek: Buffer): string {
  const header = `tg-groups/v1 ${tenant}\n`, text = openSecret(sealed, dek);
  if (!text.startsWith(header)) throw refuse();
  const state = parseTgGroupsState(JSON.parse(text.slice(header.length)) as unknown);
  const sort = (x: unknown): unknown => Array.isArray(x) ? x.map(sort) : x !== null && typeof x === "object"
    ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, sort(v)])) : x;
  return JSON.stringify(sort(state));
}
function present(file: string): boolean {
  try { lstatSync(file); return true; }
  catch (e) { if ((e as { code?: unknown }).code === "ENOENT") return false; throw refuse(); }
}
/** The tables the copy moves a cursor through, each with the column that dates a row and that nothing rewrites. */
const CURSORED = [["events", "created_at"], ["posts", "created_at"], ["trades", "created_at"],
  ["equity", "at"], ["flows", "at"], ["fee_accruals", "at"]] as const;

/**
 * THE BOOK ANSWERED, AND IT IS NOT THE ONE THE CURSORS POINT INTO. Never a
 * read that failed: that one says nothing about the book, and asking again may.
 */
export class LedgerNotContinuous extends Error {
  constructor() { super(refuse().message); this.name = "LedgerNotContinuous"; }
}

/** The last row copied from one table: its id in the book, and when the book says it was written. */
export interface CopyWitness { table: string; id: number; stamp: string }

/** Cold/rebuilt sources must be diagnosed BEFORE advancing any cursor. Returns the rows that vouched for the book. */
export async function assertLedgerSourceContinuity(child: Db, shared: Db, tenant: string): Promise<CopyWitness[]> {
  const witnesses: CopyWitness[] = [];
  for (const [table, stamp] of CURSORED) {
    const mark = await shared.prepare("SELECT last_id, last_stamp FROM mirror_state WHERE tenant = ? AND table_name = ?")
      .get(tenant, table) as { last_id?: unknown; last_stamp?: unknown } | undefined;
    if (!mark || String(mark.last_id) === "0") continue;
    if (!/^\d+$/.test(String(mark.last_id)) || !Number.isSafeInteger(Number(mark.last_id)) || mark.last_stamp === null || mark.last_stamp === undefined) throw new LedgerNotContinuous();
    const row = await child.prepare(`SELECT ${stamp} AS source_stamp FROM ${table} WHERE id = ?`).get(Number(mark.last_id)) as { source_stamp?: unknown } | undefined;
    if (!row || String(row.source_stamp) !== String(mark.last_stamp)) throw new LedgerNotContinuous();
    witnesses.push({ table, id: Number(mark.last_id), stamp: String(row.source_stamp) });
  }
  return witnesses;
}

/**
 * WHAT A COPY WRITES DOWN BEFORE ITS FIRST ROW, so that one cut off half way
 * can be judged by whoever finds it: the file it reads (its inode; the device
 * number changes when a volume is attached to another host) and the rows that
 * vouched for the book a moment ago.
 */
export function pendingCopyRecord(book: string, witnesses: readonly CopyWitness[]): string {
  return JSON.stringify({ version: 2, state: "pending-mirror", book, witnesses: witnesses.map((w) => [w.table, w.id, w.stamp]) });
}

/** The record above, read back whole or not at all. Any other marker (an older build's, a lost book's) is null. */
function readPendingCopy(text: string): { book: string; witnesses: CopyWitness[] } | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { version, state, book, witnesses } = raw as Record<string, unknown>;
  if (version !== 2 || state !== "pending-mirror" || typeof book !== "string" || !/^\d+$/.test(book) || !Array.isArray(witnesses)) return null;
  const out: CopyWitness[] = [];
  for (const w of witnesses) {
    if (!Array.isArray(w) || w.length !== 3) return null;
    const [table, id, stamp] = w as unknown[];
    if (!CURSORED.some(([t]) => t === table) || out.some((o) => o.table === table) || !Number.isSafeInteger(id) || Number(id) <= 0 || typeof stamp !== "string") return null;
    out.push({ table: String(table), id: Number(id), stamp });
  }
  return { book, witnesses: out };
}

/** Whether a marker's text is a record this build can judge a cut-off copy by. */
export function holdsPendingCopy(text: string): boolean {
  return readPendingCopy(text) !== null;
}

/** Why an unfinished copy stays unproven, in one word. */
export type CopyDoubt = "no-record" | "other-file" | "rows-missing" | "cursor-behind";

/**
 * A COPY WAS CUT OFF AND NOBODY IS LEFT WHO KNOWS HOW FAR IT CAME. The book
 * and the shared tables do, and they are compared, never guessed at.
 *
 * Each table's rows go up in one transaction with the cursor that counts them
 * (ledger-mirror.ts), so whenever the copy ended, the shared side holds whole
 * batches and the next copy goes on where they stop. What has to be shown is
 * that the book is still the one that was being copied: the same file; every
 * row that vouched for it before the copy began is in it, unchanged; no cursor
 * has gone back; and every row the cursors name NOW is in it too. Null means
 * all of that holds. A read that fails throws, and decides nothing.
 *
 * Asked only under the tenant's healthy lease and with none of its processes
 * running, so neither side moves while it is compared.
 */
export async function interruptedCopyDoubt(o: { marker: string; book: string; child: Db; shared: Db; tenant: string }): Promise<CopyDoubt | null> {
  const pending = readPendingCopy(o.marker);
  if (!pending) return "no-record";
  if (pending.book !== o.book) return "other-file";
  for (const w of pending.witnesses) {
    const stamp = CURSORED.find(([t]) => t === w.table)![1];
    const row = await o.child.prepare(`SELECT ${stamp} AS source_stamp FROM ${w.table} WHERE id = ?`).get(w.id) as { source_stamp?: unknown } | undefined;
    if (!row || String(row.source_stamp) !== w.stamp) return "rows-missing";
    const now = await o.shared.prepare("SELECT last_id FROM mirror_state WHERE tenant = ? AND table_name = ?").get(o.tenant, w.table) as { last_id?: unknown } | undefined;
    if (!now || !(Number(now.last_id) >= w.id)) return "cursor-behind";
  }
  try {
    await assertLedgerSourceContinuity(o.child, o.shared, o.tenant);
  } catch (e) {
    if (e instanceof LedgerNotContinuous) return "rows-missing";
    throw e;
  }
  return null;
}

/**
 * No trade, sign, reset, new accounting anchor or raw database export. Successful
 * batches retain the mirror's transactional cursors and deduplication. Failure
 * can leave safe completed batches, but never reports a complete handover.
 */
export async function checkpointFleetLedger(o: {
  backup: MemoryBackup; childrenDir: string; shared: Db; dek: Buffer;
  assertSource: () => void | Promise<void>;
  accountingHolds?: ReadonlySet<string>;
  acquireLease?: (tenant: `0x${string}`) => Promise<TenantLease | null>;
  mirror?: typeof mirrorTenant;
}): Promise<{ checkpointed: number; homesWithoutLedger: number; passes: number; groupSnapshots: number }> {
  const b = o.backup;
  if (!b.source.quiescent || !b.source.singleReplicaConfirmed
      || Date.now() - b.capturedAtMs > 5 * 60_000 || b.capturedAtMs > Date.now() + 10_000) throw refuse();
  await o.assertSource();
  if (JSON.stringify(b.roster) !== JSON.stringify(await readMemoryRoster(o.shared))) throw refuse();
  const ready = [];
  // Validate ALL homes before any financial write, so a known held book cannot
  // be discovered only after unrelated checkpoint work has begun.
  for (const e of b.entries) {
    if (e.homeIno === null) continue; // No local book to lose. Durable rows were verified by the runner.
    const home = path.join(o.childrenDir, e.tenant), st = lstatSync(home, { bigint: true });
    if (!st.isDirectory() || String(st.dev) !== e.homeDev || String(st.ino) !== e.homeIno
        || o.accountingHolds?.has(e.tenant) || ["restore-blocked.json", "energy-unrestored.json", "telegram-held-groups.json", "ledger-source-blocked.json"]
          .some(file => present(path.join(home, file)))) throw refuse();
    const file = path.join(home, "merrymen.db");
    if (!present(file)) { ready.push({ e, home, file, identity: null }); continue; }
    const ds = lstatSync(file, { bigint: true });
    if (!ds.isFile()) throw refuse();
    const handle = openChildLedger(home);
    if (!handle) throw refuse();
    try {
      const agents = await handle.db.prepare("SELECT smart_account FROM agents").all() as Array<{ smart_account?: unknown }>;
      if (agents.length !== 1 || typeof agents[0]?.smart_account !== "string" || agents[0].smart_account.toLowerCase() !== e.smartAccount) throw refuse();
      // A process exit does not prove that the chain decided an already sent
      // operation. Refuse the handover until receipt reconciliation finishes.
      const pending = await handle.db.prepare("SELECT count(*) AS n FROM trades WHERE status IN ('submitted', 'sent', 'pending')").get() as { n?: unknown };
      if (Number(pending?.n) !== 0) throw refuse();
    } finally { handle.close(); }
    ready.push({ e, home, file, identity: { dev: String(ds.dev), ino: String(ds.ino), size: String(ds.size), mtime: String(ds.mtimeNs) } });
  }
  const result = { checkpointed: 0, homesWithoutLedger: 0, passes: 0, groupSnapshots: 0 };
  for (const item of ready) {
    const lease = await (o.acquireLease ?? acquireTenantLease)(item.e.tenant as `0x${string}`);
    if (!lease || lease.backend !== "postgres") throw refuse();
    let handle: ReturnType<typeof openChildLedger> = null;
    const gate = async () => {
      await o.assertSource();
      if (!lease.healthy() || JSON.stringify(b.roster) !== JSON.stringify(await readMemoryRoster(o.shared))) throw refuse();
      const home = lstatSync(item.home, { bigint: true });
      if (!home.isDirectory() || String(home.dev) !== item.e.homeDev || String(home.ino) !== item.e.homeIno) throw refuse();
      if (item.identity) {
        const st = lstatSync(item.file, { bigint: true });
        if (!st.isFile() || String(st.dev) !== item.identity.dev || String(st.ino) !== item.identity.ino
            || String(st.size) !== item.identity.size || String(st.mtimeNs) !== item.identity.mtime) throw refuse();
      }
    };
    try {
      await gate();
      await ensureTgGroupsSchema(o.shared, "postgres");
      const opts = { tenant: item.e.tenant, home: item.home, shared: o.shared, dek: o.dek, seen: new Map<string, string>(), log: silent };
      // Old main keeps failed-group-restore state only in process memory. A
      // held-style empty local file must never replace the protected row. Carry
      // privacy effects first, then require the captured state to agree with
      // durable state; uncertain changes need an ownership-aware handover.
      if (await forgetStoredTgGroups(opts) === "failed") throw refuse();
      await gate();
      const stored = await o.shared.prepare("SELECT sealed FROM tenant_tg_groups WHERE tenant = ?").get(item.e.tenant) as { sealed?: unknown } | undefined;
      if (stored && (typeof stored.sealed !== "string" || !item.e.groups
          || groupContent(item.e.tenant, stored.sealed, o.dek) !== groupContent(item.e.tenant, item.e.groups.sealed, o.dek))) throw refuse();
      if (item.identity) {
        handle = openChildLedger(item.home);
        if (!handle) throw refuse();
        await o.shared.exec(MIRROR_STATE_DDL);
        await assertLedgerSourceContinuity(handle.db, o.shared, item.e.tenant);
        let final: MirrorReport | undefined;
        for (let i = 0; i < 100; i++) {
          await gate();
          // The roster's account (checked against the book above), so an owner
          // operation is copied only under the account the backup names. One
          // that account and the tenant's grant cannot agree on is reported
          // failed (ledger-mirror.ts mirrorOwnerOperations), so it refuses
          // here rather than checkpointing a book whose record is not copied.
          final = await (o.mirror ?? mirrorTenant)({ tenant: item.e.tenant, child: handle.db, shared: o.shared, account: item.e.smartAccount });
          result.passes++;
          if (final.skipped || (final.failed && Object.keys(final.failed).length) || (final.restarted && Object.keys(final.restarted).length)) throw refuse();
          if (!final.hasMore) break;
        }
        if (!final || final.hasMore) throw refuse();
        await gate();
        const check = await (o.mirror ?? mirrorTenant)({ tenant: item.e.tenant, child: handle.db, shared: o.shared, account: item.e.smartAccount });
        result.passes++;
        if (check.hasMore || check.skipped || (check.failed && Object.keys(check.failed).length) || (check.restarted && Object.keys(check.restarted).length)) throw refuse();
        result.checkpointed++;
      } else result.homesWithoutLedger++;
      await gate();
      const published = await publishTgGroups(opts);
      if (published === "failed" || published === "too-big") throw refuse();
      if (published === "published") result.groupSnapshots++;
      await gate();
      if (await forgetStoredTgGroups(opts) === "failed") throw refuse();
      await gate();
    } finally { handle?.close(); await lease.release(); }
  }
  return result;
}
