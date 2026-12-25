"use client";
// Which vault programs are trusted, and the one press that opens the key's own window, are in @/world/logic/useSolanaRecovery,
// with the reasons. This only draws it.
import { useSolanaRecovery } from "@/world/logic/useSolanaRecovery";

/**
 * The recovery tool reads its RPC from MERRYMEN_SOLANA_RECOVER_RPC (worker/src/solana-recover-command.ts):
 * a provider's URL carries its API key, and a command line stays in shell history and ps. So the card's
 * commands carry no --rpc, and say how to set the variable without typing the URL into a command.
 */
function RecoverRpcFirst() {
  return <p>First put a Solana mainnet HTTPS RPC endpoint you trust in <code>MERRYMEN_SOLANA_RECOVER_RPC</code>, without typing it into a command (a provider&apos;s URL carries its API key, and command lines stay in your shell history): in bash or zsh run <code>read -rs MERRYMEN_SOLANA_RECOVER_RPC; export MERRYMEN_SOLANA_RECOVER_RPC</code>, paste the URL and press Enter. Then run:</p>;
}
function RecoverRpcPublicOnly() {
  return <>Use <code>--rpc &lt;https-url&gt;</code> instead only for a public URL with no API key in it.</>;
}

export function SolanaRecovery({ owner, programId, vault, exportKey }: {
  owner: string; programId: string; vault: string;
  exportKey: () => Promise<void>;
}) {
  const {
    understood, setUnderstood, busy, error, closed, open, sha, cannotExport,
  } = useSolanaRecovery({ programId, exportKey });
  return <div className="solana-card"><h2>Back up your owner key</h2>
    <p>Your vault answers to your owner wallet, not to Merrymen: its key alone can revoke every trading session and withdraw your vault balances. Privy can show you this key in its own window so you can keep an offline copy in case Merrymen or this site is ever unavailable.</p>
    <p>Owner wallet: <span className="solana-address">{owner}</span></p>
    <p>Vault program: <span className="solana-address">{programId}</span></p>
    {sha && <p>Released program binary SHA-256: <span className="solana-address">{sha}</span></p>}
    <p>Vault: <span className="solana-address">{vault}</span></p>
    <h3>Step 1: keep an offline copy of the key</h3>
    <p role="note" className="solana-warning">Anyone who has this key controls your owner wallet and everything in your vault, and a leaked key cannot be revoked. Privy shows it in its own secure window: Merrymen never sees it and will never ask for it. Store it offline only. Never paste it into a website, chat, email or support request, and never give it to any app or person offering to recover your funds.</p>
    <label><input type="checkbox" checked={understood} disabled={busy} onChange={(e) => setUnderstood(e.target.checked)} /> I understand that anyone with this key can take my funds.</label>
    {error && <p role="alert" className="solana-error">{error}</p>}
    <button disabled={cannotExport} onClick={open}>Export owner key with Privy</button>
    {closed && <p role="status">Privy&apos;s export window is closed. If you copied the key, store it offline and clear your clipboard.</p>}
    <p>This export only works while this site is up, so keep the offline copy before you need it.</p>
    {sha ? <>
      <h3>Step 2: recover without Merrymen</h3>
      <p>If Merrymen or this site is unavailable, the Merrymen command-line tool on your own computer revokes every trading session, waits until that is final, then withdraws your vault&apos;s USDG, wrapped SOL and spare SOL to your owner wallet.</p>
      <RecoverRpcFirst />
      <p><code className="solana-address">merrymen solana-recover --program {programId} --key-file - --send</code></p>
      <p>The key goes in on standard input (<code>--key-file -</code>), for example <code>pbpaste | merrymen solana-recover …</code> on a Mac, or from a file you delete afterwards. Never type the key into the command itself: command lines are kept in your shell history. <RecoverRpcPublicOnly /> Your owner wallet pays the network fees.</p>
      <p>To see the plan first, run it with <code>--owner {owner}</code> in place of <code>--key-file - --send</code>: nothing is signed or sent. With <code>--send</code> it signs only for a released Merrymen vault program, after checking that program&apos;s deployed binary against its released hash, built into the tool. If the tool says this program is not released, install the current Merrymen command-line tool and run the same command again.</p>
    </> : <>
      <h3>Step 2: check your vault without Merrymen</h3>
      <p>This vault program is not a released Merrymen vault program yet, so the Merrymen command-line tool does not sign for it. Until a release lists it, the tool on your own computer can show your vault, its balances and the transactions recovery would send, without your key.</p>
      <RecoverRpcFirst />
      <p><code className="solana-address">merrymen solana-recover --program {programId} --owner {owner}</code></p>
      <p>Nothing is signed or sent. <RecoverRpcPublicOnly /> Once this program is released, this card shows the command that signs with your key and recovers your vault.</p>
    </>}
  </div>;
}
