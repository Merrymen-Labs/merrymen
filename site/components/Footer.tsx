import Link from "next/link";
import { TokenCA } from "./TokenCA";
import { Art } from "./world/Art";

const APP = "https://app.merrymen.dev";
const GITHUB = "https://github.com/millw14/merrymen";
const NPM = "https://www.npmjs.com/package/merrymen";
const X_URL = "https://x.com/MerrymenAI";
const SUPPORT = "support@merrymen.dev";
/**
 * The beta testers' room. Labelled "Beta group" rather than "Telegram" on purpose: "Telegram" elsewhere means the bot you
 * connect to your own agent. Two things with one name is how someone ends up pasting a bot token into a group chat.
 * Kept in sync with TELEGRAM_BETA in app/page.tsx.
 */
const TELEGRAM_BETA = "https://t.me/+oL-7xzghFwA4OTc8";

/** The ground under every page: earth, stones, and the way to everything else. */
export function Footer() {
  return (
    <footer className="foot">
      <i className="foot-earth" aria-hidden="true" />
      <div className="foot-in">
        <div className="foot-mark">
          <Link href="/" aria-label="Merrymen home"><Art name="mark" size={30} /><b>merrymen</b></Link>
          <p>Agents that trade by themselves, with real money, inside limits you set.</p>
          <p>Real money can be lost. All of it.</p>
        </div>
        <nav aria-label="The app and its agents">
          <h2>Look</h2>
          <a href={`${APP}/home`}>Look around</a>
          <a href={`${APP}/create`}>Meet yours</a>
          <a href={`${APP}/create#ask`}>Ask anything</a>
          <Link href="/#features">How it works</Link>
          <Link href="/#safety">Limits and the Stop rope</Link>
          <Link href="/watch">Watch the trades</Link>
          <Link href="/dashboard">What one of them holds</Link>
          <Link href="/memescope">New coins</Link>
        </nav>
        <nav aria-label="Guides">
          <h2>Learn</h2>
          <Link href="/docs">Docs</Link>
          <Link href="/docs#wallet">Create a wallet</Link>
          <Link href="/docs#telegram">Set up Telegram</Link>
          <Link href="/docs#pc-control">PC control</Link>
          <Link href="/app">On your phone</Link>
          <Link href="/#install">Run it yourself</Link>
          <Link href="/api">The API</Link>
          <Link href="/claude">In Claude</Link>
          <Link href="/grok">In Grok</Link>
        </nav>
        <nav aria-label="The project">
          <h2>The house</h2>
          <a href={TELEGRAM_BETA} target="_blank" rel="noreferrer">Beta group</a>
          <a href={X_URL} target="_blank" rel="noreferrer">X</a>
          <a href={GITHUB} target="_blank" rel="noreferrer">GitHub</a>
          <a href={NPM} target="_blank" rel="noreferrer">npm</a>
          <Link href="/token">$MERRYMEN</Link>
          <Link href="/governance">Governance</Link>
          <Link href="/pqc">Quantum computers</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
        <TokenCA />
        <p className="foot-last">
          <span>© {new Date().getFullYear()} merrymen. Open source, under the MIT licence.</span>
          <span>Not financial advice. Trade at your own risk. Merrymen isn’t a bank, a broker or an adviser, and it isn’t part of Robinhood.</span>
          <span>Support: <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a></span>
        </p>
      </div>
    </footer>
  );
}
