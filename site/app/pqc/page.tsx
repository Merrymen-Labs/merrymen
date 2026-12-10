import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Going post-quantum",
  description:
    "Where merrymen relies on elliptic-curve signatures today, what a quantum computer would and wouldn't break, and the order in which merrymen is moving its keys to post-quantum signatures.",
};

/**
 * A PLAN, NOT A CLAIM. Nothing in merrymen is post-quantum yet, and this page
 * must never read as if it were: every row in INVENTORY describes what ships
 * today, and every step in PLAN carries its real status. When a step ships,
 * change its status here in the same change that ships it.
 *
 * Facts this page leans on, so they can be checked:
 *   - owner and session keys are ECDSA/secp256k1 on Kernel v3.3 accounts
 *     (web/src/lib/session.ts: signerToEcdsaValidator, toECDSASigner);
 *   - sealed session keys and API keys are AES-256-GCM (worker/src/store-crypto.ts);
 *   - sign-in sessions, recovery tickets and partner links are HMAC-SHA-256
 *     (web/src/lib/auth.ts, recovery-ticket.ts, partner-*.ts);
 *   - the permission wall is a call policy, separate from the signer
 *     (packages/core/src/wall.ts).
 */

const INVENTORY = [
  {
    what: "Your owner key",
    detail: "The wallet you sign in with. It controls the smart account and can always move the money.",
    today: "ECDSA on secp256k1",
    exposure: "Breakable by a large quantum computer. The most important key to move.",
  },
  {
    what: "Your agent's key",
    detail: "The session key the agent trades with, minted fresh at every renewal.",
    today: "ECDSA on secp256k1",
    exposure:
      "Breakable too, but bounded: a forged agent key still can't leave the wall's caps, assets, recipients or expiry.",
  },
  {
    what: "The permission wall",
    detail: "The caps, assets and recipients the account contract enforces on the agent's key.",
    today: "Rules checked by the contract, not a key",
    exposure: "Unaffected. The wall keeps holding whatever signs behind it.",
  },
  {
    what: "Keys we store for you",
    detail: "A hosted agent's session key and your API keys, sealed at rest.",
    today: "AES-256-GCM",
    exposure: "Fine. Quantum attacks only halve symmetric strength, and 256-bit keys keep a wide margin.",
  },
  {
    what: "Sign-in sessions, recovery tickets, partner links",
    detail: "Server-issued tokens that prove they came from us.",
    today: "HMAC-SHA-256",
    exposure: "Fine, for the same reason.",
  },
  {
    what: "The chain itself",
    detail: "Robinhood Chain transactions, the bundler and the ERC-4337 EntryPoint.",
    today: "ECDSA on secp256k1",
    exposure: "Outside merrymen. It moves when the chain and the Ethereum ecosystem move.",
  },
];

const SIZES = [
  { scheme: "ECDSA secp256k1 (today)", standard: "—", key: "33 B", sig: "64–65 B" },
  { scheme: "ML-DSA-44", standard: "FIPS 204", key: "1,312 B", sig: "2,420 B" },
  { scheme: "Falcon-512 (FN-DSA)", standard: "FIPS 206, being finalised", key: "897 B", sig: "~666 B" },
  { scheme: "SLH-DSA-SHA2-128s", standard: "FIPS 205", key: "32 B", sig: "7,856 B" },
];

const PLAN = [
  {
    status: "Done",
    title: "Know what we're moving",
    body: "The inventory above: every place merrymen signs, encrypts or authenticates, and which of them a quantum computer would break. Only the two signing keys and the chain need to change.",
  },
  {
    status: "Planned",
    title: "Post-quantum agent keys",
    body: "A session-key signer that verifies a NIST post-quantum signature on-chain, sealed behind the same wall as today. The cost is the hard part: the key and signature are tens of times larger than ECDSA's, and the first operation of every key carries its whole install, so the gas budget for that operation has to fit them. ML-DSA and Falcon are the candidates.",
  },
  {
    status: "Planned",
    title: "A post-quantum way to own your account",
    body: "A post-quantum validator added beside your ECDSA owner key: a second way to authorise your account that a quantum computer can't forge. Once it works, you can retire the ECDSA key. A hash-based scheme like SLH-DSA suits a key used rarely, such as for recovery: large signatures, very conservative security assumptions.",
  },
  {
    status: "Following",
    title: "The chain underneath",
    body: "The bundler, the EntryPoint and Robinhood Chain itself sign with ECDSA. Their move follows Ethereum's own post-quantum roadmap, and merrymen will adopt each piece as it lands.",
  },
];

export default function PqcPage() {
  return (
    <div className="wrap" style={{ maxWidth: 820, padding: "40px 24px 80px" }}>
      <article className="doc-body">
        <h1>Going post-quantum</h1>
        <p className="doc-lead">
          Your agent&apos;s money sits behind elliptic-curve signatures, like nearly everything on-chain. A
          large enough quantum computer would break them. This is how merrymen is moving off them, in what
          order, and what is and isn&apos;t done.
        </p>

        <div className="callout warn">
          <strong>Straight about where this stands:</strong> nothing in merrymen is post-quantum yet. Every
          key that can move money, your owner key and your agent&apos;s key, is an ECDSA key on secp256k1.
          No quantum computer known today can break one. This page is the plan, and it will say when each
          step ships.
        </div>

        <h2>What a quantum computer breaks, and what it doesn&apos;t</h2>
        <ul>
          <li>
            <strong>Elliptic-curve signatures break.</strong> Shor&apos;s algorithm, on a large enough quantum
            computer, recovers a private key from its public key. secp256k1, the curve behind Ethereum and
            Robinhood Chain wallets, is in that set.
          </li>
          <li>
            <strong>Hashes and symmetric encryption hold.</strong> Grover&apos;s algorithm only halves their
            effective strength, so SHA-256, HMAC-SHA-256 and AES-256 keep a comfortable margin.
          </li>
          <li>
            <strong>On-chain, the risk is forgery, not decryption.</strong> A key&apos;s public half is visible
            once it has signed. The danger is someone signing as you later, not someone reading what you did
            before.
          </li>
          <li>
            <strong>The replacements are standardised.</strong> NIST published ML-KEM (FIPS 203), ML-DSA
            (FIPS 204) and SLH-DSA (FIPS 205) in August 2024, and Falcon is being finalised as FN-DSA (FIPS
            206).
          </li>
        </ul>

        <h2>Where merrymen uses what today</h2>
        <div style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>What</th>
              <th>Today</th>
              <th>Against a quantum computer</th>
            </tr>
          </thead>
          <tbody>
            {INVENTORY.map((row) => (
              <tr key={row.what}>
                <td>
                  <strong>{row.what}</strong>
                  <br />
                  {row.detail}
                </td>
                <td>{row.today}</td>
                <td>{row.exposure}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        <h2>Why merrymen can move without moving your money</h2>
        <ul>
          <li>
            <strong>Who may sign is a module.</strong> Every merrymen agent trades from a Kernel smart account (ERC-4337).
            The signer it trusts is a validator plugged into the account, so the account can change it without
            changing its address. Moving off ECDSA should not mean moving your money.
          </li>
          <li>
            <strong>The wall doesn&apos;t care who signs.</strong> The caps, assets and recipients your agent is
            held to are a policy the account contract checks, separate from the key. A post-quantum agent key
            sits behind the same wall.
          </li>
          <li>
            <strong>Agent keys already rotate.</strong> Every renewal mints a fresh key with an expiry. A
            post-quantum agent key is a change to what a renewal mints, not a migration.
          </li>
        </ul>

        <h2>The plan, in order</h2>
        <div className="gov-list">
          {PLAN.map((step) => (
            <div key={step.title} className="gov-item">
              <span className="gov-tag">{step.status}</span>
              <div>
                <div className="gov-title">{step.title}</div>
                <p className="gov-body">{step.body}</p>
              </div>
            </div>
          ))}
        </div>

        <h2>Why it isn&apos;t a one-line change</h2>
        <p>
          Post-quantum keys and signatures are much larger than ECDSA&apos;s, and on a blockchain every byte is
          paid for:
        </p>
        <div style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>Scheme</th>
              <th>Standard</th>
              <th>Public key</th>
              <th>Signature</th>
            </tr>
          </thead>
          <tbody>
            {SIZES.map((s) => (
              <tr key={s.scheme}>
                <td>{s.scheme}</td>
                <td>{s.standard}</td>
                <td>{s.key}</td>
                <td>{s.sig}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <p>
          Checking an ECDSA signature is built into the chain and cheap. Checking a post-quantum one means
          running the algorithm inside a contract, which costs far more gas. Getting that cost to something an
          agent can pay on every trade is the real work in the plan above.
        </p>

        <h2>What you can do today</h2>
        <ul>
          <li>
            <strong>Nothing urgent.</strong> No known quantum computer can break your keys today.
          </li>
          <li>
            <strong>Keep permissions short-lived.</strong> A shorter expiry is a smaller window for any key to
            be misused, quantum or not. You choose it each time you{" "}
            <Link className="link" href="/docs#wallet">
              sign your agent&apos;s permission
            </Link>
            .
          </li>
          <li>
            <strong>Treat the agent&apos;s account like a hot wallet.</strong> Keep amounts small and the owner
            key backed up, as the{" "}
            <Link className="link" href="/docs">
              docs
            </Link>{" "}
            already say.
          </li>
        </ul>

        <h2>Questions</h2>
        <h3>Will my agent&apos;s address change?</h3>
        <p>
          That&apos;s what the design avoids: Kernel accounts swap their validator in place. If a step ever
          needs a new address, this page will say so before it ships.
        </p>
        <h3>Will I have to sign again?</h3>
        <p>
          Yes, once for each key that moves. A post-quantum agent key is a new permission, like any renewal,
          and adding a post-quantum owner key is something only you can authorise.
        </p>
        <h3>When?</h3>
        <p>
          No dates yet. Each step ships when it&apos;s tested and affordable to run, and each one will be marked
          here when it does.
        </p>

        <div className="callout danger" style={{ marginTop: 32 }}>
          This page describes engineering plans, not guarantees. No system can promise security against
          attacks that don&apos;t exist yet, and nothing here is financial advice. See the{" "}
          <Link className="link" href="/terms">
            terms
          </Link>
          .
        </div>
      </article>
    </div>
  );
}
