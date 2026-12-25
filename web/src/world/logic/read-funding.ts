/**
 * WHAT AN ACCOUNT HOLDS, OR THAT NOBODY COULD READ IT. The balance reader of
 * lib/session answers 0 for a read that failed, and nobody can tell that from
 * an empty account. These are the same two reads, and one that fails throws.
 *
 * On the practice network there is no USDG at its address: "no such contract"
 * is a true zero there, and only there.
 */
import { BaseError, ContractFunctionZeroDataError, createPublicClient, erc20Abi, http, type Address } from "viem";
import { CASH, USDG_DECIMALS, chainForId, robinhoodChain } from "@merrymen/core";
import type { Funding } from "@/lib/session";

export async function readBalances(smartAccount: Address, chainId: number): Promise<Funding> {
  const publicClient = createPublicClient({ chain: chainForId(chainId), transport: http() });
  const [gasWei, usdgUnits] = await Promise.all([
    publicClient.getBalance({ address: smartAccount }),
    publicClient
      .readContract({ address: CASH.USDG as Address, abi: erc20Abi, functionName: "balanceOf", args: [smartAccount] })
      .catch((error: unknown) => {
        const noToken = error instanceof BaseError && error.walk((e) => e instanceof ContractFunctionZeroDataError) !== null;
        if (noToken && chainId !== robinhoodChain.id) return 0n;
        throw error;
      }),
  ]);
  return { gasWei, usdgUnits, usdg: Number(usdgUnits) / 10 ** USDG_DECIMALS };
}
