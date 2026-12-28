"use client";
/** THE STEPS OF THE SETUP, each one question to a page. Whatever is signed starts from a bow, and from nothing else. */
import type { FormEvent, ReactNode } from "react";
import { ENERGY, STOCK_TOKENS } from "@merrymen/core";
import { count, usd, usdFixed } from "@/lib/format";
import { isPrivyOwned } from "@/lib/session";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { PRIVY_BETA } from "@/terminal/HostedControls";
import { Bow } from "../../kit/bow";
import { KnownBow } from "../../parts/known-bow";
import { Note, Paper, Tag } from "../../kit/paper";
import { Pegs } from "../../kit/pegs";
import { Aside, Plate } from "../../kit/plate";
import { Quill } from "../../kit/quill";
import { Tick } from "../../kit/tick";
import { Touch } from "../../kit/touch";
import { INITIAL_CAPS, STRATEGIES, type Create } from "../../logic/useCreate";
import { useWords } from "../../words";
import { coinWords } from "../first/readable";
import { FIRST } from "../first/words";
import { Beside } from "./parts";
import { SignIn } from "./SignIn";
import { Again, Dress, Dressed, Facts } from "./setup-parts";
import { createLabel, RENEWAL, STATUS_PROMPT, WAYS } from "./setup-words";

type Step = { c: Create; assistant: boolean; /** A bow was drawn: what follows is shown as hoops. */ made: (go: () => void) => () => void };

/** Everything on one page: a face, a name, what it does, and how it begins. */
export function Quick({ c, made }: Step) {
  return <>
    <p>Dress it, name it, and let it begin. It trades real money, and only what you put in.</p>
    <Dress name={c.name.trim() || "your merryman"} busy={c.busy} />
    <Quill id="agent-name" label="Name it" value={c.name} max={24} disabled={c.busy} onChange={c.setName} />
    <div className="o-part">
      <p><strong>How it trades.</strong> It hunts verified memecoin pools, has each one checked by an AI review before it buys, and sells on its own exit rules. No token addresses to enter.</p>
      <p><strong>Its limits.</strong> Up to {usd(INITIAL_CAPS.perTradeUsdg)} a trade and {usd(INITIAL_CAPS.dailyUsdg)} a day. It stops buying if its account falls {INITIAL_CAPS.maxDrawdownPct}% below its best value. Its trading pass lasts {INITIAL_CAPS.expiryDays} days; renewing it takes a new signature and a small network fee in ETH.</p>
      <details><summary>See the exact limits</summary><Facts rows={[
        ["Planned entries", "$2.50"], ["Trencher vault limits", "$5 per buy · $25 per 24 hours"],
        ["Trading limits", `${usdFixed(INITIAL_CAPS.perTradeUsdg, 0)} per trade · ${usdFixed(INITIAL_CAPS.dailyUsdg, 0)} per day · ${INITIAL_CAPS.maxDrawdownPct}% drawdown · ${INITIAL_CAPS.maxOpsPerDay} operations/day`],
        ["Permission", RENEWAL], ["Network", "Robinhood Chain"]]} /></details>
      <p className="o-quiet">Approve the wallet prompts to finish. Your signing wallet keeps ownership; keep access to your sign-in account.</p>
      {!TRENCHER_FACTORY && <p role="status" className="o-oops">New coins can&apos;t be traded here yet. You can choose another way below.</p>}
    </div>
    <Paper className="o-live"><p>It buys and sells by itself with real money, inside these limits, until you stop it or its permission ends. An AI has to say yes to every buy.</p><p>It starts once there is money in its account and Merrymen has opened real trading for it.</p><p>Memecoins can fall to nothing. You can lose all of it.</p></Paper>
    <div className="o-acts"><KnownBow what="permission" busy={c.busy} disabled={!TRENCHER_FACTORY} onDraw={made(c.goLive)}>{c.busy ? "Setting up your merryman…" : "Go live with real money"}</KnownBow></div>
    <div className="o-acts"><Aside disabled={c.busy} onPress={c.customise}>Customise strategy and limits</Aside><Aside disabled={c.busy || !TRENCHER_FACTORY} onPress={made(c.startPractising)}>Start practising</Aside></div>
  </>;
}

export function Agent({ c }: Step) {
  const { tier } = c;
  return <form className="o-form" onSubmit={c.submitAgent}>
    <p>A name, a strategy, and room to make its own moves.</p>
    <Quill id="agent-name" label="Agent name" value={c.name} max={24} placeholder="What should we call it?" onChange={c.setName} />
    <fieldset className="o-choices"><legend>How should it trade?</legend>{STRATEGIES.map((s) => <label key={s.id} className="o-choice" data-on={c.strategy === s.id ? "" : undefined}>
      <input type="radio" name="strategy" value={s.id} checked={c.strategy === s.id} onChange={() => c.setStrategy(s.id)} />
      <span><strong>{WAYS[s.id]!.name}</strong>{s.circle && <span title="Runs only while you hold $MERRYMEN"> <Tag tone="gold">holders</Tag></span>}<small>{WAYS[s.id]!.does}{s.circle ? " Runs only while you hold $MERRYMEN — pick it now and it opens nothing new until you do." : ""}</small></span>
    </label>)}</fieldset>
    <div aria-live="polite"><Beside art="lamp" name="Strategy example"><p>{WAYS[c.strategy]?.example}</p></Beside></div>
    {/* Whether the one who reads this may run it, not only the rule: that half decides whether to press the button. */}
    {c.circleShort && tier && <Note tone="warn"><strong>This one won&apos;t run yet.</strong> {tier.why === "unreadable"
      ? <>We couldn&apos;t read your $MERRYMEN balance just now, so we can&apos;t tell whether this strategy will run. That&apos;s our read failing, not your wallet — try again in a moment.</>
      : <>Your wallet holds {count(tier.holderTokens)} $MERRYMEN and this one needs {count(tier.needTokens)}. Your agent will arm and read the market, but until you hold enough it opens nothing new and leaves its basket as it is; positions in a class vault are still closed by their own exit rules. Steady basket and Strategist run for everyone{tier.energyGate ? ` — on about a tenth of a standard day's energy below ${count(ENERGY.fullTokens)}` : ""}.</>}</Note>}
    {c.tokensStayBehind && tier && <p className="o-quiet">The {count(tier.agentTokens)} $MERRYMEN in your current agent&apos;s account stays with that agent — a new agent starts without it.</p>}
    {c.energyShort && <p className="o-quiet">Your agent runs at full energy while your wallet and its account hold {count(ENERGY.fullTokens)} $MERRYMEN between them; below that it still runs, on about a tenth of a standard day&apos;s AI reviews and new trades. Stop-losses, take-profits and your own orders are never limited; its own AI reviews — including of its open positions — are paced along with the rest.</p>}
    <div className="o-acts"><Plate onPress={() => c.submitAgent({ preventDefault() {} } as FormEvent)}>Set trading limits</Plate><Aside onPress={c.back}>Back</Aside></div>
  </form>;
}

/** Paper tags to take from a line: a taken one is gold. */
const Picks = ({ all, on, onPick, label }: { all: { id: string; label: string }[]; on: string[]; onPick: (id: string) => void; label: string }) =>
  <div className="o-picks" role="group" aria-label={label}>{all.map((x) => <Touch key={x.id} pressed={on.includes(x.label)} sound="snap" onPress={() => onPick(x.label)}><Tag tone={on.includes(x.label) ? "gold" : "quiet"}>{x.label}</Tag></Touch>)}</div>;

export function Market({ c }: Step) {
  const { assetMode, wizardTokens, newCoin, setNewCoin } = c, first = useWords("first", FIRST);
  return <>
    <p>You can change any of this later — coins added here are covered by the permission you sign in a moment.</p>
    <Pegs label="Markets" shown value={assetMode} onPick={(id) => c.setAssetMode(id as typeof assetMode)} options={[{ id: "all", label: "All assets · recommended" }, { id: "stocks", label: "Stocks only" }, { id: "crypto", label: "Crypto only" }]} />
    <p className="o-quiet">{assetMode === "stocks" ? "Tokenised equities and ETFs only. Your agent will be idle while US markets are shut." : assetMode === "crypto" ? "Coins only. Add at least one below, or your agent will have nothing to trade." : "Everything you pick below, stocks and coins alike."}</p>
    {assetMode !== "crypto" && <section className="o-part"><h2>Stocks &amp; ETFs</h2><Picks label="Stocks & ETFs" on={c.basket} onPick={c.toggleBasket} all={STOCK_TOKENS.filter((t) => t.kind !== "memecoin").map((t) => ({ id: t.symbol, label: t.symbol }))} /></section>}
    {assetMode !== "stocks" && <section className="o-part"><h2>Coins</h2>
      {wizardTokens.length === 0 ? <p className="o-quiet">None yet. Paste a contract address below to add one — it will be covered by the permission you sign next, with no second signature needed.</p>
        : <Picks label="Coins" on={c.basket} onPick={c.toggleBasket} all={wizardTokens.map((t) => ({ id: t.address, label: t.symbol }))} />}
      <Quill code label="Symbol" value={newCoin.symbol} max={12} placeholder="CATE" onChange={(symbol) => setNewCoin((n) => ({ ...n, symbol }))} />
      <Quill label="Contract address" value={newCoin.address} placeholder="0x…" onChange={(address) => setNewCoin((n) => ({ ...n, address }))} />
      <Quill short label="Decimals" inputMode="numeric" value={newCoin.decimals} onChange={(decimals) => setNewCoin((n) => ({ ...n, decimals }))} />
      <div className="o-acts"><Plate small onPress={c.addCoin}>add coin</Plate></div>
      {c.coinError && <Note tone="warn">{coinWords(first, c.coinError)}</Note>}
    </section>}
    {c.basket.length === 0 && <p role="status" className="o-oops">Pick at least one thing to trade, or your agent will have nothing to do.</p>}
    <div className="o-acts"><Plate disabled={c.basket.length === 0} onPress={c.toLimits}>Continue</Plate><Aside onPress={c.back}>Back</Aside></div>
  </>;
}

export function Limits({ c, assistant, made, retrying, onRefresh, onSignedIn }: Step & { retrying: boolean; onRefresh: () => void; onSignedIn: () => void }) {
  const { paper, busy } = c, waits = c.reviewedSetup?.setup?.status === "awaiting_approval";
  return <>
    <p>{assistant ? "It trades real money, and only what you put in. Only your wallet can authorize the limits you choose." : "Start small. You can change these limits later with a new signature and a small network fee in ETH."}</p>
    <div className="o-sums"><Quill short label="Per trade, USD" inputMode="decimal" value={c.trade} max={12} disabled={busy} onChange={c.setTrade} /><Quill short label="Per day, USD" inputMode="decimal" value={c.day} max={12} disabled={busy} onChange={c.setDay} /></div>
    <Facts rows={[["Trading permission", RENEWAL], ["Drawdown limit", `${INITIAL_CAPS.maxDrawdownPct}%`], ["Maximum operations", `${INITIAL_CAPS.maxOpsPerDay} per day`], ["Network", "Robinhood Chain"]]} />
    <div className="o-part"><Pegs label="Start with" shown disabled={busy} value={paper ? "paper" : "live"} onPick={(id) => c.setPaper(id === "paper")} options={[{ id: "live", label: "Real money" }, { id: "paper", label: "Practice first" }]} />
      <p className="o-quiet">{paper ? "Pretend money at live market prices, and no real orders. You can switch to real money any time in Settings, without a new signature." : "It can place real orders with the money you put in, within these limits. You can switch it to practice any time in Settings."}</p>
      {!paper && <Tick checked={c.ack} disabled={busy} onChange={c.setAck}>I understand this agent can trade real funds.</Tick>}</div>
    {!c.privyOwner && <div className="o-part"><Beside art="key"><p>The wallet that signs for you is not ready. {waits ? "You can review or decline this setup now. " : ""}The agent can&apos;t be made without it. {PRIVY_BETA ? "Sign in with the same account you connected to your assistant, then wait for its wallet to become ready." : "Whoever runs this copy of Merrymen has not switched on the sign-in that makes one."}</p></Beside>
      {PRIVY_BETA && <SignIn onDone={onSignedIn} />}<div className="o-acts"><Again retrying={retrying} onRetry={onRefresh} /><Aside href="/grant">Permission</Aside></div></div>}
    <div className="o-acts"><KnownBow what="permission" busy={busy} disabled={!c.privyOwner} onDraw={made(c.createAsChosen)}>{createLabel(c, assistant)}</KnownBow>{waits && <Plate small busy={busy} onPress={() => void c.declineSetup()}>Decline setup</Plate>}</div>
    {!assistant && <div className="o-acts"><Aside disabled={busy} onPress={c.back}>Back</Aside></div>}
  </>;
}

/** Two owners, two different truths: a login holds the key, or this browser showed it. */
export function Backup({ c }: Step) {
  const grant = c.grant!, held = isPrivyOwned(grant), said = (words: ReactNode) => <Tick checked={c.backupAck} onChange={c.setBackupAck}>{words}</Tick>;
  return held ? <>
    <p>Your signing wallet holds the key that owns this account. There is nothing here to write down — merrymen never sees it, so it cannot show it to you or lose it.</p>
    <Beside art="key"><p><code>Held by your Privy login</code></p></Beside>
    {said("I understand: if I lose access to my sign-in account, merrymen cannot recover these funds for me.")}
    <div className="o-acts"><Plate disabled={!c.backupAck} onPress={() => c.confirmPrivyBackup(grant)}>Continue</Plate></div>
  </> : <>
    <p>Save the recovery key before you go. It lets you recover this wallet if you lose this device.</p>
    <Paper><h2 className="mw-paper-title">Recovery key</h2><code className="o-token" translate="no">{c.reveal ? grant.demoOwnerPrivateKey : "•••• •••• •••• •••• •••• ••••"}</code><Plate small label={c.reveal ? "Hide recovery key" : "Reveal recovery key"} onPress={() => c.setReveal(!c.reveal)}>{c.reveal ? "Hide it" : "Show the key"}</Plate></Paper>
    {said("I saved my recovery key somewhere safe.")}
    <div className="o-acts"><Plate disabled={!c.backupAck} onPress={() => c.confirmKeyBackup(grant)}>Continue</Plate></div>
  </>;
}

export function Connected({ c, assistant, made, onFund }: Step & { onFund: () => void }) {
  const { armed, paper, strategy } = c;
  if (!armed) return <>
    <p>Your wallet is saved. Retry activation and confirm a fresh account-link signature. Your wallet, trading permission and limits stay the same.</p>
    <div className="o-acts"><Bow busy={c.busy} onDraw={made(() => void c.retryActivation())}>Retry activation</Bow></div>
  </>;
  return <>
    {!assistant && <Dressed name={c.name || "Your merryman"} />}
    <p>{assistant ? "Your signed permission is saved. Return to your chat and refresh Merryman to check activation and manage your agent." : paper ? "Your wallet is connected. Open your agent to check its status and follow paper trades." : "Your wallet is connected. Add trading funds, then open your agent to check its status."}</p>
    <Facts rows={[["Agent", c.name || "Your agent"], ["Strategy", WAYS[strategy]?.name ?? strategy], ["Trading mode", paper ? "Paper trading" : "Live trading"]]} />
    {strategy === "trencher" && <p className="o-quiet">Brain reviews and eligible pools are required before Trencher buys. Open your agent to check its current status. Keep access to the sign-in account that controls your wallet.</p>}
    {strategy === "llm-strategist" && <p className="o-quiet">Check your AI provider in <a href="/settings">Settings</a> before your strategist starts.</p>}
    {!paper && <div className="o-acts"><Plate onPress={onFund}>Add trading funds</Plate></div>}
    {assistant ? <>
      <p className="o-quiet">A saved permission does not confirm a running worker. Return to the same chat and ask for its latest status. You can close this tab; Merrymen runs the worker.</p>
      <Paper><p>{STATUS_PROMPT}</p><Plate small onPress={() => c.copyStatusPrompt(STATUS_PROMPT)}>{c.copied ? "Copied" : "Copy a status-check message"}</Plate></Paper>
      <div className="o-acts"><Plate href="/agent">Open your agent</Plate></div>
      <p className="o-quiet">If your assistant cannot see this agent, reconnect it and choose the agent to share. <a href="/connect/apps">Connected apps</a></p>
    </> : <div className="o-acts"><Plate onPress={c.openAgent}>Open your agent</Plate></div>}
  </>;
}
