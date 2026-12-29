import type { Metadata } from "next";
import Link from "next/link";
import { WatchClient } from "@/components/WatchClient";
import { Page } from "@/components/world/Page";

export const metadata: Metadata = {
  title: "Watch an agent trade, live from the chain",
  description:
    "Paste the address of an agent's account and see its trades as they happen, read straight from Robinhood Chain in your browser. No login, and no server of ours in between.",
};

export default function Watch() {
  return (
    <Page title="Watch it trade." who="a45" says="Go on, look." tool={<WatchClient />} plain
      lead="Every trade an agent makes with real money is written on Robinhood Chain, and anyone may read there without asking us. Paste the address of its account, and its trades appear below as they happen.">
      <div className="notes">
        <div>
          <h2>Where do I find its address?</h2>
          <p>
            In the app, under <strong>Money → Add money</strong>. On your own machine that page is{" "}
            <strong>localhost:3100/deposit</strong>. It is the address of the agent&apos;s account,
            not of the wallet you sign in with and not of your owner key.{" "}
            <Link href="/docs#wallet">The docs</Link> tell the difference.
          </p>
        </div>
        <div>
          <h2>May I share it?</h2>
          <p>
            Yes. An address is public: any block explorer shows it, and all it lets anyone do is{" "}
            <em>read</em>. Moving something takes a signature from your key or from your
            agent&apos;s, and the account contract limits the size of each buy your agent makes.
          </p>
        </div>
        <div>
          <h2>Why is nothing there?</h2>
          <p>
            There are two ordinary reasons. The agent practises with pretend money, which never
            touches the chain. Or it has real money and hasn&apos;t bought anything yet. The list
            shows the latest movements however long ago they were, so if it is empty, there have been
            none at all.
          </p>
        </div>
      </div>
    </Page>
  );
}
