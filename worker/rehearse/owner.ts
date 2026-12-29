/** A new owner, made for one rehearsal and gone with it, and the permission the app has an owner sign. */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";
import type { StoredGrant } from "../../packages/core/src/index";
import deployment from "../../contracts/trencher-deployment.json";
import { riskProfile } from "../../packages/core/src/risk-level";

export const FACTORY = deployment.factory as `0x${string}`;
export const FACTORY_CODE = deployment.codeHash as Hex;

export async function signUp(key: Hex): Promise<StoredGrant> {
  // web/src/lib/trencher-permission.ts reads both when it is loaded.
  Object.assign(process.env, { NEXT_PUBLIC_TRENCHER_FACTORY: FACTORY, NEXT_PUBLIC_TRENCHER_FACTORY_CODE_HASH: FACTORY_CODE });
  const { prepareAgentGrant } = await import("../../web/src/lib/session");
  const { PRESETS } = await import("../../web/src/world/logic/grant-presets");
  return prepareAgentGrant(privateKeyToAccount(key), { caps: PRESETS[0]!.caps, trencherFactory: FACTORY, onStatus: () => {} });
}

/** What the app saves when an owner chooses the hunt with real money, and what its owner chose first. */
export function moveIn(home: string, grant: StoredGrant): void {
  mkdirSync(home, { recursive: true });
  writeFileSync(path.join(home, "grant.json"), JSON.stringify(grant), { mode: 0o600 });
  writeFileSync(path.join(home, "settings.json"), JSON.stringify({
    ...riskProfile("careful").settings, agentName: "Rehearsal", strategy: "trencher", assetMode: "crypto", basketSymbols: [], customTokens: [], tickSeconds: 15,
    paperTradingEnabled: true, liveTradingEnabled: true, trencherLiveEnabled: true, trencherFastEnabled: true, discoveryEnabled: true, officialCoinsEnabled: true,
  }));
}
