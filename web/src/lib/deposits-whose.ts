/** WHOSE DEPOSITS, AND WITH WHICH KEY: the same for every route under /api/deposits, from the session and the grant kept for it. */
import { grantPurpose, isHostedMode } from "@merrymen/core";
import { getGrantStore } from "../../../worker/src/grant-store";
import { tenantOf } from "./auth";
import { isAddressOf } from "./deposit-networks";
import type { Whose } from "./deposits";
import { ROBINHOOD_CHAIN_ID } from "./relay-deposit";

export const relayKey = (): string | null => (isHostedMode() ? process.env.MERRYMEN_RELAY_KEY?.trim() || null : null);
/** Whoever is signed in, and the account their money is for. Null: there is none to send to. Throws when it cannot be read. */
export async function whoseIs(req: Request): Promise<Whose | null> {
  const tenant = tenantOf(req), grant = tenant && (await getGrantStore("spot").get(tenant));
  return grant && grantPurpose(grant) === "spot" && grant.chainId === ROBINHOOD_CHAIN_ID && isAddressOf("evm", grant.smartAccount) ? { tenant: tenant!, account: grant.smartAccount } : null;
}
