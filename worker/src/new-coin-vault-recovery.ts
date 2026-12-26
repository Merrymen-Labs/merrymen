/**
 * THE VAULT FOR NEW COINS, AS ITS OWNER GETS COINS BACK FROM IT.
 *
 * What the route for new coins buys lies in a contract of its own
 * (contracts/contracts/TrencherVault.sol), not in the account. An agent that
 * runs sells out of it. Its owner has `recover(token)`, which hands one token,
 * all of it, to the account the vault belongs to, with nothing of ours running.
 * It takes neither a recipient nor an amount, so like the class vault's `sweep`
 * it is an operation of its own, before the transfers.
 *
 * WHICH VAULT: the permission names it. After a stop, or in a new browser,
 * nobody does, and then the factory is asked which one belongs to the account.
 * Either way the vault itself has to name the account as its owner. What could
 * not be asked is said, and never counted as "there is none".
 *
 * Runs in the browser and on the phone too: viem and packages/core, no more.
 */
import { erc20Abi, type Address, type PublicClient } from "viem";
import { CASH, TRENCHER_FACTORY_ABI, TRENCHER_VAULT_ABI, USDG_DECIMALS, shortAddress } from "../../packages/core/src/index";
import { errorText } from "./redact-urls";

/** Where to look: the vault a permission names, or the factory that knows it. */
export interface NewCoinVaultAt {
  vault?: string | null;
  factory?: string | null;
}

export interface VaultCoin {
  token: Address;
  /** The dollar by its name, a coin by its address: a contract chooses its own `symbol()`. */
  symbol: string;
  raw: bigint;
  /** Null when the token would not say. It moves regardless. */
  decimals: number | null;
}

export type NewCoinVault =
  | { kind: "none" }
  /** `unread`: tokens the vault lists whose balance did not come back. */
  | { kind: "read"; vault: Address; coins: VaultCoin[]; unread: Pick<VaultCoin, "token" | "symbol">[] }
  | { kind: "unread"; why: string };

const addressOf = (a: string | null | undefined): Address | null =>
  a && /^0x[0-9a-fA-F]{40}$/.test(a) && !/^0x0{40}$/i.test(a) ? (a as Address) : null;

export async function readNewCoinVault(
  client: Pick<PublicClient, "readContract" | "getCode">,
  account: Address,
  at: NewCoinVaultAt,
): Promise<NewCoinVault> {
  const deployed = async (address: Address) => ((await client.getCode({ address })) ?? "0x") !== "0x";
  try {
    const named = addressOf(at.vault), factory = addressOf(at.factory);
    if (!named && !(factory && (await deployed(factory)))) return { kind: "none" };
    const vault = named ?? (await client.readContract({ address: factory!, abi: TRENCHER_FACTORY_ABI, functionName: "vaultFor", args: [account] }));
    if (!(await deployed(vault))) return { kind: "none" };
    const owner = await client.readContract({ address: vault, abi: TRENCHER_VAULT_ABI, functionName: "owner" });
    if (owner.toLowerCase() !== account.toLowerCase()) return { kind: "unread", why: `the vault ${vault} belongs to another account` };
    const listed = await client.readContract({ address: vault, abi: TRENCHER_VAULT_ABI, functionName: "tokens" });
    // The dollar is in no list of the vault's: it is there only when a sale left it behind.
    const tokens = [...new Set([CASH.USDG as string, ...listed].map((t) => t.toLowerCase()))] as Address[];
    const coins: VaultCoin[] = [], unread: Pick<VaultCoin, "token" | "symbol">[] = [];
    const look = async (token: Address) => {
      const cash = token === CASH.USDG.toLowerCase(), symbol = cash ? "USDG" : shortAddress(token);
      const raw = await client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [vault] }).catch(() => null);
      if (raw === null) return void unread.push({ token, symbol });
      if (raw === 0n) return;
      const said = cash ? USDG_DECIMALS : await client.readContract({ address: token, abi: erc20Abi, functionName: "decimals" }).then(Number, () => null);
      coins.push({ token, symbol, raw, decimals: said !== null && Number.isInteger(said) && said >= 0 && said <= 36 ? said : null });
    };
    // A few at a time: a public address answers so many questions at once and no more.
    for (let i = 0; i < tokens.length; i += 8) await Promise.all(tokens.slice(i, i + 8).map(look));
    return { kind: "read", vault, coins, unread };
  } catch (e) {
    return { kind: "unread", why: `the vault for new coins could not be read (${errorText(e)})` };
  }
}
