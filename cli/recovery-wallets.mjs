/** Local wallet discovery. A file in one wallet home cannot select the other wallet. */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
/** Where the vault for new coins may be for a key that was typed: the factory that any permission kept here names, of the same network. Empty: nobody here knows, and then nobody looks. */
export function newCoinsFor(wallets, chainId) {
  const named = wallets.filter((w) => w.purpose === "spot" && w.g.chainId === chainId).map((w) => w.g.trencherFactoryAddress);
  return { vault: "", factory: [...named, process.env.NEXT_PUBLIC_TRENCHER_FACTORY].find((a) => /^0x[0-9a-fA-F]{40}$/.test(a ?? "")) ?? "" };
}
/** Not a coin: the engine could not read which coins that vault gave back (worker/src/recover.ts). */
const PAST = "what the vault for new coins gave back";
/** What the chain carried out, and what it left: the plan from before it says neither. */
export function settled(result) {
  const wei = BigInt(result.nativeSweptWei ?? "0"), went = (result.balances ?? []).map((b) => `${b.amount} ${b.symbol}`);
  if (wei > 0n) went.push(`${(Number(wei) / 1e18).toFixed(6)} ETH`);
  return { went: went.join(", "), stayed: [...new Set([...(result.skipped ?? []).map((s) => s.symbol), ...(result.unreadable ?? []).filter((u) => u !== PAST)])].join(", ") };
}
export async function recoveryWallets(home) {
  const wallets = [], unread = [], seen = new Map();
  for (const purpose of ["spot", "perps"]) {
    const walletHome = purpose === "spot" ? home : path.join(home, "accounts", "perps");
    const read = async (file, active) => {
      try {
        const g = JSON.parse(await readFile(file, "utf8"));
        const actual = g?.purpose === undefined ? "spot" : g.purpose;
        if (actual !== purpose || !/^0x[0-9a-fA-F]{40}$/.test(g?.smartAccount ?? "") ||
            !Number.isSafeInteger(g?.chainId) || g.chainId <= 0) throw new Error("invalid wallet");
        const id = `${purpose}:${g.chainId}:${g.smartAccount.toLowerCase()}`;
        const first = seen.get(id);
        if (!first) { seen.set(id, g); wallets.push({ g, purpose, home: walletHome, active }); }
        // A permission made anew from the key alone does not say where new coins lie. The one that it replaced does, for the same account.
        else if (!first.trencherVaultAddress && !first.trencherFactoryAddress) for (const k of ["trencherVaultAddress", "trencherFactoryAddress"]) if (g[k]) first[k] = g[k];
      } catch (e) { if (e?.code !== "ENOENT") unread.push({ purpose, file }); }
    };
    await read(path.join(walletHome, "grant.json"), true);
    const archive = path.join(walletHome, "grants");
    try {
      for (const entry of (await readdir(archive)).sort()) if (entry.endsWith(".json")) await read(path.join(archive, entry), false);
    } catch (e) { if (e?.code !== "ENOENT") unread.push({ purpose, file: archive }); }
  }
  return { wallets, unread };
}
