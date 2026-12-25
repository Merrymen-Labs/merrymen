"use client";

import { useHolderLink, type ProofStanding } from "@/world/logic/useHolderLink";

export { unlinkedNote, type ProofStanding } from "@/world/logic/useHolderLink";

/**
 * LINK A WALLET THAT HOLDS $MERRYMEN, BY PROVING YOU CONTROL IT.
 *
 * "it can happen that you don't own tokens in your privy based wallet and you
 * have them somewhere else… the app should have the possibility to define the
 * holder address if it's not the 'default' privy wallet address."
 *
 * TWO WAYS TO SIGN, AND THE SECOND IS NOT A FALLBACK. An injected wallet in
 * this browser is the quick path. But the whole premise of this feature is that
 * the tokens are somewhere ELSE — which in practice means a hardware wallet, a
 * phone, or an account this browser has never seen. So the message is always
 * shown in full and a signature can always be pasted back. That path works from
 * any wallet on any device, and it is the one this was actually built for.
 *
 * NOTHING HERE IS TRUSTED. The address is recovered from the signature by
 * /api/holder; this component cannot assert who signed, only carry the bytes.
 */

/**
 * THE LINKED WALLET, AND THE TRUTH ABOUT WHETHER IT COUNTS.
 *
 * "Not counting" has two causes with opposite remedies, and one sentence for
 * both sent people the wrong way. A proof with NO claim — linked before claims
 * existed and not yet backfilled, or left behind by an unlink or re-link that
 * failed half-way — belongs to nobody else: signing once more is the whole
 * fix. Telling that owner it "already powers another account — unlink it
 * there" pointed at an account that did not exist. Only a claim held by
 * another account is "powers another", and even then the wallet's own
 * signature moves it here (once in any 24 hours). Unknown says only what is known.
 */
export function LinkedWallet({
  address,
  standing,
  busy,
  onRelink,
  onUnlink,
}: {
  address: string;
  standing: ProofStanding;
  busy: boolean;
  onRelink: () => void;
  onUnlink: () => void;
}) {
  const relink = (
    <button type="button" className="copy-btn" onClick={onRelink} disabled={busy}>
      link it again
    </button>
  );
  return (
    <div className="holder-linked">
      {standing === "counting" ? (
        <p>
          Your tier reads <span className="mono">{address}</span>, proved by a signature from that wallet.
        </p>
      ) : standing === "unclaimed" ? (
        <p>
          <span className="mono">{address}</span> is linked but not counting yet. Link it again — one more
          signature from it — and it counts here.
        </p>
      ) : standing === "claimed-elsewhere" ? (
        <p>
          <span className="mono">{address}</span> is linked but not counting here: it powers another merrymen
          account right now, and a wallet powers one at a time. Link it again with a fresh signature from it to
          move it here — a wallet can move once every 24 hours, and can always come back to the account it last left — or
          link a different wallet.
        </p>
      ) : (
        <p>
          <span className="mono">{address}</span> is linked, proved by a signature from that wallet.
        </p>
      )}
      {(standing === "unclaimed" || standing === "claimed-elsewhere") && relink}
      <button type="button" className="copy-btn" onClick={onUnlink} disabled={busy}>
        unlink
      </button>
    </div>
  );
}

export function HolderLink() {
  const {
    phase, linked, reads, standing, holder, setHolder, challenge, signature, setSignature, busy, error, note, start,
    signHere, submit, unlink, relink, copyMessage, cancel, signer, startBlocked, submitBlocked,
  } = useHolderLink();

  return (
    <div className="holder-link">
      {linked ? (
        <LinkedWallet
          address={linked.address}
          standing={standing}
          busy={busy}
          onRelink={relink}
          onUnlink={() => void unlink()}
        />
      ) : (
        <p className="mm-hint">
          {reads === "none"
            ? "The wallet you sign in with powers another merrymen account right now, so it does not count here. To bring it back, link it below with a signature from it. "
            : "By default your tier reads the wallet you sign in with. "}
          If your $MERRYMEN is somewhere else, name that wallet and prove it with a signature from it.
          A wallet powers one merrymen account at a time: signing for it here moves it from any other
          account. It can move once every 24 hours, and can always come back to the account it last left or to the
          account that signs in with it. Your agent&apos;s own account counts too. The wallet stays
          read-only — it is never a spend key and never joins your agent&apos;s permission.
        </p>
      )}

      {phase === "name" && (
        <div className="holder-row">
          <input
            className="mm-input mono"
            placeholder="0x… the wallet holding $MERRYMEN"
            value={holder}
            onChange={(e) => setHolder(e.target.value)}
          />
          <button
            type="button"
            className="copy-btn"
            disabled={startBlocked}
            onClick={() => void start()}
          >
            {linked ? "link a different wallet" : "link this wallet"}
          </button>
        </div>
      )}

      {phase === "sign" && challenge && (
        <div className="holder-challenge">
          <p className="mm-hint">
            Sign this exact message with <span className="mono">{signer}</span>.
            Any wallet works — extension, hardware, or a phone. It moves no funds. If this wallet
            powers another merrymen account, signing moves it here.
          </p>
          <textarea className="mm-input mono" readOnly rows={9} value={challenge.message} />
          <div className="holder-row">
            <button type="button" className="copy-btn" disabled={busy} onClick={() => void signHere()}>
              sign with my wallet
            </button>
            <button
              type="button"
              className="copy-btn"
              onClick={copyMessage}
            >
              copy message
            </button>
            <button type="button" className="copy-btn" onClick={cancel} disabled={busy}>
              cancel
            </button>
          </div>
          <input
            className="mm-input mono"
            placeholder="0x… paste the signature"
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
          />
          <button
            type="button"
            className="grant-btn"
            disabled={submitBlocked}
            onClick={() => void submit()}
          >
            {busy ? "checking…" : "finish linking"}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mm-danger">
          {error}
        </p>
      )}
      {note && !error && (
        <p role="status" className="mm-hint">
          {note}
        </p>
      )}
    </div>
  );
}
