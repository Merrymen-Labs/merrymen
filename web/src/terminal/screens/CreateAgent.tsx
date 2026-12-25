"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff } from "lucide-react";
import { ENERGY, STOCK_TOKENS, isWallTooWide } from "@merrymen/core";
import { isPrivyOwned, type Grant } from "@/lib/session";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { RetryButton, SignIn, PRIVY_BETA, type AccountState } from "../HostedControls";
import { Face } from "../ui";
import { SkeletonRows } from "../Skeleton";
import { count, fullDateTime, usd } from "@/lib/format";
import type { McpCreateReview } from "../mcp-create-setup";
import { Wardrobe } from "@/merryman/Wardrobe";
import { Merryman } from "@/merryman/Merryman";
import { DRAFT, loadOutfit } from "@/merryman/wardrobe-store";
import { seededOutfit } from "@/merryman/outfit";
import { EXAMPLES, INITIAL_CAPS, INITIAL_RENEWAL, RISK_LABELS, STATUS_PROMPT, STRATEGIES, riskFigure, useCreate } from "@/world/logic/useCreate";

function AssistantSetupSummary({setup,showSigningGuidance=false}:{setup:McpCreateReview;showSigningGuidance?:boolean}){
  const strategy=STRATEGIES.find(s=>s.id===setup.strategy);
  return <div className="create-example">
    <span>Prepared with {setup.requestedBy}</span><h2>{setup.name}</h2>
    <p>{strategy?.name??setup.strategy}{setup.riskLevel?` · ${setup.riskLevel} settings`:""}{setup.basket.length?` · ${setup.basket.join(", ")}`:""}</p>
    <p>{setup.assetMode==="stocks"?"Stocks only":setup.assetMode==="crypto"?"Crypto only":"Stocks and crypto"}. {strategy?.description}</p>
    <p>Setup expires {fullDateTime(setup.expiresAt*1000)}.</p>
    {Object.keys(setup.riskSettings).length>0&&<details><summary>Review strategy settings</summary><dl className="fund-breakdown">{Object.entries(setup.riskSettings).map(([key,value])=><div key={key}><dt>{RISK_LABELS[key]}</dt><dd>{riskFigure(key,value)}</dd></div>)}</dl><p>Price-impact safety limits stay unchanged.</p></details>}
    {showSigningGuidance&&<p>Your wallet confirms the limits below. Then return to your chat.</p>}
    {strategy?.circle&&<p>This strategy requires a qualifying $MERRYMEN holding. Until you qualify, it opens no new positions. Ask your assistant for a different strategy if you want to start without that requirement.</p>}
  </div>;
}
export function CreateAgent({account,accountFailed=false,retrying=false,assistantProposalId,onRefresh,onSignedIn,onBack,onDone,onFund}:{account:AccountState|null;accountFailed?:boolean;retrying?:boolean;assistantProposalId?:string;onRefresh:()=>void;onSignedIn:()=>void;onBack:()=>void;onDone:()=>void;onFund:(grant:Grant)=>void}) {
  const {
    t, phase, reading, step, setStep, steps, index, name, setName, strategy, setStrategy, assetMode, setAssetMode, basket, wizardTokens,
    newCoin, setNewCoin, coinError, tier, privyOwner, paper, setPaper, trade, setTrade, day, setDay, ack, setAck, backupAck, setBackupAck,
    reveal, setReveal, grant, armed, busy, status, error, copied, reviewedSetup, blockedReview: blocked, declineSetup, retryActivation,
    circleShort, tokensStayBehind, energyShort, back, startPractising, goLive, createAsChosen, createLabel, customise, submitAgent,
    toggleBasket, addCoin, toLimits, confirmPrivyBackup, confirmKeyBackup, copyStatusPrompt, openAgent,
  } = useCreate({account,accountFailed,assistantProposalId,onRefresh,onBack,onDone});
  const blockedReview=blocked?.kind==="review"?<>
    <AssistantSetupSummary setup={blocked.setup}/>
    <button className="copy-btn" disabled={busy} onClick={()=>void declineSetup()}>{busy?"Declining setup…":"Decline setup"}</button>
    {error&&<p role="alert" className="flow-error">{error}</p>}
  </>:blocked?.kind==="error"?<p role="alert" className="flow-error">{blocked.message}</p>:blocked?<p role="status">Loading your assistant&apos;s setup…</p>:null;
  if(phase==="failed")return <section className="create-agent"><p role="status">{retrying ? "Trying to load your account again…" : assistantProposalId ? "We couldn't load your account. Try again before signing." : <>We couldn&apos;t load your account. It will retry on its own.</>}</p><RetryButton retrying={retrying} onRetry={onRefresh}/></section>;
  if(phase==="loading")return <section className="create-agent"><SkeletonRows rows={3} label="Loading your account"/></section>;
  if(phase==="signed-out")return <section className="create-agent"><h1>{assistantProposalId?"One quick sign-in.":"Meet your merryman."}</h1><p>{assistantProposalId?"Sign in with the same account you connected to your assistant. Your chosen name and strategy will be waiting here.":"Dress him now. Then sign in with email or X and choose how he starts: with pretend money or with real money."}</p>{!assistantProposalId&&<Wardrobe id={DRAFT} seed={DRAFT} name="your merryman" embedded saveLabel="Keep this look"/>}<SignIn onDone={onSignedIn}/></section>;
  if(phase==="declined")return <section className="create-agent"><h1>Setup declined.</h1><p>No wallet was created and no settings changed. Return to your chat if you want a different setup.</p><a href="/connect/apps">Connected apps</a></section>;
  if(phase==="exists")return <section className="create-agent"><h1>Your agent is already set up.</h1><p>{assistantProposalId?"You can return to your chat to check its current status and manage it. No new wallet is needed.":"Open your agent to view its portfolio, or manage its wallet on this device."}</p>{assistantProposalId?<a className="flow-primary" href="/agent">Open your agent</a>:<button className="flow-primary" onClick={onDone}>Open agent</button>}<a href="/grant">Manage existing wallet</a>{blockedReview}</section>;
  if(phase==="resume")return <section className="create-agent"><h1>Resume your saved wallet.</h1><p>This account already has a wallet. Open Wallet &amp; permissions to finish any pending revocation and review its next permission before trading resumes.</p><a href="/grant#resign">Resume wallet setup</a>{blockedReview}</section>;
  if(phase==="no-signer")return <section className="create-agent"><h1>Use a protected signing wallet.</h1><p>New mainnet agents require a Privy wallet so their owner key is not stored in this browser.</p>{PRIVY_BETA?<><p>Sign in with X or email, then wait for your signing wallet to become ready.</p><SignIn onDone={onSignedIn}/><RetryButton retrying={retrying} onRetry={onRefresh}/></>:<p>Protected wallet sign-in is not enabled on this installation. Enable it before creating a mainnet agent, or use testnet from Wallet &amp; permissions.</p>}<a href="/grant">Manage an existing wallet or use testnet</a></section>;
  if(phase==="checking")return <section className="create-agent"><SkeletonRows rows={3} label={reading==="saved-wallet"?"Checking your saved wallet":reading==="setup"?"Loading your setup":"Loading your assistant's setup"}/>{blockedReview}</section>;
  if(phase==="check-failed")return <section className="create-agent"><h1>Couldn&apos;t check your saved wallet.</h1><p>Restore access to browser storage and reload before creating or replacing a permission.</p><a href="/grant#resign">Open Wallet &amp; permissions</a><RetryButton retrying={retrying} onRetry={onRefresh}/>{blockedReview}</section>;
  if(phase==="invalid")return <section className="create-agent"><h1>Review your setup again.</h1><p role="alert">{reviewedSetup?.error||"This setup link is invalid. Return to your assistant for a new setup."}</p>{assistantProposalId?<p>Return to the same chat and ask your assistant for a fresh setup link.</p>:<a href="/create">Start a new setup</a>}</section>;
  return <section className="create-agent">
    <header className="create-heading">{!assistantProposalId&&<button aria-label="Back" disabled={busy||step==="backup"} onClick={back}><ArrowLeft size={18}/></button>}<span>{assistantProposalId?"Review and create your Merryman":"Create your merryman"}</span></header>
    {reviewedSetup?.setup&&!grant&&<AssistantSetupSummary setup={reviewedSetup.setup} showSigningGuidance/>}
    {step!=="quick"&&<ol className="create-steps" aria-label="Setup progress">{steps.map((stage,i)=><li key={stage} aria-current={i===index?"step":undefined}><span>{i<index?<Check size={12}/>:i+1}</span>{stage==="fund"?"Connected":assistantProposalId&&stage==="limits"?"Review & sign":stage[0]!.toUpperCase()+stage.slice(1)}</li>)}</ol>}
    {step==="quick"&&<>
      {/* THE DRESSING ROOM IS THE FRONT DOOR. A newcomer used to meet a
          gradient circle, "Start your Trencher.", a five-row limits table and
          two paragraphs of warnings before anything happened. Now they meet
          their merryman, dress and name him, read one plain sentence about
          what he will do, and start — practising first. Every number the old
          table showed is still one tap away under "See the exact limits", and
          going live is still its own explicit click with its warning beside it. */}
      <div className="create-intro create-merryman"><h1>Meet your merryman.</h1><p>Dress him, name him, then choose how he starts: with pretend money, so there is nothing to lose while you watch how he works, or with real money.</p></div>
      <Wardrobe id={DRAFT} seed={DRAFT} name={name.trim()||"your merryman"} embedded saveLabel="Keep this look"/>
      <fieldset disabled={busy} style={{border:0,padding:0,margin:0}}>
        <label className="create-label" htmlFor="agent-name">Name him</label><input className="create-input" id="agent-name" value={name} maxLength={24} onChange={e=>setName(e.target.value)}/>
        <div className="create-plain">
          <p><strong>How he trades.</strong> He hunts verified memecoin pools, has each one checked by an AI review before he buys, and sells on his own exit rules. No token addresses to enter.</p>
          <p><strong>His limits.</strong> Up to {usd(INITIAL_CAPS.perTradeUsdg)} a trade and {usd(INITIAL_CAPS.dailyUsdg)} a day. He stops buying if his account falls {INITIAL_CAPS.maxDrawdownPct}% below its best value. His trading pass lasts {INITIAL_CAPS.expiryDays} days; renewing it takes a new signature and a small network fee in ETH.</p>
        </div>
        <details className="create-details"><summary>See the exact limits</summary>
          <dl className="fund-breakdown"><div><dt>Planned entries</dt><dd>$2.50</dd></div><div><dt>Trencher vault limits</dt><dd>$5 per buy · $25 per 24 hours</dd></div><div><dt>Trading limits</dt><dd>${INITIAL_CAPS.perTradeUsdg} per trade · ${INITIAL_CAPS.dailyUsdg} per day · {INITIAL_CAPS.maxDrawdownPct}% drawdown · {INITIAL_CAPS.maxOpsPerDay} operations/day</dd></div><div><dt>Permission</dt><dd>{INITIAL_RENEWAL}</dd></div><div><dt>Network</dt><dd>Robinhood Chain</dd></div></dl>
        </details>
        <p className="create-note">Approve the wallet prompts to finish. Your signing wallet keeps ownership; keep access to your sign-in account.</p>
        {!TRENCHER_FACTORY&&<p className="flow-error" role="status">Trencher's verified trading vault is not configured on this installation. You can choose another strategy below.</p>}
        <div className="create-quick-actions">
          <button className="flow-primary" disabled={!TRENCHER_FACTORY} onClick={startPractising}>{busy?"Setting up your merryman…":"Start practising"}</button>
          <div className="create-live">
            <button className="copy-btn" disabled={!TRENCHER_FACTORY} onClick={goLive}>Go live with real money</button>
            <p className="create-note">Going live gives him permission to make real-money trades. They also need money in the account and, on the hosted app, Merrymen to have opened real trading for him. Every entry needs an AI review and must pass your limits. Memecoins can lose all their value.</p>
          </div>
          <button className="copy-btn" onClick={customise}>Customise strategy and limits</button>
        </div>
      </fieldset>
    </>}
    {step==="agent" && <><div className="create-intro"><Face name={name||"Your agent"} slug={null}/><h1>Meet your next agent.</h1><p>A name, a strategy, and room to make its own moves.</p></div><form onSubmit={submitAgent}><label className="create-label" htmlFor="agent-name">Agent name</label><input className="create-input" id="agent-name" value={name} maxLength={24} placeholder="What should we call it?" onChange={e=>setName(e.target.value)} required/><fieldset className="create-strategies"><legend>How should it trade?</legend>{STRATEGIES.map(s=><label className={strategy===s.id?"selected":""} key={s.id}><input type="radio" name="strategy" value={s.id} checked={strategy===s.id} onChange={()=>setStrategy(s.id)}/><span><strong>{s.name}{s.circle&&<i className="tag holders" title="Runs only while you hold $MERRYMEN">holders</i>}</strong><small>{s.description}{s.circle?" Runs only while you hold $MERRYMEN — pick it now and it opens nothing new until you do.":""}</small></span><span className="create-radio" aria-hidden>{strategy===s.id&&<Check size={13}/>}</span></label>)}</fieldset><div className="create-example" aria-live="polite"><span>Strategy example</span><p>{EXAMPLES[strategy]}</p></div>
            {/* THE READER'S STANDING, not the rule. The badge above states the
                requirement; this says whether THEY meet it, which is the only
                half that decides whether to press the button. "I had to go to
                /api/circle to check that and that's not good for normies." */}
            {circleShort && tier && (
                <div className="create-locked" role="status">
                  <strong>This one won&apos;t run yet.</strong>
                  {tier.why === "unreadable" ? (
                    <p>
                      We couldn&apos;t read your $MERRYMEN balance just now, so we can&apos;t tell
                      whether this strategy will run. That&apos;s our read failing, not your wallet
                      — try again in a moment.
                    </p>
                  ) : (
                    <p>
                      Your wallet holds {count(tier.holderTokens)} $MERRYMEN and this one
                      needs {count(tier.needTokens)}. Your agent will arm and read the
                      market, but until you hold enough it opens nothing new and leaves its basket as it
                      is; positions in a class vault are still closed by their own exit rules. Steady
                      basket and Strategist run
                      for everyone
                      {tier.energyGate
                        ? ` — on about a tenth of a standard day's energy below ${count(ENERGY.fullTokens)}`
                        : ""}
                      .
                    </p>
                  )}
                </div>
              )}
            {/* WHAT A NEW AGENT DOES NOT INHERIT. $MERRYMEN in the current
                agent's account counts toward THAT agent; it stays there, and
                a new agent starts without it. Said here, before the owner
                builds a second agent expecting the first one's standing. */}
            {tokensStayBehind && tier && (
              <p className="create-energy">
                The {count(tier.agentTokens)} $MERRYMEN in your current agent&apos;s account stays with
                that agent — a new agent starts without it.
              </p>
            )}
            {/* AND, ON A DEPLOYMENT THAT GATES ENERGY, THE CAPACITY IT WILL
                HAVE — said before anybody funds it, never after. */}
            {energyShort && (
                <p className="create-energy">
                  Your agent runs at full energy while your wallet and its account hold{" "}
                  {count(ENERGY.fullTokens)} $MERRYMEN between them; below that it still runs, on about a
                  tenth of a standard day&apos;s AI reviews and new trades. Stop-losses, take-profits and your own
                  orders are never limited; its own AI reviews — including of its open positions — are
                  paced along with the rest.
                </p>
              )}<button className="flow-primary" type="submit">Set trading limits <ArrowRight size={16}/></button></form></>}
    {step==="market" && <>
      {/* WHAT IT TRADES, ASKED ONCE, AT THE ONLY MOMENT IT IS FREE.
          Every answer here rides the settings write create() already makes, and
          any coin named here is sealed into the FIRST signature — so it needs
          no re-sign, no coverage banner, and none of the "why isn't it trading"
          journey that sent several owners to the group. */}
      <div className="create-intro"><h1>What should it trade?</h1><p>You can change any of this later — coins added here are covered by the permission you sign in a moment.</p></div>
      <fieldset className="create-mode">
        <legend>Markets</legend>
        <label><input type="radio" name="assetMode" checked={assetMode==="all"} onChange={()=>setAssetMode("all")}/> All assets · recommended</label>
        <label><input type="radio" name="assetMode" checked={assetMode==="stocks"} onChange={()=>setAssetMode("stocks")}/> Stocks only</label>
        <label><input type="radio" name="assetMode" checked={assetMode==="crypto"} onChange={()=>setAssetMode("crypto")}/> Crypto only</label>
      </fieldset>
      <p className="create-note">{assetMode==="stocks"?"Tokenised equities and ETFs only. Your agent will be idle while US markets are shut.":assetMode==="crypto"?"Coins only. Add at least one below, or your agent will have nothing to trade.":"Everything you pick below, stocks and coins alike."}</p>

      {assetMode!=="crypto" && <>
        <label className="create-label">Stocks &amp; ETFs</label>
        <div className="mm-chips">{STOCK_TOKENS.filter(t=>t.kind!=="memecoin").map(t=>
          <button key={t.symbol} type="button" className={`mm-toggle${basket.includes(t.symbol)?" on":""}`} aria-pressed={basket.includes(t.symbol)} onClick={()=>toggleBasket(t.symbol)}>{t.symbol}</button>)}
        </div>
      </>}

      {assetMode!=="stocks" && <>
        <label className="create-label">Coins</label>
        {wizardTokens.length===0
          ? <p className="create-note">None yet. Paste a contract address below to add one — it will be covered by the permission you sign next, with no second signature needed.</p>
          : <div className="mm-chips">{wizardTokens.map(t=>
              <button key={t.address} type="button" className={`mm-toggle${basket.includes(t.symbol)?" on":""}`} aria-pressed={basket.includes(t.symbol)} onClick={()=>toggleBasket(t.symbol)}>{t.symbol}</button>)}
            </div>}
        <div className="create-limits">
          <label>Symbol<input className="create-input" value={newCoin.symbol} maxLength={12} placeholder="CATE" onChange={e=>setNewCoin(n=>({...n,symbol:e.target.value}))}/></label>
          <label>Contract address<input className="create-input" value={newCoin.address} placeholder="0x…" onChange={e=>setNewCoin(n=>({...n,address:e.target.value}))}/></label>
          <label>Decimals<input className="create-input" inputMode="numeric" value={newCoin.decimals} onChange={e=>setNewCoin(n=>({...n,decimals:e.target.value}))}/></label>
        </div>
        <button type="button" className="copy-btn" onClick={addCoin}>add coin</button>
        {coinError && <p className="create-note" role="alert">{coinError}</p>}
      </>}

      {basket.length===0 && <p className="create-note" role="status">Pick at least one thing to trade, or your agent will have nothing to do.</p>}
      <button className="flow-primary" disabled={basket.length===0} onClick={toLimits}>Continue</button>
    </>}
    {step==="limits" && <><div className="create-intro"><h1>{assistantProposalId?"Your limits. Your call.":<>A little freedom.<br/>Clear limits.</>}</h1><p>{assistantProposalId?"Start in practice with simulated funds, or choose live trading. Only your wallet can authorize the limits you choose.":"Start small. You can change these limits later with a new signature and a small network fee in ETH."}</p></div>
      <div className="create-limits"><label>Per trade, USD<input className="create-input" inputMode="decimal" value={trade} disabled={busy} onChange={e=>setTrade(e.target.value)} maxLength={12}/></label><label>Per day, USD<input className="create-input" inputMode="decimal" value={day} disabled={busy} onChange={e=>setDay(e.target.value)} maxLength={12}/></label></div>
      <dl className="fund-breakdown"><div><dt>Trading permission</dt><dd>{INITIAL_RENEWAL}</dd></div><div><dt>Drawdown limit</dt><dd>{INITIAL_CAPS.maxDrawdownPct}%</dd></div><div><dt>Maximum operations</dt><dd>{INITIAL_CAPS.maxOpsPerDay} per day</dd></div><div><dt>Network</dt><dd>Robinhood Chain</dd></div></dl>
      <fieldset className="create-mode" disabled={busy}><legend>{t("mode.legend")}</legend><label><input type="radio" name="mode" checked={paper} onChange={()=>setPaper(true)}/> {t("mode.paperOption")}</label><label><input type="radio" name="mode" checked={!paper} onChange={()=>setPaper(false)}/> {t("mode.liveOption")}</label></fieldset><p className="create-note">{paper?t("mode.paperNote"):t("mode.liveNote")}</p>
      {!paper&&<label className="create-check"><input type="checkbox" checked={ack} disabled={busy} onChange={e=>setAck(e.target.checked)}/>{t("mode.ack")}</label>}
      {!privyOwner&&<div className="connect-boundary"><p>Your protected signing wallet is not ready. {reviewedSetup?.setup?.status==="awaiting_approval"?"You can review or decline this setup now. ":""}Creating the agent requires that wallet. {PRIVY_BETA?"Sign in with the same account you connected to your assistant, then wait for its wallet to become ready.":"Protected wallet sign-in is not enabled on this installation."}</p>{PRIVY_BETA&&<SignIn onDone={onSignedIn}/>}<RetryButton retrying={retrying} onRetry={onRefresh}/><a href="/grant">Wallet &amp; permissions</a></div>}
      <button className="flow-primary" disabled={busy||!privyOwner} onClick={createAsChosen}>{createLabel}</button>
      {reviewedSetup?.setup?.status==="awaiting_approval"&&<button className="connect-cancel" disabled={busy} onClick={()=>void declineSetup()}>Decline setup</button>}
    </>}
    {/* TWO OWNER MODELS, TWO DIFFERENT TRUTHS TO TELL.
        A Privy-owned account has NO key here, by design — showing dots and
        asking somebody to confirm they saved them is asking them to lie, and
        the sibling screen went further and warned them off funding an account
        that was working. So this step says what is actually true of each. */}
    {step==="backup"&&grant&&isPrivyOwned(grant)&&<><div className="create-intro"><h1>Your agent has a home.</h1><p>Your signing wallet holds the key that owns this account. There is nothing here to write down — merrymen never sees it, so it cannot show it to you or lose it.</p></div><div className="create-secret"><code>Held by your Privy login</code></div><label className="create-check"><input type="checkbox" checked={backupAck} onChange={e=>setBackupAck(e.target.checked)}/>I understand: if I lose access to my sign-in account, merrymen cannot recover these funds for me.</label><button className="flow-primary" disabled={!backupAck} onClick={()=>confirmPrivyBackup(grant)}>Continue</button></>}
    {step==="backup"&&grant&&!isPrivyOwned(grant)&&<><div className="create-intro"><h1>Your agent has a home.</h1><p>Save the recovery key before you go. It lets you recover this wallet if you lose this device.</p></div><label className="create-label">Recovery key</label><div className="create-secret"><code>{reveal ? grant.demoOwnerPrivateKey : "•••• •••• •••• •••• •••• ••••"}</code><button aria-label={reveal?"Hide recovery key":"Reveal recovery key"} onClick={()=>setReveal(!reveal)}>{reveal?<EyeOff size={18}/>:<Eye size={18}/>}</button></div><label className="create-check"><input type="checkbox" checked={backupAck} onChange={e=>setBackupAck(e.target.checked)}/>I saved my recovery key somewhere safe.</label><button className="flow-primary" disabled={!backupAck} onClick={()=>confirmKeyBackup(grant)}>Continue</button></>}
    {step==="fund"&&grant&&armed&&<ReadyMerryman name={name}/>}
    {step==="fund"&&grant&&<><div className="create-intro"><h1>{armed?(assistantProposalId?"Wallet connected.":"Ready when you are."):"One last connection."}</h1><p>{armed?(assistantProposalId?"Your signed permission is saved. Return to your chat and refresh Merryman to check activation and manage your agent.":paper ? "Your wallet is connected. Open your agent to check its status and follow paper trades." : "Your wallet is connected. Add trading funds, then open your agent to check its status."):"Your wallet is saved. Retry activation and confirm a fresh account-link signature. Your wallet, trading permission and limits stay the same."}</p></div>{armed?<><dl className="fund-breakdown"><div><dt>Agent</dt><dd>{name || "Your agent"}</dd></div><div><dt>Strategy</dt><dd>{STRATEGIES.find(s=>s.id===strategy)?.name ?? strategy}</dd></div><div><dt>Trading mode</dt><dd>{paper ? "Paper trading" : "Live trading"}</dd></div></dl>{strategy==="trencher"&&<p className="create-note">Brain reviews and eligible pools are required before Trencher buys. Open your agent to check its current status. Keep access to the sign-in account that controls your wallet.</p>}{strategy==="llm-strategist"&&<p className="create-note">Check your AI provider in <a href="/settings">Settings</a> before your strategist starts.</p>}{!paper&&<button className="flow-primary" onClick={()=>onFund(grant)}>Add trading funds</button>}{assistantProposalId?<><p className="create-note">A saved permission does not confirm a running worker. Return to the same chat and ask for its latest status. You can close this tab; Merrymen runs the worker.</p><button className="flow-primary" onClick={copyStatusPrompt}>{copied?"Copied":"Copy a status-check message"}</button><p className="mcp-setup-prompt">{STATUS_PROMPT}</p><a href="/agent">Open your agent</a><p className="create-note">If your assistant cannot see this agent, reconnect it and choose the agent to share. <a href="/connect/apps">Connected apps</a></p></>:<button className="flow-primary" onClick={openAgent}>Open your agent</button>}</>:<button className="flow-primary" disabled={busy} onClick={()=>void retryActivation()}>Retry activation</button>}</>}
    {status&&<p role="status" className="create-note">{status}</p>}{error&&<p role="alert" className="flow-error">{error}{isWallTooWide(error)&&<> <a href="/settings">Review custom tokens</a></>}</p>}
  </section>;
}

/** The moment it works: the merryman you dressed, celebrating. */
function ReadyMerryman({ name }: { name: string }) {
  // Snapshot at mount: the draft is handed to the new agent (and cleared) as
  // soon as its slug is known, and he must not change clothes mid-celebration.
  const [outfit] = useState(() => loadOutfit(DRAFT) ?? seededOutfit(DRAFT));
  return (
    <div className="create-ready-merryman">
      <Merryman outfit={outfit} base="happy" cue={{ key: "ready", clip: "celebrate" }} label={`${name || "Your merryman"} is ready`} bubble={`${name || "Your merryman"} is ready!`} bubbleTone="good" />
    </div>
  );
}
