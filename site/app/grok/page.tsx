import type { Metadata } from "next";
import { Page } from "../../components/world/Page";
import { GrokQuickStart } from "./GrokQuickStart";

const title = "Your Merryman. Now in Grok.";
const description = "Connect Merrymen to Grok. Set up your trading agent, understand its decisions and check its status from chat. Your wallet approvals stay with you. No model API key needed.";
const SERVER = "https://mcp.merrymen.dev/mcp";
const CONNECT_HUB = "https://app.merrymen.dev/connect/mcp";
const CONNECTED_APPS = "https://app.merrymen.dev/connect/apps";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/grok" },
  openGraph: { title, description, url: "https://merrymen.dev/grok", siteName: "merrymen", type: "website" },
  twitter: { card: "summary", title, description, site: "@MerrymenAI", creator: "@MerrymenAI" },
};

export default function GrokSetup() {
  return (
    <Page title="Your agent, now in Grok." who="a29" says="Ask me from Grok."
      lead="Set up your trading agent, understand what it decides, and see what it is doing, all in the chat. You keep the keys and approve the limits. You add it once, and you need no key of a model."
      tool={<div className="ways" style={{ margin: 0 }}>
        <a className="board board-l" href="https://grok.com/connectors" target="_blank" rel="noopener noreferrer">Open Grok connectors<span className="sr-only"> (opens in a new tab)</span></a>
        <a className="look" href="#setup">See the three steps</a>
      </div>}>
      <div className="said" role="img" aria-label="An example. You write: Set up a practice Merryman for me. Merrymen answers: You choose the strategy, you approve the limits. Here is the link to look at it and sign.">
        <p className="bubble me">Set up a practice Merryman for me.</p>
        <p className="bubble" style={{ "--tail": "14%" } as React.CSSProperties}><b>Merrymen</b>You choose the strategy, you approve the limits. Here is the link to look at it and sign.</p>
      </div>

      <GrokQuickStart server={SERVER} />

      <h2>What you can ask</h2>
      <ul>
        <li>“What remains before my Merryman is running?”</li>
        <li>“Why hasn’t my agent traded?”</li>
        <li>“Show my recent trades. Keep practice and live separate.”</li>
      </ul>

      <h2>What stays with you</h2>
      <p>You choose the agent and the permissions you share. Grok can read what you allow and prepare proposals. You look at the setup and at the permission of the wallet in Merrymen, and approve them there.</p>
      <p>The connector cannot sign transactions of your wallet or loosen the limits you signed. Disconnect it any time under <a href={CONNECTED_APPS}>Connected apps</a>.</p>

      <h2>A few good answers</h2>
      <p>You are new to Merrymen? You can create your account while you connect.</p>
      <details>
        <summary>Why can’t Grok find Merrymen by name?</summary>
        <p>Add Merrymen by hand as a custom connector first. Asking the chat to find it searches a catalog and does not install this connection. Use the name and the server address in <a href="#setup">step one</a>.</p>
      </details>
      <details>
        <summary>Do I need an API key or a paid Grok plan?</summary>
        <p>You need no key of a model and no other model service. xAI says connectors are available to all Grok users. For Business and Enterprise, your administrator has to add them. See the <a href="https://docs.x.ai/grok/connectors" target="_blank" rel="noopener noreferrer">official Grok connector guide</a>.</p>
      </details>
      <details>
        <summary>It is connected, but there is no agent and no setup tool?</summary>
        <p>Finish signing in with the Merrymen account that owns your agent, and choose it on the page that asks you. To prepare a new agent from the chat, connect again and allow “Prepare agent setups and suggest setting changes.” You can also finish the setup in Merrymen itself.</p>
      </details>
      <details>
        <summary>Does “approved” mean it is running?</summary>
        <p>Not yet. Open the latest setup link of Merrymen and do the steps that are left for you. Then ask Grok to check the status again. Practice and real money are separate, and a running agent may wait when its strategy or its limits don’t allow a trade.</p>
      </details>
      <details>
        <summary>What has been tested?</summary>
        <p>Grok on the web, from a fresh account through connecting, the setup card in the chat, signing with the owner’s wallet, and a fresh report from an agent that practises. If a place cannot show the card, use its answer in words and open the Merrymen link yourself. The whole setup with Grok Bot has not been tested yet.</p>
      </details>

      <h2 id="grok-bot">Do you work with Grok Bot?</h2>
      <p>The Bot is set up apart from this. Get the setup prompt and the configuration for it, then look which custom MCP options your Bot has. We have not tested a listing of Merrymen in its catalog, nor a personal installation.</p>
      <p>Open links for signing in and for approving on your own device. Keep your wallet and your sign-in codes off the shared computer of the Bot.</p>
      <p><a href={`${CONNECT_HUB}#grok-bot`}>Get the setup prompt for the Bot</a>, or read the <a href="https://docs.x.ai/grok-bot/computer-and-apps" target="_blank" rel="noopener noreferrer">Grok Bot documentation</a>.</p>
      <p>Still stuck? <a href="mailto:support@merrymen.dev">Ask us for help</a>.</p>
    </Page>
  );
}
