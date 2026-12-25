/**
 * THE ASKER'S OWN AGENT: the permission in force, its accounts and its
 * settings, for the routes that answer an owner about their own agent.
 *
 * It THROWS when the permission or the list of accounts cannot be read. "We
 * could not read it" must never become "there is none": a screen offers to
 * make a new agent on that answer. Settings are different. Null means they
 * were not read, and the reader says what it then cannot know.
 *
 * Server only. The mode is the route's to know (client-env.test.ts), so the
 * caller says who asks: an owner's address, or `local` on their own machine,
 * where there is one agent and nobody signs in.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { grantPurpose, SETTINGS_DEFAULTS, type StoredGrant } from "@merrymen/core";
import { getGrantStore } from "@merrymen/grant-store";
import { purposeHome } from "@merrymen/home";
import { getIdentityStore } from "@merrymen/identity-store";
import { getSettingsStore } from "@merrymen/settings-store";
import type { Db } from "../../../worker/src/db";
import { readPerpsWallets } from "../../../worker/src/perps-wallets";
import { resolveConfig } from "../../../worker/src/settings";
import { projectSettings, type SettingsView } from "./services/settings-view";

export const LOCAL = "local";
export type Asker = `0x${string}` | typeof LOCAL;

export interface OwnAgent {
  asker: Asker;
  /** The permission in force. Null when none was signed, or it was stopped. */
  grant: StoredGrant | null;
  /** Every account this agent has had, the current one first. */
  accounts: string[];
  settings: SettingsView | null;
  /** The agent thinks with a key its owner brought. */
  ownKey: boolean;
  /** The smallest pool, in dollars, whose price this agent trusts (worker settings.ts): the owner's own, or the default. */
  poolFloorUsdg: number;
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export async function readOwnAgent(asker: Asker): Promise<OwnAgent> {
  const grant = asker === LOCAL ? await grantOnDisk() : await getGrantStore("spot").get(asker);
  const mine = grant && grantPurpose(grant) === "spot" ? grant : null;
  if (mine && !ADDRESS.test(mine.smartAccount)) throw new Error("the stored permission names no account");
  const earlier = asker === LOCAL ? [] : ((await getIdentityStore().get(asker))?.accounts ?? []);
  const raw = await rawSettings(asker);
  return {
    asker,
    grant: mine,
    accounts: withCurrent(mine, earlier),
    settings: projectSettings(raw),
    ownKey: typeof raw?.llmApiKey === "string" && raw.llmApiKey.trim() !== "",
    poolFloorUsdg: poolFloor(raw?.minPoolLiquidityUsdg),
  };
}

function poolFloor(own: unknown): number {
  return typeof own === "number" && own >= 0 && own <= 100_000_000 ? own : SETTINGS_DEFAULTS.minPoolLiquidityUsdg;
}

/**
 * The same list as the ledger knows it. An own machine keeps no list, so its
 * ledger is asked. A Perps account is never one of them: what it did is not
 * this agent's.
 */
export async function accountsIn(db: Db, agent: Pick<OwnAgent, "asker" | "grant" | "accounts">): Promise<string[]> {
  const perps = await readPerpsWallets(db);
  const rows = agent.asker === LOCAL
    ? ((await db.prepare("SELECT smart_account FROM agents ORDER BY granted_at DESC LIMIT 32").all()) as Array<{ smart_account: string }>)
    : [];
  return withCurrent(agent.grant, [...agent.accounts, ...rows.map((r) => String(r.smart_account))]).filter((a) => !perps.has(a.toLowerCase()));
}

/** The coins the owner added by hand, by address. Throws when their settings cannot be read. */
export async function ownCoins(asker: Asker): Promise<string[]> {
  const settings = projectSettings(await rawSettings(asker));
  if (!settings) throw new Error("the owner's settings could not be read");
  return settings.customTokens.map((t) => t.address);
}

function withCurrent(grant: StoredGrant | null, others: readonly string[]): string[] {
  const seen = new Set<string>();
  return [...(grant ? [grant.smartAccount as string] : []), ...others]
    .filter((a) => ADDRESS.test(a) && !seen.has(a.toLowerCase()) && !!seen.add(a.toLowerCase()));
}

async function grantOnDisk(): Promise<StoredGrant | null> {
  let text: string;
  try {
    text = await readFile(path.join(purposeHome("spot"), "grant.json"), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
  return JSON.parse(text) as StoredGrant;
}

async function rawSettings(asker: Asker): Promise<Record<string, unknown> | null> {
  try {
    return (asker === LOCAL ? resolveConfig() : ((await getSettingsStore("spot").get(asker)) ?? {})) as unknown as Record<string, unknown>;
  } catch {
    return null;
  }
}
