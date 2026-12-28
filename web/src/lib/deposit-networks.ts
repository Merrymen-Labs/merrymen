/**
 * WHERE MONEY MAY COME FROM, by the name people see in the app they send from, and what the server says about it
 * (/api/deposits). Relay names a network by its chain id. `like` is the coin an address and a price are asked with; the
 * address then takes every coin of `coins` that Relay takes there, and the page names only those.
 *
 * `kind`: every network of one kind shares one address. Nothing here is secret and nothing asks anybody.
 */
import { EVM_NATIVE, RELAY_SOLANA_CHAIN_ID, SOL_NATIVE } from "./deposit-math";

export type NetworkKind = "evm" | "solana";
export type NetworkId = "base" | "arbitrum" | "ethereum" | "bnb" | "solana";
export interface DepositNetwork {
  kind: NetworkKind;
  chainId: number;
  name: string;
  /** What else apps call it, where that is another word. */
  also?: string;
  like: { symbol: string; address: string; decimals: number };
  coins: readonly string[];
  /** Where a transaction of it can be looked at. */
  tx: string;
}
export const NETWORKS: Readonly<Record<NetworkId, DepositNetwork>> = Object.freeze({
  base: { kind: "evm", chainId: 8453, name: "Base", like: { symbol: "USDC", address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", decimals: 6 }, coins: ["USDC", "USDT", "ETH"], tx: "https://basescan.org/tx/" },
  arbitrum: { kind: "evm", chainId: 42161, name: "Arbitrum One", like: { symbol: "USDC", address: "0xaf88d065e77c8cc2239327c5edb3a432268e5831", decimals: 6 }, coins: ["USDC", "USDT", "ETH"], tx: "https://arbiscan.io/tx/" },
  ethereum: { kind: "evm", chainId: 1, name: "Ethereum", also: "ERC20", like: { symbol: "USDC", address: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", decimals: 6 }, coins: ["USDC", "USDT", "USDG", "ETH"], tx: "https://etherscan.io/tx/" },
  bnb: { kind: "evm", chainId: 56, name: "BNB Smart Chain", also: "BEP20", like: { symbol: "USDT", address: "0x55d398326f99059ff775485246999027b3197955", decimals: 18 }, coins: ["USDT", "USDC", "BNB"], tx: "https://bscscan.com/tx/" },
  solana: { kind: "solana", chainId: RELAY_SOLANA_CHAIN_ID, name: "Solana", also: "SPL", like: { symbol: "USDC", address: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", decimals: 6 }, coins: ["USDC", "USDT", "USDG", "SOL"], tx: "https://solscan.io/tx/" },
});
export const NETWORK_IDS = Object.keys(NETWORKS) as NetworkId[];
export const isNetwork = (id: unknown): id is NetworkId => typeof id === "string" && Object.hasOwn(NETWORKS, id);
export const networkOf = (chainId: number | null): DepositNetwork | null => Object.values(NETWORKS).find((n) => n.chainId === chainId) ?? null;

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
/** 32 bytes in Solana's spelling. It has no checksum: a wrong letter often goes unnoticed, so the page asks to compare. */
function isSolana(text: string): boolean {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(text)) return false;
  let n = 0n;
  for (const c of text) n = n * 58n + BigInt(B58.indexOf(c));
  const zeros = /^1*/.exec(text)![0].length;
  return zeros + (n === 0n ? 0 : Math.ceil(n.toString(16).length / 2)) === 32;
}
/** Is it an address of this kind of network that somebody can have, and not the network's own or a coin's? */
export function isAddressOf(kind: NetworkKind, text: string): boolean {
  if (kind === "evm") return /^0x[0-9a-fA-F]{40}$/.test(text) && text !== EVM_NATIVE;
  return isSolana(text) && text !== SOL_NATIVE && text !== NETWORKS.solana.like.address;
}

/** seen: Relay noticed it. way: it is being brought here. here: we saw the dollars on our own chain. held: it did not go through, and Relay tries again or sends it back. back: Relay sent it back. stuck: Relay could do neither, and it lies there for its owner. little: it was too little for either. */
export type DepositState = "seen" | "way" | "here" | "held" | "back" | "stuck" | "little";
export interface DepositRow {
  id: string;
  state: DepositState;
  chainId: number | null;
  coin: string | null;
  /** So many of the coin. */
  sum: string | null;
  /** What that was worth, by Relay. */
  usd: number | null;
  /** The dollars we saw arrive, and only those. */
  got: number | null;
  txIn: string | null;
  /** On our chain when it is here, on its own when it was sent back. */
  txOut: string | null;
  /** The owner's own wallet, on the network it came from: there it is, or can be fetched, when it could not become dollars. */
  backTo: string;
  atMs: number;
}
/** What Relay says about a network. Null: nobody could say it just now. */
export interface DepositTerms { coins: string[] | null; leastUsd: number | null; ofUsd: number; comesUsd: number | null; seconds: number | null }
export interface DepositAnswer {
  on: boolean;
  /** Whose money it is about. A page shows nothing of another account's. */
  account?: string;
  /** Null: could not be read. */
  rows?: DepositRow[] | null;
  /** Of the network that was asked for. */
  address?: string | null;
  refundTo?: string | null;
  terms?: DepositTerms | null;
}
