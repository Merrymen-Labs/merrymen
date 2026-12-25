import type { Metadata } from "next";
import Link from "next/link";
import { Art, type ArtName } from "@/components/world/Art";
import { Page } from "@/components/world/Page";

export const metadata: Metadata = {
  title: "Governance: the Merry Circle",
  description:
    "How $MERRYMEN holders steer the merrymen roadmap: which tokens join the basket, which strategies ship, and how fees are set, with votes weighed by what they hold.",
};

const WEIGHTS: readonly { art: ArtName; name: string; weight: string }[] = [
  { art: "acorn", name: "Villager of Sherwood", weight: "1× vote" },
  { art: "bow", name: "Merry Man", weight: "3× vote" },
  { art: "star", name: "Lord of Sherwood", weight: "10× vote" },
];

// Examples of open proposals: the kind of thing holders decide. Not a live count.
const PROPOSALS = [
  {
    tag: "Basket",
    title: "Add a token to the default basket",
    body: "Which stock token of Robinhood Chain should join the equal-weight basket next: NVDA, TSLA, or an ETF like SPY?",
  },
  {
    tag: "Strategy",
    title: "Make a strategy of the community a built-in one",
    body: "Which well-tested strategy of the community should ship with merrymen, or become the next bonus strategy of the Merry Circle?",
  },
  {
    tag: "Parameters",
    title: "Change the circles and their discounts",
    body: "Should the thresholds of the circles, or their fee discounts, change as there are more holders?",
  },
];

export default function GovernancePage() {
  return (
    <Page title="Governance" who="a44" says="Speak up."
      lead="The band rides where the Circle points it. $MERRYMEN holders steer the roadmap, and your circle is your weight.">
      <div className="callout">
        <strong>How it works today:</strong> governance is a way to be <em>heard</em>. Nothing is carried
        out by itself on the chain. Proposals are posted here and in the holders&apos; channel, holders
        weigh in by circle, and the maintainers publish the result and ship it. Counting the votes on the
        chain, read from your balance, is on the roadmap, and this page will say so the day it changes.
      </div>

      <h2>What holders decide</h2>
      <ul>
        <li><strong>The basket:</strong> which stock tokens make up the equal-weight basket agents start with.</li>
        <li>
          <strong>Strategies:</strong> which strategies of the community become built-in ones, and what joins
          the bonus strategies of the Merry Circle.
        </li>
        <li>
          <strong>Parameters:</strong> the thresholds of the circles, the fee discounts, and other numbers in{" "}
          <code>packages/core</code>.
        </li>
      </ul>

      <h2>The weight of a vote</h2>
      <div className="cards cards-3">
        {WEIGHTS.map((w) => (
          <div key={w.name} className="card">
            <div className="card-top"><Art name={w.art} size={46} /><h3>{w.name}</h3></div>
            <p><b>{w.weight}</b></p>
          </div>
        ))}
      </div>
      <p>
        The weight is read from the $MERRYMEN in the wallet you linked. Anyone can check it; nobody reports
        it about themselves. The circles in full are on the <Link href="/token">token page</Link>.
      </p>

      <h2>Open proposals</h2>
      <p>These are examples of what is on the table. Each round runs for a set time, then the results ship.</p>
      <div className="cards">
        {PROPOSALS.map((p) => (
          <div key={p.title} className="card">
            <span className="card-kind">{p.tag}</span>
            <h3>{p.title}</h3>
            <p>{p.body}</p>
          </div>
        ))}
      </div>

      <h2>How to take part</h2>
      <ol>
        <li>Hold $MERRYMEN, and link the wallet it is in under <strong>Money → $MERRYMEN</strong> in the app.</li>
        <li>
          Join the discussion on <a href="https://x.com/MerrymenAI" target="_blank" rel="noreferrer">X</a> and
          in the holders&apos; channel, and weigh in on the open round.
        </li>
        <li>The results, and the reasons behind each decision, are published back here.</li>
      </ol>

      <div className="callout danger">
        Participation in governance is a community perk, not an investment, and confers no share of
        revenue, profit, or ownership. Nothing here is financial advice. See the <Link href="/terms">terms</Link>.
      </div>
    </Page>
  );
}
