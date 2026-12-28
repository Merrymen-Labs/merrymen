/** WHAT LEAVES AND WHAT STAYS, worked out once for the list, for the question before the bow and for the picture. Pure. */
import { NEW_COIN_PAST, NEW_COIN_VAULT, ofNewCoins, stepsOut, type NewCoins } from "../../logic/new-coins";
import { plainly, UNREACHED } from "../../logic/plainly";
import type { useRecover } from "../../logic/useRecover";
import type { LaunchVault } from "./launch-vault";
import type { NameOf } from "./names";
import type { MONEY } from "./words";

type Look = Pick<ReturnType<typeof useRecover>, "balances" | "classHoldings" | "otherVaults" | "classVaults" | "unreadable" | "ethLeg"> & Partial<Pick<ReturnType<typeof useRecover>, "needEther" | "ethUnread">> & { newCoinVault?: NewCoins | null };
export type Thing = {
  key: string; /** What the way out calls it, and what a person calls it. */ label: string; coin: string; /** Only the coin itself says that this is its name: its address stands beside it. */ own: boolean; address?: string;
  /** As the chain has it; null where the engine could not say how much. */ n: string | null; note?: string;
};
export type Bag = {
  /** From the account itself. */ goes: Thing[];
  /** From the separate vault that is emptied with the same press. */ vault: Thing[];
  /** From the launch vault, emptied with it too. */ fresh: Thing[];
  /** How many transactions all of that takes. */ steps: number;
  eth: { goes: string; stays: string } | null;
  /** In yet another vault: not this time. */ later: Thing[];
  /** The account's own ETH would have to pay for bringing it, and there is not enough. */ dry: Thing[]; /** Or nobody could read whether there is. */ dryUnread: boolean;
  /** What stays in the launch vault: only where the look itself said nothing about it. */ launch: LaunchVault; /** What nobody could read. */ unread: string[];
  /** Whatever the vaults have to say for themselves. */ notes: string[];
  /** Nothing is known to stay behind and everything was read, the vaults' own past too. Only then may the bow say "all". */ all: boolean;
};

/** "1063408.120000" is 1,063,408.12: every digit that counts and no other. Anything that is not a plain number stays as the engine wrote it. */
export function exact(amount: string): string | null {
  if (amount === "unknown") return null; const m = /^(\d+)(?:\.(\d+))?(?: raw units)?$/.exec(amount.trim()); if (!m) return amount;
  const rest = (m[2] ?? "").replace(/0+$/, ""); return m[1]!.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+$)/g, ",") + (rest ? `.${rest}` : "");
}
type Raw = { symbol: string; amount: string; token?: string; address?: string; note?: string };
const asCalled: NameOf = (label) => ({ name: label, own: false });

export function bagOf(r: Look, launch: LaunchVault, nameOf: NameOf = asCalled): Bag {
  const things = (list: readonly Raw[]): Thing[] => list.map((b, i) => { const address = b.token ?? b.address, c = nameOf(b.symbol, address); return { key: address ?? `${b.symbol} ${i}`, label: b.symbol, coin: c.name, own: c.own, address, n: exact(b.amount), note: b.note }; });
  const later = things(r.otherVaults.flatMap((v) => v.holdings)), unread = r.unreadable.filter((u) => u !== NEW_COIN_VAULT), notes = r.classVaults.flatMap((v) => (v.note ? [v.note] : []));
  const vault = things(r.classHoldings), fresh = things(r.newCoinVault?.holdings ?? []), dry = things(r.needEther ?? []), stays: LaunchVault = r.newCoinVault === undefined ? launch : { state: r.newCoinVault && !r.newCoinVault.vault ? "unread" : "none" };
  return {
    goes: things(r.balances), vault, fresh, steps: stepsOut(vault.length, fresh.length), eth: r.ethLeg ? { goes: exact(r.ethLeg.recoverable)!, stays: exact(r.ethLeg.reserve)! } : null, later, dry, dryUnread: !!r.ethUnread, launch: stays, unread,
    notes, all: stays.state === "none" && !later.length && !dry.length && !unread.length && !notes.length,
  };
}
/** Discs for the picture: what goes stands in the bag, what stays lies beside it. */
export function pictureOf(b: Bag) {
  const disc = (t: Thing) => ({ id: t.key, tag: t.coin.replace(/^\$/, "").slice(0, 6), seed: t.key }), all = [...b.goes, ...b.vault, ...b.fresh], goes = all.filter((t, i) => all.findIndex((u) => u.key === t.key) === i).map(disc);
  return { goes: (b.eth ? [...goes.slice(0, 7), { id: "eth", tag: "ETH", seed: "eth" }] : goes.slice(0, 8)), stays: [...b.later, ...b.dry].map(disc).slice(0, 4) };
}

type Words = { word: keyof typeof MONEY } | { text: string };
const NOTES: [RegExp, keyof typeof MONEY][] = [[/^Morpho vault shares, shown at/, "nSavings"], [/^Morpho vault shares/, "nSavingsNo"], [/would not state its decimals/, "nRaw"], [/history could not be read in full|could not be decoded/, "nShort"]];
/** The engine's own remarks in our words. One that nobody foresaw stays as it was written: it is about somebody's money. */
export function noteWord(note: string): Words { const known = NOTES.find(([r]) => r.test(note)); return known ? { word: known[1] } : { text: note }; }

/** What the engine calls a thing it could not read, in our words. A coin keeps its own name. */
export function unreadName(label: string, nameOf: NameOf = asCalled): { word: keyof typeof MONEY; coin?: string } | { coin: string } {
  if (/^eth$/i.test(label)) return { word: "uEth" }; if (label === "gas price") return { word: "uFee" }; if (label === "vault value") return { word: "uSavings" };
  if (/^class vault/.test(label)) return { word: "uVault" }; if (label === "the account") return { word: "uAccount" }; if (label === NEW_COIN_VAULT || label === NEW_COIN_PAST) return { word: "uLaunch" };
  if (ofNewCoins(label)) return { word: "uLaunchCoin", coin: nameOf(label.slice(0, -` in ${NEW_COIN_VAULT}`.length)).name }; return { coin: nameOf(label).name };
}

/** Why one coin would not move, without the machinery around it. Null: it gave no reason. */
export function whyStuck(reason: string): string | null {
  const m = /following reason:\s*(.+?)\s*(?:Contract Call|Request Arguments|Version:|$)/i.exec(reason), said = (m ? m[1]! : /revert|contract call|did not go through/i.test(reason) ? "" : reason).trim().replace(/[\s.:]+$/, "");
  return said && !/^0x[0-9a-f]*$/i.test(said) ? said : null;
}
/** It can come along next time: the engine says so itself. */
export const onceMore = (reason: string) => /once more for it|rerun this command/i.test(reason);
/** Another press brings it only when there is more ETH in the account: until then each one ends the same way. */
export const needsEther = (reason: string) => /not enough ETH in your account/.test(reason);
/** Why one coin stayed, in our words where the reason is the engine's own. */
export function stuckWord(reason: string): { word: keyof typeof MONEY } | { text: string } {
  if (needsEther(reason)) return { word: "stuckGas" }; if (onceMore(reason)) return { word: "stuckLater" }; if (/does not let itself be moved|turns back every operation/.test(reason)) return { word: "stuckNo" };
  const why = whyStuck(reason); return why ? { text: why } : { word: "noReason" };
}
/** What is said when a try ended before anything went to that address. Null: the sentence that came is said as it is. */
export function endedWord(error: string): { say: keyof typeof MONEY; why: keyof typeof MONEY } | null {
  if (error.startsWith("recovery UserOp reverted on-chain: ")) return { say: "chainNo", why: "chainNoWhy" };
  if (error.startsWith("refusing to continue: the class vault sweep you approved failed")) return { say: "vaultNo", why: "vaultNoWhy" };
  if (error.startsWith("a first step was sent, operation ")) return { say: "vaultNo", why: "firstWhy" }; return null;
}

/** The fee was to be paid by the house, and it was not. Whether the account's own ETH can pay it instead decides what is offered. */
export const NOBODY_PAID = /^refusing to recover: nobody (paid|pays) the network fee/, OWN_CAN_PAY = /^refusing to recover: nobody paid the network fee .*and the ETH in your account can pay it\. Nothing was sent\.$/, OWN_UNREAD = /^refusing to recover: nobody paid the network fee .*and the ETH in your account could not be read\. Nothing was sent\.$/;
const RAW: [RegExp, keyof typeof MONEY][] = [[OWN_CAN_PAY, "rawFeeOwn"], [OWN_UNREAD, "rawFeeUnread"], [NOBODY_PAID, "rawFee"], [/^nothing was sent: the network fee is only paid to your own wallet, and the ETH/, "gasUnread"], [/^nothing was sent: the network fee is only paid to your own wallet/, "feeElse"], [/^that isn't a 32-byte owner key/, "rawKey"], [/^no owner key/, "rawNoKey"], [/^this browser doesn't hold that wallet|^(this wallet has )?no owner signer|^recovery needs an owner that can sign/, "rawNotHere"], [/^this key does not control the account shown|^this owner controls /, "rawOther"], [/^could not start recovery|^the site would not issue a recovery ticket/, "rawShut"], [/^couldn't reach the recovery service/, "rawAway"], [/^couldn't read that wallet|wallet grant could not be read/, "rawUnread"], [/^enter a valid destination|^destination is not a valid/, "rawTo"], [/^check what's in it first|^nothing was sent\. Check what's in it/, "rawLook"], [/^recovery needs a bundler/, "rawBundler"], [/^recovery failed\.$/, "rawNo"]];
/** What the way out answers, in our words. A sentence that nobody foresaw stays as it came: it is about somebody's money. */
export function saidOf(error: string, say: (key: keyof typeof MONEY) => string): string {
  const known = RAW.find(([r]) => r.test(error)); if (known) return say(known[1]);
  const left = plainly(error.replace(/^refusing to (recover|sweep): /, "")); return left === UNREACHED ? say("rawChain") : left.charAt(0).toUpperCase() + left.slice(1);
}
