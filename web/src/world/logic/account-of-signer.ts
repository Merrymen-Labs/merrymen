/**
 * THE ACCOUNT A SIGN-IN OWNS, worked out from its wallet alone. Or the one a
 * recovery key opens, when nothing else names it.
 *
 * For an owner who has stopped, in a browser that saved nothing: neither the
 * server nor this page can name the account then, but its address follows from
 * the wallet that owns it. The same steps as previewOwnerAccount
 * (lib/session.ts), with the signed-in wallet in the place of a typed key;
 * account-of-signer.test.ts holds the two to one address. It reads the chain
 * and signs nothing.
 *
 * One signer owns a Spot account (index 0) and a Perps account (index 1), so
 * the wallet is named here too: the wrong index is another, empty account.
 */
import { createPublicClient, http, type Address, type LocalAccount } from "viem";
import { createKernelAccount } from "@zerodev/sdk";
import { KERNEL_V3_3, getEntryPoint } from "@zerodev/sdk/constants";
import { signerToEcdsaValidator } from "@zerodev/ecdsa-validator";
import { accountIndexForPurpose, assertDerivedAccount, chainForId, type GrantPurpose } from "@merrymen/core";

export async function accountOfSigner(
  signer: LocalAccount,
  chainId: number,
  wallet: GrantPurpose,
  who = "that sign-in",
): Promise<{ smartAccount: Address; owner: Address }> {
  const chain = chainForId(chainId);
  const publicClient = createPublicClient({ chain, transport: http() });
  const ecdsaValidator = await signerToEcdsaValidator(publicClient, {
    signer,
    entryPoint: getEntryPoint("0.7"),
    kernelVersion: KERNEL_V3_3,
  });
  const account = await createKernelAccount(publicClient, {
    index: accountIndexForPurpose(wallet),
    entryPoint: getEntryPoint("0.7"),
    kernelVersion: KERNEL_V3_3,
    plugins: { sudo: ecdsaValidator },
  });
  // A zero address would be shown as an empty account, and money sent to it is gone.
  assertDerivedAccount(account.address, `${who} does not derive an account`);
  return { smartAccount: account.address, owner: signer.address };
}
