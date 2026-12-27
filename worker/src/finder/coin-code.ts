/**
 * WHAT A ROBINHOOD CHAIN COIN'S OWN CODE LETS PEOPLE DO: make more of it, or
 * stop somebody from moving it.
 *
 * "NOBODY CAN" IS SAID OF KNOWN CODE ONLY. A trap needs no telling name, so a
 * code that merely shows nothing suspicious stays "not known". The codes below
 * are ones whose published source (Sourcify) was read on 2026-12-27, letter for
 * letter but for the places named beside each.
 * "Somebody can" needs a function made for it and an owner still there.
 */
import { createHash } from "node:crypto";
import { toFunctionSelector } from "viem";
import type { CoinAnswer } from "../../../packages/core/src/coins";

/** The code without its compiler's note at the end. `own`: where it keeps fixed values that say nothing about who may do what, 32 bytes behind each of these places; they are left out. Everything else counts. */
export function codeShape(code: string, own: readonly number[] = []): string {
  const b = Buffer.from(code.slice(2), "hex"), tail = b.length > 2 ? b.readUInt16BE(b.length - 2) + 2 : 0, end = tail > 20 && tail < 200 && tail < b.length ? b.length - tail : b.length;
  for (const i of own) b.subarray(i + 1, i + 33).fill(0);
  return createHash("sha256").update(b.subarray(0, end)).digest("hex").slice(0, 24);
}

/**
 * All of a coin is made when it begins, and nothing holds back who has it. `own` are the places of what each coin has
 * for itself: its name, its maker, when it began, how much one may buy at the start. WHOM THE CODE ASKS is not among
 * them: a launchpad's coin asks an exchange about each move, and the same code with somebody else's exchange in it is a trap.
 * `ownerStops`: its owner can close the pool, so only the first half is known. `begins`: one made from shared code, which
 * makes its coins when it is told to begin, once.
 */
export const READ: { name: string; shapes: string[]; own?: number[]; ownerStops?: true; begins?: true }[] = [
  { name: "PonsV2LauncherToken", shapes: ["a2ce697b2938d7d81eacce96"], own: [378, 528, 1093, 1356] },
  { name: "PonsLauncherToken", shapes: ["37cbede15c4e7cd6e839c193"], own: [380, 586, 645, 703, 909, 1515, 1874, 2288, 2540, 3951, 4007, 4196, 4510] },
  { name: "NoxaFunTokenV15", shapes: ["4fc3d079f93f08338be30a34"], own: [603, 2237, 3871, 4726] },
  { name: "UERC20", shapes: ["e5ffb63e8c592ff5faa9347d"], own: [325, 716, 1472, 2995] },
  { name: "CollectionToken", shapes: ["5f2a78477e1832f4f7d36464"], own: [900, 2370, 2424, 2503] },
  { name: "TorchToken", shapes: ["50d80f0e44ec416c33f7c427"], own: [573, 907, 1055, 1594, 1635, 1674, 1713, 1750, 2404, 2488, 2569, 2696] },
  { name: "a plain ERC20", shapes: ["da9d4847c74e62de808c78bf", "8414b9d316478bbf49482088", "e93fbe8afcc139dfaf99f5b0", "57a8a194e8ed980966de32fe", "6ea4235a467214a17ae00014", "d5de422bc231d44d4b844df7", "e60d7e8867d8af41a81fba29", "2fc9c4ded95399e0b6bba9b7"] },
  { name: "DopplerERC20V1", shapes: ["0706fe921e1dbdae7b9c46e2", "91c7c109e0174d7a2adfa315"], ownerStops: true, begins: true },
];
/** Where such a coin notes that it has begun. */
export const BEGUN = `0x${"f".repeat(56)}bf601132`;
const pick = (...names: string[]) => new Map(names.map((n) => [toFunctionSelector(n).slice(2), n.slice(0, n.indexOf("("))]));
const MAKES = pick("mint(address,uint256)", "mint(uint256)", "mint(uint256,address)", "setMinter(address)", "setMinter(address,bool)", "addMinter(address)", "grantMintAndBurnRoles(address)");
const STOPS = pick("pause()", "setPaused(bool)", "blacklist(address)", "blacklist(address,bool)", "addToBlacklist(address)", "setBlacklist(address,bool)", "setBlacklisted(address,bool)", "blacklistAddress(address,bool)", "isBlacklisted(address)", "blacklisted(address)",
  "freeze(address)", "setFrozen(address,bool)", "isFrozen(address)", "setBots(address[],bool)", "addBots(address[])", "queueBlockedVenue(address)", "executeBlockedVenue(address)", "setBlockedVenue(address,bool)",
  "setTax(uint256)", "setTaxes(uint256,uint256)", "setFees(uint256,uint256)", "setSellTax(uint256)", "setBuyTax(uint256)", "setFee(uint256)", "updateFees(uint256,uint256)", "setMaxTxAmount(uint256)", "setMaxTx(uint256)", "setMaxWallet(uint256)", "setTradingEnabled(bool)");

/** The names a contract answers to: where its code compares what was called with four letters. */
function answersTo(code: string): Set<string> {
  const b = Buffer.from(code.slice(2), "hex"), out = new Set<string>();
  for (let i = 0; i < b.length; i++) {
    const n = b[i]! >= 0x60 && b[i]! <= 0x7f ? b[i]! - 0x5f : 0;
    if (n === 4 && (b[i + 5] === 0x14 || (b[i + 5] === 0x81 && b[i + 6] === 0x14))) out.add(b.subarray(i + 1, i + 5).toString("hex"));
    i += n;
  }
  return out;
}

/** A coin that is only a pointer to somebody else's code, which can never be changed. The whole of it is compared: what stood behind the pointer would have the last word. */
export const pointsTo = (code: string): string | null => /^0x(?:363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3|3d3d3d3d363d3d37363d73([0-9a-f]{40})5af43d3d93803e602a57fd5bf3)$/.exec(code)?.slice(1).filter(Boolean).map((a) => `0x${a}`)[0] ?? null;
/** Where a replaceable coin keeps the address of its code, of a shared code, and of who may replace it. */
export const SLOTS = ["0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc", "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50", "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103"] as const;
/** Does it run code from elsewhere? */
export const borrows = (code: string): boolean => {
  const b = Buffer.from(code.slice(2), "hex");
  for (let i = 0; i < b.length; i++) { if (b[i] === 0xf4 || b[i] === 0xf2) return true; if (b[i]! >= 0x60 && b[i]! <= 0x7f) i += b[i]! - 0x5f; }
  return false;
};

export interface Read { code: string; /** What SLOTS hold: is anything there? */ kept: readonly boolean[] | null; /** Null: nobody to ask, or no answer. */ owner: string | null; /** What BEGUN holds, for one made from shared code: is anything there? */ begun?: boolean }
export type Verdict = [answer: CoinAnswer, value: string | null];
const NOBODY = /^0x0{36}(?:0000|dead)$/i;
export function whatItLets(x: Read): { mint: Verdict; stop: Verdict } {
  const read = READ.find((r) => r.shapes.includes(codeShape(x.code, r.own)));
  if (read) return { mint: read.begins && !x.begun ? ["unknown", "it may not have begun yet"] : ["no", `all made at the start (${read.name})`], stop: read.ownerStops ? ["unknown", "its owner can close a pool"] : ["no", `nothing in its code can (${read.name})`] };
  if (x.kept && (x.kept[1] || (x.kept[0] && x.kept[2]))) return { mint: ["yes", "its code can be replaced"], stop: ["yes", "its code can be replaced"] };
  const has = answersTo(x.code), inCharge = x.owner !== null && !NOBODY.test(x.owner);
  const said = (names: Map<string, string>): Verdict => {
    const found = [...names].find(([k]) => has.has(k))?.[1];
    return found ? [inCharge ? "yes" : "unknown", inCharge ? `${found} is in its code` : `${found} is in its code, its owner is gone or not known`] : ["unknown", "its code is not one that was read"];
  };
  return { mint: said(MAKES), stop: said(STOPS) };
}
