/**
 * A THROWAWAY INSTALL FOR ONE TEST FILE: its own home, its own environment, a
 * ledger with the real tables, and two owners who must never see each other's
 * anything. Not imported by production code.
 *
 * The routes are then run as they are: a real session cookie, the file-backed
 * stores, the ledger opened the way production opens it.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { StoredGrant } from "@merrymen/core";
import { mintSession, SESSION_COOKIE } from "@/lib/auth";
import { wrapSqlite } from "../../../worker/src/db";
import { getGrantStore, resetGrantStoreForTest } from "../../../worker/src/grant-store";
import { getIdentityStore, resetIdentityStoreForTest } from "../../../worker/src/identity-store";
import { getSettingsStore, resetSettingsStoreForTest } from "../../../worker/src/settings-store";
import { applyLedgerSchema } from "../../../worker/src/store";

type Address = `0x${string}`;
export const OWNER_A: Address = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
export const OWNER_B: Address = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
/** Signed in, and has never made an agent. */
export const OWNER_NONE: Address = "0xcccccccccccccccccccccccccccccccccccccccc";
export const ACCOUNT_A: Address = "0x00000000000000000000000000000000000000a1";
export const ACCOUNT_B: Address = "0x00000000000000000000000000000000000000b2";

const KEYS = ["MERRYMEN_HOME", "MERRYMEN_HOSTED", "MERRYMEN_SESSION_SECRET", "DATABASE_URL", "MERRYMEN_STORE_DEK", "MERRYMEN_SETTINGS_FILE"];

export function grantOf(smartAccount: Address, over: Partial<StoredGrant> = {}): StoredGrant {
  return {
    smartAccount,
    owner: "0x0000000000000000000000000000000000000fee",
    sessionKeyAddress: "0x0000000000000000000000000000000000000abc",
    serialized: "fixture-serialized-secret",
    demoSessionPrivateKey: `0x${"1".repeat(64)}`,
    caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 7, maxDrawdownPct: 20, maxOpsPerDay: 20 },
    grantedAt: 1_700_000_000,
    expiresAt: 4_000_000_000,
    chainId: 4663,
    ...over,
  } as unknown as StoredGrant;
}

/** One row, by its columns. */
export function insert(ledger: DatabaseSync, table: string, row: Record<string, string | number | null>): void {
  const columns = Object.keys(row);
  ledger.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...Object.values(row));
}

/** What the table will not be without, left empty: a test that reads one of these says so itself. */
function insisted(ledger: DatabaseSync, table: string): Record<string, string | number> {
  const columns = ledger.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string; type: string; notnull: number; dflt_value: string | null }>;
  return Object.fromEntries(columns.filter((c) => c.notnull && c.dflt_value === null).map((c) => [c.name, c.type === "TEXT" ? "" : 0]));
}

/** An agent's own row, as the worker writes it when it starts. */
export function insertAgent(ledger: DatabaseSync, account: string, over: Record<string, string | number | null> = {}): void {
  insert(ledger, "agents", {
    ...insisted(ledger, "agents"),
    smart_account: account, name: "Robin", chain_id: 4663, caps: "{}",
    granted_at: 1_700_000_000, expires_at: 4_000_000_000, mode: "live", ...over,
  });
}

export function insertHolding(ledger: DatabaseSync, account: string, symbol: string, token: string, valueUsdg: number): void {
  insert(ledger, "positions", { agent_id: account, symbol, token, raw_balance: "1", ui_multiplier: "1", price_usd: 1, value_usdg: valueUsdg });
}

export interface TestInstall {
  home: string;
  /** The install's ledger, open for writing, with the real tables. */
  ledger: DatabaseSync;
  slugA: string;
  slugB: string;
  /** Many owners on one server, or one owner on their own machine. */
  hosted(on: boolean): void;
  request(url: string, as: Address | null, init?: RequestInit): Request;
  close(): void;
}

export async function openTestInstall(alsoClear: readonly string[] = []): Promise<TestInstall> {
  const saved = new Map([...KEYS, ...alsoClear].map((key) => [key, process.env[key]]));
  for (const key of saved.keys()) delete process.env[key];
  const home = mkdtempSync(path.join(os.tmpdir(), "merrymen-route-"));
  process.env.MERRYMEN_HOME = home;
  process.env.MERRYMEN_SETTINGS_FILE = path.join(home, "settings.json");
  process.env.MERRYMEN_SESSION_SECRET = "a-test-session-secret-of-at-least-32-characters";
  const forget = () => {
    resetGrantStoreForTest();
    resetIdentityStoreForTest();
    resetSettingsStoreForTest();
  };
  const hosted = (on: boolean) => {
    if (on) process.env.MERRYMEN_HOSTED = "1";
    else delete process.env.MERRYMEN_HOSTED;
    forget();
  };
  hosted(true);
  const ledger = new DatabaseSync(path.join(home, "merrymen.db"));
  await applyLedgerSchema(wrapSqlite(ledger));
  await getGrantStore("spot").put(OWNER_A, grantOf(ACCOUNT_A));
  await getGrantStore("spot").put(OWNER_B, grantOf(ACCOUNT_B));
  const slugA = (await getIdentityStore().ensure(OWNER_A, ACCOUNT_A)).slug;
  const slugB = (await getIdentityStore().ensure(OWNER_B, ACCOUNT_B)).slug;
  await getSettingsStore("spot").put(OWNER_A, {});
  // Self-hosted, the one agent is the one in the home itself.
  writeFileSync(path.join(home, "grant.json"), JSON.stringify(grantOf(ACCOUNT_A)));
  return {
    home,
    ledger,
    slugA,
    slugB,
    hosted,
    request(url, as, init = {}) {
      const headers = new Headers(init.headers);
      if (as) headers.set("cookie", `${SESSION_COOKIE}=${mintSession(as)}`);
      return new Request(`https://app.example.test${url}`, { ...init, headers });
    },
    close() {
      ledger.close();
      forget();
      for (const [key, value] of saved) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
    },
  };
}
