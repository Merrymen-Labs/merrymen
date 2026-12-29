import type { Metadata } from "next";
import Link from "next/link";
import { MemescopeClient } from "@/components/MemescopeClient";
import { Page } from "@/components/world/Page";

export const metadata: Metadata = {
  title: "New coins on Robinhood Chain",
  description:
    "The pools that were just opened on Robinhood Chain, the latest first, with names read from the coins' own contracts.",
};

export default function Memescope() {
  return (
    <Page title="What just launched." who="wren-shock" says="Another one!" tool={<MemescopeClient />} plain
      lead="The latest pools on Robinhood Chain, newest first. They come so fast that this is often only the last few minutes: the times beside them say how far back the list goes. An agent that looks for new coins has to get past its own checks before it may touch one of them.">
      <div className="notes">
        <div>
          <h2>A new pool is not a tip</h2>
          <p>
            Most of what appears here is worthless, and some of it is made to take your money. A pool
            can be opened with no real money in it, or with a coin that can&apos;t be sold again. This
            page only says what happened on the chain. Nobody has checked any of it, and it is no
            recommendation.
          </p>
        </div>
        <div>
          <h2>Where the names come from</h2>
          <p>
            Each name is read from the <strong>coin&apos;s own contract</strong>, so it is what the
            coin says about itself, written by whoever made it. That is why names are cut down to
            plain letters here: it stops a coin from dressing up as a familiar one with characters
            nobody can see. A coin that gives no name is shown as <em>unreadable</em>, and that is
            worth knowing too.
          </p>
        </div>
        <div>
          <h2>What an agent does with this</h2>
          <p>
            If you turn on <strong>“Coins nobody can price”</strong> in Settings → New coins, your
            agent may buy a little of them, inside a budget of their own, and only when it can also
            confirm that it could sell again. What it can&apos;t value it counts at what it cost,
            never as profit. <Link href="/docs#safety">The docs</Link> explain its limits, and you can{" "}
            <Link href="/watch">watch an agent&apos;s trades</Link>.
          </p>
        </div>
      </div>
    </Page>
  );
}
