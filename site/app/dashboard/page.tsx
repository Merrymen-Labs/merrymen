import type { Metadata } from "next";
import Link from "next/link";
import { AgentDashboard } from "@/components/AgentDashboard";
import { Page } from "@/components/world/Page";

export const metadata: Metadata = {
  title: "What an agent holds, live from the chain",
  description:
    "Paste the address of your agent's account and see what is in it right now and what it is worth, read straight from Robinhood Chain in your browser. No login, and no server of ours in between.",
};

export default function Dashboard() {
  return (
    <Page title="What it holds." who="a57" says="Look into my bag." tool={<AgentDashboard />} plain
      lead="What an agent owns with real money lies in an account on Robinhood Chain, and anyone may read there. Paste its address and see what is in it right now. You need no login, and no server of ours stands in between.">
      <div className="notes">
        <div>
          <h2>Where do I find its address?</h2>
          <p>
            In the app, under <strong>Money → Add money</strong>. On your own machine that page is{" "}
            <strong>localhost:3100/deposit</strong>. It is the account that holds the money, not the
            wallet you sign in with and not the address of your owner key. Mixing those up is the
            most common reason why people think their money is gone.
          </p>
        </div>
        <div>
          <h2>Why are its reasons not here?</h2>
          <p>
            They aren&apos;t on the chain. A trade that <em>happened</em> is a transaction anyone can
            read, and <Link href="/watch">the list of its trades</Link> shows those. Why it traded,
            and every trade its limits <em>refused</em>, stand in your own app.
          </p>
        </div>
        <div>
          <h2>May I do this on somebody else&apos;s computer?</h2>
          <p>
            Yes. An address is public, and nobody can spend with it. Pasting one here only lets you
            look, and nothing on this page asks for your owner key. The address stays filled in
            until that browser is cleared.
          </p>
        </div>
      </div>
    </Page>
  );
}
