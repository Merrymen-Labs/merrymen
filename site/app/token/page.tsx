import type { Metadata } from "next";
import Link from "next/link";
import { TokenCA } from "@/components/TokenCA";
import { Art, type ArtName } from "@/components/world/Art";
import { Page } from "@/components/world/Page";

export const metadata: Metadata = {
  title: "$MERRYMEN: energy and the Merry Circle",
  description:
    "What holding $MERRYMEN does: full daily energy for a hosted agent, a lower platform fee, a holder tier, a vote on the roadmap, and a bonus strategy pack. Utility only.",
};

/**
 * Utility only. No price, no returns, no buyback/burn. On the hosted service the
 * token buys CAPACITY (energy) as well as perks — say so plainly (token.ts
 * STANCE). Tier numbers mirror packages/core/src/token.ts and energy's
 * packages/core/src/energy.ts (the single sources of truth the app reads
 * on-chain); keep them in sync.
 */
const TIERS: readonly { art: ArtName; name: string; min: string; discount: string; perks: readonly string[] }[] = [
  {
    art: "acorn",
    name: "Villager of Sherwood",
    min: "10,000",
    discount: "10% off",
    perks: ["10% off the platform performance fee", "The Circle badge in the app", "1× vote on the roadmap"],
  },
  {
    art: "bow",
    name: "Merry Man",
    min: "100,000",
    discount: "25% off",
    perks: [
      "25% off the platform performance fee",
      "The bonus strategies (Even Keel and Dip Hunter)",
      "3× vote on the roadmap",
      "Priority in the queue",
    ],
  },
  {
    art: "star",
    name: "Lord of Sherwood",
    min: "1,000,000",
    discount: "50% off",
    perks: [
      "50% off the platform performance fee, the lowest we offer",
      "Every bonus strategy, and early access to new ones",
      "10× vote on the roadmap",
      "First look at features before they ship",
    ],
  },
];

export default function TokenPage() {
  return (
    <Page title={<span style={{ fontSize: ".84em" }}>$MERRYMEN</span>} who="a60" says="Nothing here is advice." toc
      lead="What holding it does for your agent, and what it doesn't do.">
      <div className="callout">
        <strong>$MERRYMEN is your agent&apos;s energy.</strong> When the hosted service counts energy (a
        switch that is off until we turn it on), an agent runs at full strength while your wallet and its
        own account hold 100,000 $MERRYMEN between them. Without it, it still runs, on about a tenth of a
        normal day of paid AI reviews and of new trades it opens by itself, starting again at 00:00 UTC.
        Stop-losses, take-profits and your own orders are never limited; its own AI reviews, also those of
        what it holds, are paced with the rest. merrymen stays open source, and an install of your own is
        never limited. There is no price talk, no promise of returns, no buyback or burn here: only what
        you can check on the chain.
      </div>

      <h2>Energy: how to top up</h2>
      <p>
        Send $MERRYMEN on Robinhood Chain to your agent&apos;s account, or keep it in your own linked
        wallet: both count. Or send the agent USDG and ask it in chat to get its $MERRYMEN. You confirm
        the most it may spend, and it buys what is missing, with a small margin for a moving price (at
        least $1.00), over one fixed Uniswap route (USDG → VIRTUAL → $MERRYMEN), inside the limits you
        signed. The pool fees and the token&apos;s own tax are paid out of the USDG. Its key can buy
        $MERRYMEN into its own account and can never sell or send it; only your owner key moves it out.
      </p>

      <h2>A lower performance fee</h2>
      <p>
        merrymen writes down a performance fee; none is collected today. It is only ever on{" "}
        <em>profit above your high-water mark</em>: never on what you put in, never on a loss, never on
        merely getting back to an old peak. Holding $MERRYMEN lowers that fee by the discount of your
        circle, and leaves the 0.5% written down for each live trade as it is. The discount is counted
        where the fee is written down, and you see it in the app under Money → $MERRYMEN.
      </p>
      <div className="cards cards-3">
        {TIERS.map((t) => (
          <div key={t.name} className="card">
            <div className="card-top"><Art name={t.art} size={46} /><h3>{t.name}</h3></div>
            <p><b>{t.min}+</b> $MERRYMEN<br /><b>{t.discount}</b> that fee</p>
            <ul>{t.perks.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        ))}
      </div>

      <h2>A say in where the band rides</h2>
      <p>
        Holders steer the roadmap: which stock tokens join the basket, which strategies ship next, and how
        the fees are set. Your circle is the weight of your vote. The open proposals, and how voting works,
        are on the <Link href="/governance">governance page</Link>.
      </p>

      <h2>The bonus strategies</h2>
      <p>From Merry Man upwards there are strategies for holders only, on top of every free one:</p>
      <ul>
        <li>
          <strong>Even Keel</strong> keeps your basket at equal weight. It trims what has run ahead and tops
          up what has lagged, instead of only ever buying.
        </li>
        <li>
          <strong>Dip Hunter</strong> puts the budget of each round on the one token of the basket that has
          fallen furthest below its recent high.
        </li>
      </ul>
      <p>
        Anyone can choose them, but they only <em>run</em> for holders: your circle is checked every round.
        The free strategies (steady-basket, weekend-gap, the LLM strategist, and any you write yourself)
        are never held back.
      </p>

      <h2>How to join</h2>
      <ol>
        <li>Hold $MERRYMEN in any wallet of yours on Robinhood Chain.</li>
        <li>In the app, open <strong>Money → $MERRYMEN</strong> and link that wallet with a signature.</li>
        <li>
          That&apos;s it. merrymen only ever <strong>reads</strong> how much is in it. It never asks for
          that wallet&apos;s keys, and it never becomes a key to spend with.
        </li>
      </ol>

      <h2>The token on the chain</h2>
      <p>
        $MERRYMEN lives on Robinhood Chain, the same chain the agents trade on, and was launched through
        Virtuals. Check it yourself:
      </p>
      <TokenCA />

      <div className="callout danger">
        Nothing here is financial advice or a solicitation to buy anything. $MERRYMEN is a utility
        token for perks and access; it is not an investment, and no return is promised or implied.
        Digital assets are volatile and can lose all value. See the <Link href="/terms">terms</Link>.
      </div>
    </Page>
  );
}
