"use client";

/**
 * Paste an address, see what it holds. No key, no login, nothing to sign.
 *
 * WHY THE PAGE LOOKS LIKE THIS. The question behind almost every "I am locked
 * out" message is not "how do I withdraw" but "is my money still there, and
 * which of these addresses is my agent". Those are two different questions and
 * only the second one is hard, because there are three addresses in this system
 * and nothing has ever told people which is which. So the answer comes first,
 * in a sentence, and the balances come after it.
 *
 * NOTHING HERE CAN SPEND. `readAsOwner` builds its owner with
 * `ownerFromAddress`, whose signing methods throw by construction, so this page
 * could not authorise a transfer even if someone asked it to.
 */

import { useState } from "react";
import { formatUnits } from "viem";
import { isAddr, normalizeAddr } from "@/lib/address";
import { chainFor, readAddress, readAsOwner, verdictOf, type Lookup, type Reading } from "@/lib/account-lookup";
import { robinhoodChain, robinhoodTestnet } from "@merrymen/core";
import { Outside } from "@/world/places/outside/Outside";
import { Thing } from "@/world/places/outside/parts";
import type { Who } from "@/world/places/outside/pictures";
import { Address } from "@/world/kit/address";
import { Mist, Note, Paper } from "@/world/kit/paper";
import { Pegs } from "@/world/kit/pegs";
import { Plate } from "@/world/kit/plate";
import { Quill } from "@/world/kit/quill";
import { Row, Rows } from "@/world/kit/rows";

const MAINNET = robinhoodChain.id;
const TESTNET = robinhoodTestnet.id;

const fmtEth = (wei: bigint | null) => (wei === null ? "unreadable" : `${formatUnits(wei, 18)} ETH`);

function ReadingCard({
  title,
  note,
  reading,
  extra,
}: {
  title: string;
  note: string;
  reading: Reading;
  extra?: { label: string; rows: { symbol: string; amount: string }[] };
}) {
  const nothing = reading.holdings.length === 0 && (reading.nativeWei === null || reading.nativeWei === 0n);
  return (
    <section className="o-part">
      <h3>{title}</h3>
      <Address value={reading.address} label={note} />
      <p className="o-quiet">
        {reading.deployed === null
          ? "deployment unknown"
          : reading.deployed
            ? "contract deployed"
            : "not deployed"}
      </p>

      {nothing && !extra?.rows.length ? (
        <p>Nothing held here.</p>
      ) : (
        <Rows label={title}>
          {reading.holdings.map((h) => (
            <Row key={h.address} title={h.symbol} right={h.amount} />
          ))}
          {reading.nativeWei !== null && reading.nativeWei > 0n && (
            <Row title="ETH (gas)" right={fmtEth(reading.nativeWei)} />
          )}
          {extra?.rows.map((r) => (
            <Row key={`${extra.label}-${r.symbol}`} title={r.symbol} under={extra.label} right={r.amount} />
          ))}
        </Rows>
      )}

      {reading.unreadable.length > 0 && (
        <Note tone="warn">
          Could not read: {reading.unreadable.join(", ")}. That is not the same as empty — the chain did
          not answer, so this list is incomplete. Try again before concluding anything.
        </Note>
      )}
    </section>
  );
}

/**
 * The sentence, decided by `verdictOf` and only rendered here.
 *
 * The distinction that matters most is the last one: an address that derives an
 * account which was never deployed is almost always someone's SIGN-IN wallet,
 * not their owner key — and telling them that is the whole reason this page
 * exists.
 */
function Verdict({ l }: { l: Lookup }) {
  const v = verdictOf(l);
  const derived = l.asOwner?.derived;

  if (v.kind === "both" || v.kind === "owner") {
    return (
      <Paper>
        <h2 className="mw-paper-title">This looks like an owner address.</h2>
        <p>
          It controls the account <code>{derived}</code>, and that account holds what is listed below.
        </p>
        <p>
          If you were shown a recovery key when you made this agent, that is the private key
          for <code>{l.input}</code>. Run <code>npx merrymen recover</code> and paste it there.
          Keep the key until the block explorer shows the account empty: versions before 0.21.0 leave
          ETH and some coins behind, and this page lists only the tokens it knows.
        </p>
        <p>
          If you were not shown one, there is no key to look for: the wallet you sign in with is the
          owner. Sign in at <a href="https://app.merrymen.dev">app.merrymen.dev</a> and
          use <strong>Money, Take money out</strong>.
        </p>
      </Paper>
    );
  }

  if (v.kind === "account") {
    return (
      <Paper>
        <h2 className="mw-paper-title">This looks like an agent account.</h2>
        <p>The smart account itself, holding what is listed below.</p>
        <p>
          A smart account cannot sign for itself — moving these funds needs its owner, which is a
          different address. If you were shown a recovery key when you made the agent, that key is the
          owner. If you were not, the wallet you sign in with is: use <strong>Money, Take money out</strong>.
        </p>
      </Paper>
    );
  }

  if (v.kind === "unreadable") {
    return (
      <Paper>
        <h2 className="mw-paper-title">The chain did not answer.</h2>
        <p>
          Some balances could not be read, so nothing here should be taken as “empty”. Try again in a
          moment, or switch chain if the agent is on the other one.
        </p>
      </Paper>
    );
  }

  if (v.kind === "empty-deployed") {
    return (
      <Paper>
        <h2 className="mw-paper-title">This account exists, and is empty.</h2>
        <p>
          There is a contract deployed here, so it has been used — the balances are genuinely zero
          rather than never created. Funds have already moved out, or the agent is on the other chain.
        </p>
      </Paper>
    );
  }

  // Nothing, and nothing deployed either — the case that sends people looking
  // for a support backdoor that does not exist.
  return (
    <Paper>
      <h2 className="mw-paper-title">Nothing is on the chain for this address.</h2>
      <p>
        Read as an owner it derives <code>{derived}</code>, which has no contract and no balance; read
        as an account it holds nothing either.
      </p>
      <p>
        An agent that has only practised, or was never funded, reads this way too: its account is
        created on the chain with its first real operation. If you were shown
        a <strong>recovery key</strong> when you made the agent, that key is its owner and the wallet
        you sign in with is not. Look for that key, or open <a href="/you#keys">Keys</a> in the
        same browser profile you created the agent in, where it can still be revealed.
      </p>
    </Paper>
  );
}

/** Whoever stands on the page looks for it, and then shows what came of it. */
function looksLike(result: Lookup | null, settled: boolean): Who {
  if (!result) return "peer";
  if (!settled) return "think";
  const { kind } = verdictOf(result);
  return kind === "both" || kind === "owner" || kind === "account" ? "wrenThumb" : "wrenPalms";
}

export function LookupClient() {
  const [value, setValue] = useState("");
  // Widened deliberately: `useState(MAINNET)` infers the literal 4663, and the
  // testnet radio then fails to typecheck against its own state setter.
  const [chainId, setChainId] = useState<number>(MAINNET);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Lookup | null>(null);
  // The verdict needs BOTH readings. Rendering it while one is still in flight
  // would tell someone "nothing was ever created here" about an account whose
  // balance is still loading, which is the single worst sentence to get wrong.
  const [settled, setSettled] = useState(false);

  /**
   * The two readings run SEPARATELY and render as they land.
   *
   * Awaiting both took about thirty seconds on chain 4663, because deriving an
   * account also scans for a class vault over a very large block range. Someone
   * who pasted their account address watched a spinner for half a minute to see
   * a balance that had been ready in two — and a page for people who think
   * their money is gone is the worst possible place to look broken.
   */
  async function run() {
    const addr = normalizeAddr(value);
    if (!isAddr(addr)) {
      setError("That is not an address. Paste a 0x address, 42 characters.");
      return;
    }
    const address = addr as `0x${string}`;
    setBusy(true);
    setError(null);
    setResult(null);
    setSettled(false);

    let chain;
    try {
      chain = chainFor(chainId);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
      return;
    }

    const base: Lookup = {
      input: address,
      chainId,
      asOwner: null,
      ownerError: null,
      asAccount: null,
      accountError: null,
    };
    setResult(base);

    // Merged into whatever is already on screen, so the slower half cannot
    // clobber the faster one when it finally arrives.
    const merge = (patch: Partial<Lookup>) =>
      setResult((prev) => ({ ...(prev ?? base), ...patch }));

    const direct = readAddress(chain, address)
      .then((asAccount) => merge({ asAccount }))
      .catch((e: unknown) => merge({ accountError: e instanceof Error ? e.message.split("\n")[0]! : String(e) }));

    const owner = readAsOwner(chain, address)
      .then((asOwner) => merge({ asOwner }))
      .catch((e: unknown) => merge({ ownerError: e instanceof Error ? e.message.split("\n")[0]! : String(e) }));

    await Promise.all([direct, owner]);
    setSettled(true);
    setBusy(false);
  }

  return (
    <Outside title="What is in this account?" who={looksLike(result, settled)} long>
      <p>
        Paste any address — your agent&rsquo;s account, or the owner it was created from — and this
        reads the chain and tells you which one it is and what it holds. No sign-in, no key, and
        nothing here can move funds.
      </p>

      <form
        className="o-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <Quill
          label="Address to look up"
          quiet
          value={value}
          onChange={setValue}
          placeholder="0x…"
          autoComplete="off"
          error={error}
        />
        <div className="o-acts">
          <Plate onPress={() => void run()} busy={busy}>
            {busy ? "reading the chain…" : "look it up"}
          </Plate>
          <Pegs
            label="Chain"
            value={String(chainId)}
            onPick={(id) => setChainId(Number(id))}
            options={[
              { id: String(MAINNET), label: `mainnet · ${MAINNET}` },
              { id: String(TESTNET), label: `testnet · ${TESTNET}` },
            ]}
          />
        </div>
      </form>

      {result && (
        <div aria-live="polite">
          {settled ? (
            <Verdict l={result} />
          ) : (
            <Mist>reading the chain — the owner derivation scans for a class vault and can take about half a minute.</Mist>
          )}

          {result.asOwner && (
            <ReadingCard
              title="Read as an owner → the account it derives"
              note="the ERC-4337 account this address controls"
              reading={result.asOwner.reading}
              {...(result.asOwner.classHoldings.length > 0
                ? {
                    extra: {
                      label: "in class vault",
                      rows: result.asOwner.classHoldings.map((h) => ({ symbol: h.symbol, amount: h.amount })),
                    },
                  }
                : {})}
            />
          )}
          {result.ownerError && (
            <Note tone="warn">Could not derive an account from this address: {result.ownerError}</Note>
          )}

          {result.asAccount && (
            <ReadingCard
              title="Read as an account → the address itself"
              note="balances held directly at this address"
              reading={result.asAccount}
            />
          )}
          {result.accountError && (
            <Note tone="warn">Could not read this address directly: {result.accountError}</Note>
          )}
        </div>
      )}

      <section className="o-part">
        <h2>Three addresses people mix up</h2>
        <dl className="o-things">
          <Thing art="door" name="The wallet you sign in with">
            If you were never shown a recovery key, this wallet is also the owner: it can always
            move the money. If you were shown one, it only says which agent is yours.
          </Thing>
          <Thing art="key" name="The owner key">
            What controls the account. If you were shown a <strong>recovery key</strong> when you
            made the agent, that is it, and it is not your sign-in wallet.
          </Thing>
          <Thing art="chestShut" name="The agent account">
            The smart account that holds the money. It is an ERC-4337 contract, not a normal wallet,
            so importing the owner key into MetaMask shows an <em>empty</em> wallet — the key derives
            a different address from the account.
          </Thing>
        </dl>
        <p>
          With the recovery key, <code>npx merrymen recover</code> sweeps the account to any wallet
          you name. It runs on your machine and the key never leaves it. Keep the key until the
          block explorer shows the account empty. The key is never sent to our
          servers, so if it is lost and the browser profile that created it is gone, nobody can
          recover the account — including us.
        </p>
      </section>
    </Outside>
  );
}
