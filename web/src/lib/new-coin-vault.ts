/**
 * WHICH VAULT FOR NEW COINS BELONGS TO AN ACCOUNT, as this server knows it. The
 * ticket for a withdrawal names it (recovery-ticket.ts), so that its owner can
 * bring back what lies there.
 *
 * THE PERMISSION WE HOLD FOR THIS VERY ACCOUNT NAMES IT. After a stop we hold
 * none any more, and that is when most people take their money out: then the
 * factory this build was made for says which one is theirs. Nothing in the
 * request has a say in it.
 *
 * NULL IS "WE CANNOT NAME ONE", never "there is none", and it holds nothing up:
 * the rest of the withdrawal goes, and what lies in such a vault is named as
 * staying behind.
 *
 * Server only: it opens the store of permissions. Which mode the server runs in
 * is the route's to know (client-env.test.ts), so the caller says it.
 */
import { BaseError, ContractFunctionZeroDataError, createPublicClient, type Address } from "viem";
import { grantTrencher, robinhoodChain, TRENCHER_VAULT_ABI, type StoredGrant } from "@merrymen/core";
import { getGrantStore } from "@merrymen/grant-store";
import { webChainRead, webRpcFor } from "./chain-read";
import { LOCAL, readOwnAgent } from "./own-agent";
import { resolveTrencherPermission, TRENCHER_FACTORY } from "./trencher-permission";
import { budget, within } from "./within";

/** Somebody waits for their withdrawal meanwhile: long enough for a slow chain, and no longer. */
const WAIT_MS = 8_000, ONE_MS = 4_000;

export async function newCoinVaultOf(
  account: Address,
  { chainId, hosted }: { chainId: number; /** Many owners on one server, or one on their own machine. */ hosted: boolean },
  /** The one this build was made for, when it was made for one. */
  factory: Address | null = (TRENCHER_FACTORY as Address | undefined) ?? null,
): Promise<Address | null> {
  // The factory and every vault it made are on the main network alone.
  if (chainId !== robinhoodChain.id) return null;
  const client = createPublicClient({ chain: robinhoodChain, transport: webChainRead(webRpcFor(chainId)) }), left = budget(WAIT_MS);
  const named = await within(left(ONE_MS), namedVault(account, hosted), () => null).catch(() => null);
  if (named) {
    const owner = await within(left(ONE_MS), client.readContract({ address: named, abi: TRENCHER_VAULT_ABI, functionName: "owner" }), () => null).catch((e) => (hasNone(e) ? "nobody" : null));
    // No answer is not "it is somebody else's": the permission stands until the chain says otherwise.
    if (owner === null || owner.toLowerCase() === account.toLowerCase()) return named;
  }
  if (!factory) return null;
  return within(left(ONE_MS), resolveTrencherPermission(client, factory, account), () => null)
    .then((found) => (found ? (found.trencherVaultAddress as Address) : null))
    .catch(() => null);
}

/** The chain did answer: what stands there names no owner, so it is no vault of anybody's. A busy node says something else. */
const hasNone = (e: unknown) => e instanceof BaseError && e.walk((x) => x instanceof ContractFunctionZeroDataError || (x as { code?: unknown }).code === 3) !== null;

async function namedVault(account: Address, hosted: boolean): Promise<Address | null> {
  const grant = hosted ? await permissionOf(account) : (await readOwnAgent(LOCAL)).grant;
  const theirs = grant?.smartAccount?.toLowerCase() === account.toLowerCase() && grant.chainId === robinhoodChain.id;
  return theirs ? (grantTrencher(grant)?.vault ?? null) : null;
}

async function permissionOf(account: Address): Promise<StoredGrant | null> {
  const store = getGrantStore("spot"), tenant = await store.tenantForAccount(account);
  return tenant ? store.get(tenant) : null;
}
