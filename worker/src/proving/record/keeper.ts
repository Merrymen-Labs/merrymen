/**
 * WHO KEEPS THE THREE RECORDS: the orchestrator's side. OFF unless MERRYMEN_RECORD=1. It runs as the proving ground does: a
 * process of its own, started again when it ends, that is handed no key, no database address and no agent. What it says is
 * checked here and written into the records' own tables (store.ts), and nowhere else.
 */
import type { ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Db } from "../../db";
import { bareEnv, keep, type KeeperDeps } from "../keeper";
import type { Summary } from "./answer";
import type { Row } from "./lines";
import { NUMBER, type Key } from "./rules";
import { makeRecordTables, readLines, readMemory, saveLine, saveMemory } from "./store";

const CHILD = fileURLToPath(new URL("./child.ts", import.meta.url));

export function startRecord(d: KeeperDeps): (() => void) | null {
  if (d.env.MERRYMEN_RECORD?.trim() !== "1") return null;
  const { MERRYMEN_PROVING_RPC: _, ...env } = bareEnv(d.env);
  return keep(d, { name: "records", tag: "[record]", file: CHILD, env, answer: (child, m) => answer(d.db, child, m) });
}

/** What the child may ask for: one thing in each message. */
export interface Message { line?: { row: Row; now: Summary }; lines?: { key: Key; after: number }; save?: { key: string; body: string }; load?: string }
export async function answer(open: () => Promise<Db>, child: Pick<ChildProcess, "send" | "connected">, m: unknown): Promise<void> {
  const { id, line, lines, save, load } = (m ?? {}) as Message & { id?: number };
  if (typeof id !== "number") return;
  let said: { id: number; x?: unknown; error?: string } = { id };
  try {
    const db = await open();
    await makeRecordTables(db);
    if (line) await saveLine(db, line.row, line.now);
    else if (lines && lines.key in NUMBER && Number.isSafeInteger(lines.after)) said.x = await readLines(db, lines.key, NUMBER[lines.key], lines.after);
    else if (save) await saveMemory(db, save.key, save.body, Date.now());
    else if (typeof load === "string") said.x = await readMemory(db, load);
    else said.error = "not a question of the records";
  } catch (e) { said = { id, error: (e instanceof Error ? e.message : String(e)).slice(0, 200) }; }
  try { if (child.connected) child.send!(said, () => { /* It is gone: its exit is already known. */ }); } catch { /* The same. */ }
}
