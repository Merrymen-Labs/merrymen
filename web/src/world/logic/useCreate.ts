"use client";
/**
 * MAKING A NEW AGENT, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old create screen: the answers, the setup an
 * assistant prepared, the look for a wallet this owner already has, the first
 * permission and its signature, and activating it again when the service did
 * not take it. What used to be a row of early returns is one `phase`, asked in
 * the same order.
 *
 * IT LIVES ABOVE ANYTHING THAT ANIMATES and is never keyed by a step. A
 * signature, a settings write and the hand-over run in here, and a second copy
 * would not know that the first is still at it (`inFlight`).
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  DEFAULT_BASKET_SYMBOLS,
  DEFAULT_PERMISSION_DAYS,
  ENERGY,
  isEnergyReserveToken,
  isValidCustomToken,
  type CustomToken,
} from "@merrymen/core";
import { createPrivyOwnedWallet, isPrivyOwned, loadGrant, retryGrantHandoff, sameGrantPermission, type Grant, type GrantCaps } from "@/lib/session";
import { usePrivyOwner } from "@/terminal/usePrivyOwner";
import { verifiedAdapter } from "@/lib/verified-adapter";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { loadRecoveryGrants, trustedSavedGrant } from "@/lib/saved-grant-binding";
import { needsPermissionReplacement } from "@/lib/permission-replacement";
import type { AccountState } from "@/terminal/account-state";
import { requestJson } from "@/terminal/request-json";
import { fetchAccountForSession } from "@/terminal/account-session";
import { CAP_FIELD, parseAmount } from "@/lib/parse-amount";
import type { TierView } from "@/app/api/tier/route";
import { loadTier, newAgentQualifies } from "@/terminal/tier";
import { decimalSeparator, usd } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { approveMcpCreateSetup, declineMcpCreateSetup, loadMcpCreateReview, mcpSetupRequest, type McpCreateReview } from "@/terminal/mcp-create-setup";
import { leftOutOf } from "./settings-save";
import { coinFault } from "./coin-fault";

/**
 * `circle` MARKS A STRATEGY THE WORKER WILL NOT ACTUALLY RUN FOR A NON-HOLDER.
 *
 * `even-keel` and `dip-hunter` are Merry Circle strategies
 * (worker/src/strategies/registry.ts CIRCLE_STRATEGIES). The tick gates them on
 * `holderTier.bonusStrategies` and, for anyone below Merry Man, writes ONE warn
 * event and returns — every tick, for ever.
 *
 * This list offered both with no marking at all, so the flow was: pick "Even
 * keel", read "Keep the stocks in your basket evenly weighted", sign a grant,
 * send real money, and watch an agent that never buys anything. Reported
 * exactly that way: "the agent hasn't bought automatically a single stock token
 * during all day.... I don't know if it makes sense and first buys must be done
 * by user".
 *
 * Marked rather than hidden, and still selectable: a strategy nobody can see is
 * a strategy nobody buys $MERRYMEN for, and an owner who holds it would find it
 * missing. What was wrong was letting somebody choose it without knowing.
 */
export const STRATEGIES = [
  {id:"trencher",name:"Trencher",description:"Find verified memecoin pools, with Brain reviews and automatic exits."},
  {id:"steady-basket",name:"Steady basket",description:"Buy a little of your selected stocks on a schedule."},
  {id:"weekend-gap",name:"Weekend gap",description:"Buy selected tokenised stocks while their underlying market is closed, then sell when it reopens."},
  {id:"even-keel",name:"Even keel",description:"Keep the stocks in your basket evenly weighted.",circle:true},
  {id:"dip-hunter",name:"Dip hunter",description:"Look for pullbacks in the stocks you follow.",circle:true},
  {id:"llm-strategist",name:"Strategist",description:"Assess the market with AI and follow its reasoning."},
];
export const EXAMPLES:Record<string,string>={
  "trencher":"For example, assess an active memecoin pool, buy within your limits, and monitor it for an exit. No token addresses to add.",
  "steady-basket":"For example, buy small amounts of your selected stocks over time instead of buying everything at once.",
  "weekend-gap":"For example, enter a selected stock after its underlying market closes and exit when its price feed becomes fresh again, within your limits.",
  "even-keel":"For example, if one stock grows to dominate your basket, adjust positions toward your target weights.",
  "dip-hunter":"For example, wait for a pullback that matches the strategy before considering an entry.",
  "llm-strategist":"For example, assess current market information, explain a proposed move, and check it against your limits.",
};
/**
 * The first permission a new agent signs. Its lifetime is the shared monthly
 * default (`DEFAULT_PERMISSION_DAYS`) rather than a number of this screen's own:
 * it used to be seven days here, fourteen on the wallet page's "sensible
 * default" and seven again on the phone, so the one thing an owner of a working
 * agent had to remember — renew — came round weekly without anyone choosing it.
 *
 * The review copy below is RENDERED FROM THIS, never typed beside it: a review
 * that says "7 days" while the wallet signs thirty is a review of a different
 * permission from the one being signed.
 */
export const INITIAL_CAPS: GrantCaps={perTradeUsdg:10,dailyUsdg:50,expiryDays:DEFAULT_PERMISSION_DAYS,maxDrawdownPct:5,maxOpsPerDay:24};
/** "Lasts 30 days, then you renew it" — how long it runs, and that renewing it is the owner's to do. */
export const INITIAL_RENEWAL=`Lasts ${INITIAL_CAPS.expiryDays} days, then you renew it`;
export const STATUS_PROMPT="Check my Merryman's setup and current worker status, then show me what I can manage here.";
export const RISK_LABELS:Record<string,string>={strategistStopLossBps:"Stop loss",takeProfitBps:"Take profit",buyPerTickUsdg:"Amount per buy",llmMaxActionUsdg:"Maximum AI trade",slippageBps:"Slippage"};
/** One prepared strategy setting as the owner reads it: a share, or dollars. */
export const riskFigure=(key:string,value:number)=>key.endsWith("Bps")?`${value/100}%`:usd(value);

/** Said instead of signing for a list with nothing on it. */
export const NOTHING_LISTED="There is nothing on the list yet. Pick at least one thing it may buy.";
/** What stands between the owner and the steps, or "ready" for the steps themselves. */
export type CreatePhase="loading"|"failed"|"signed-out"|"declined"|"exists"|"resume"|"no-signer"|"checking"|"check-failed"|"invalid"|"ready";
/** While "checking": what is being read. */
export type CreateReading="saved-wallet"|"setup"|"assistant-setup";
export type CreateStep="quick"|"agent"|"market"|"limits"|"backup"|"fund";
export type Create=ReturnType<typeof useCreate>;

/**
 * THAT A KEY WAS PUT AWAY, as this browser remembers it. Storage that is
 * blocked or full throws on every touch. Then the backup is asked for again
 * next time, and nobody is held up on this step or loses the page over it.
 */
const BACKUP_KEY=(grant:Grant)=>`merrymen.backup.${grant.smartAccount.toLowerCase()}`;
const backupKept=(grant:Grant):boolean=>{try{return localStorage.getItem(BACKUP_KEY(grant))==="1";}catch{return false;}};
const keepBackup=(grant:Grant):void=>{try{localStorage.setItem(BACKUP_KEY(grant),"1");}catch{/* asked again next time */}};

export function useCreate({account,accountFailed=false,assistantProposalId,onRefresh,onBack,onDone}:{account:AccountState|null;accountFailed?:boolean;assistantProposalId?:string;onRefresh:()=>void;onBack:()=>void;onDone:()=>void}) {
  const t = useT();
  const [step,setStep]=useState<CreateStep>("quick");
  const [name,setName]=useState("My Merryman");
  const [strategy,setStrategy]=useState("trencher");
  /**
   * WHAT IT TRADES, ASKED DURING SETUP — and the reason this step exists at all.
   *
   * The wizard never asked. A new agent got the three-symbol equity default and
   * every universe decision was deferred to Settings, where an owner then found
   * a basket "full of all stocks", added a coin, and discovered it still would
   * not trade. Asking here costs one screen and removes that whole journey.
   *
   * THE SEQUENCING WIN IS THE POINT. `create()` seals `extraTokens` into the
   * grant it mints, so a coin named HERE is covered by the FIRST signature —
   * no re-sign, no coverage banner, no "why isn't it trading". The same coin
   * added afterwards needs a second signature before it can be sold, which is
   * the `no-exit` rule and the whole reason that journey is painful.
   */
  const [assetMode,setAssetMode]=useState<"all"|"stocks"|"crypto">("all");
  const [basket,setBasket]=useState<string[]>([...DEFAULT_BASKET_SYMBOLS]);
  /** Coins added in this wizard. Merged LOCALLY into the mint — see create(). */
  const [wizardTokens,setWizardTokens]=useState<CustomToken[]>([]);
  const [newCoin,setNewCoin]=useState({symbol:"",address:"",decimals:"18"});
  const [coinError,setCoinError]=useState("");
  /**
   * THIS READER STANDING AGAINST THE RULE, not the rule.
   *
   * The badge states the requirement; it never said whether YOU meet it, which
   * is the only half that decides whether to press the button. Reported as
   * "the app should warn more eye-catching when someone has chosen a
   * holder-only strategy and don't have access to it… I had to go to
   * /api/circle to check that and that's not good for normies".
   */
  const [tier,setTier]=useState<TierView|null>(null);
  useEffect(()=>{void loadTier().then(setTier);},[]);
  // Null on a legacy session — which is what keeps an existing Merryman on
  // its existing owner key.
  const privyOwner=usePrivyOwner();
  const [paper,setPaper]=useState(true);
  const [trade,setTrade]=useState("10");
  const [day,setDay]=useState("50");
  const [ack,setAck]=useState(false);
  const [backupAck,setBackupAck]=useState(false);
  const [reveal,setReveal]=useState(false);
  const [grant,setGrant]=useState<Grant|null>(null);
  const [armed,setArmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const inFlight=useRef(false);
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");
  const [declined,setDeclined]=useState(false);
  const [copied,setCopied]=useState(false);
  const [setupRequest,setSetupRequest]=useState<ReturnType<typeof mcpSetupRequest>|null>(null);
  const setupOwner=account?.session.address?.toLowerCase()??"";
  const activeOwner=useRef(setupOwner);
  activeOwner.current=setupOwner;
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const [assistantSetup,setAssistantSetup]=useState<{owner:string;id:string;setup:McpCreateReview|null;error:string}|null>(null);
  useEffect(()=>{setSetupRequest(mcpSetupRequest(assistantProposalId===undefined?window.location.search:`?proposal=${encodeURIComponent(assistantProposalId)}`));},[assistantProposalId]);
  useEffect(()=>{
    if(!setupRequest?.id||!setupOwner||grant)return;
    let active=true;
    const id=setupRequest.id;
    setAssistantSetup(null);
    setDeclined(false);
    void loadMcpCreateReview(id,setupOwner).then(setup=>{
      if(!active)return;
      setAssistantSetup({owner:setupOwner,id,setup,error:""});
      setName(setup.name);setStrategy(setup.strategy);setAssetMode(setup.assetMode);setBasket(setup.basket);
      setPaper(true);setAck(false);setStep("limits");
    }).catch(e=>{if(active)setAssistantSetup({owner:setupOwner,id,setup:null,error:e instanceof Error?e.message:"Could not load your assistant's setup."});});
    return()=>{active=false;};
  },[setupRequest,setupOwner,grant]);
  const reviewedSetup=assistantSetup?.owner===setupOwner&&assistantSetup.id===setupRequest?.id?assistantSetup:null;
  const savedContext=account ? `${account.session.hosted}:${account.session.address?.toLowerCase()??""}:${account.status.exists}` : "";
  const [savedRecovery,setSavedRecovery]=useState<{context:string;grant:Grant|null;failed:boolean}|null>(null);
  async function recoverableFor(session:AccountState["session"]):Promise<Grant|null>{
    for(const candidate of [loadGrant("spot"),...loadRecoveryGrants("spot")]){
      if(candidate&&await trustedSavedGrant(candidate,session,window.location.origin))return candidate;
    }
    return null;
  }
  useEffect(()=>{
    let active=true;
    if(!account){setSavedRecovery(null);return;}
    setSavedRecovery(null);
    void recoverableFor(account.session).then(saved=>{
      if(active)setSavedRecovery({context:savedContext,grant:saved,failed:false});
    }).catch(()=>{if(active)setSavedRecovery({context:savedContext,grant:null,failed:true});});
    return()=>{active=false;};
  },[account,savedContext]);
  useEffect(()=>{
    // Assistant drafts describe a new wallet. Never adopt an existing wallet
    // or its settings into that review; it stays blocked below, but declinable.
    if(!account?.status.grant||!setupRequest||setupRequest.id||setupRequest.invalid)return;
    void requestJson<{values:{liveTradingEnabled?:boolean;agentName?:string;strategy?:string}}>("/api/settings").then(({values})=>{setPaper(!(values.liveTradingEnabled ?? false));setName(values.agentName ?? "");setStrategy(values.strategy ?? "steady-basket");}).catch(()=>{});
    const local=loadGrant("spot");
    if(local?.smartAccount.toLowerCase()===account.status.grant.smartAccount.toLowerCase()) {
      setGrant(local);setArmed(account.status.exists);
      const saved=backupKept(local);
      setStep(isPrivyOwned(local) || saved ? "fund" : "backup");
    }
  },[account?.status.grant?.smartAccount,setupRequest]);
  useEffect(()=>{
    if(!grant || step!=="backup")return;
    const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();};
    window.addEventListener("beforeunload",guard);
    return()=>window.removeEventListener("beforeunload",guard);
  },[grant,step]);
  const recovery=savedRecovery?.context===savedContext?savedRecovery:null;
  const at=((): {phase:CreatePhase;reading?:CreateReading}=>{
    // A FAILED READ IS NOT A SLOW ONE. Both leave `account` null, and this line
    // said "Loading your account…" for either — for ever, after a failure, with
    // nothing to press. See AccountEntry.
    if(!account || accountFailed)return {phase:accountFailed ? "failed" : "loading"};
    // A visitor can dress their merryman BEFORE signing in: the look is kept in
    // this browser (DRAFT) and becomes the agent's once it exists. Signing in is
    // then the one step between them and a practising merryman, not the first.
    if(account.session.hosted && !account.session.address)return {phase:"signed-out"};
    if(declined)return {phase:"declined"};
    if(account.status.exists && !grant)return {phase:"exists"};
    if((grant&&needsPermissionReplacement(grant))||(!account.status.exists&&recovery?.grant))return {phase:"resume"};
    // This wizard always creates a mainnet account, including in paper mode.
    // Do not write settings or generate a key while the protected signer is
    // unavailable. Existing grants keep their backup, renew and recovery paths.
    // An owner session is enough to review or decline a proposal. Only wallet
    // creation needs the protected signer, enforced again by create() below.
    // Ordinary creation can explain this on the first render, before the URL
    // effect runs. Explicit or parsed assistant requests keep their review path.
    if(!grant&&!privyOwner&&!assistantProposalId&&!setupRequest?.id)return {phase:"no-signer"};
    if(!grant&&!account.status.exists&&!recovery)return {phase:"checking",reading:"saved-wallet"};
    if(!grant&&recovery?.failed)return {phase:"check-failed"};
    if(!grant&&!setupRequest)return {phase:"checking",reading:"setup"};
    if(!grant&&(setupRequest?.invalid||reviewedSetup?.error))return {phase:"invalid"};
    if(!grant&&setupRequest?.id&&!reviewedSetup?.setup)return {phase:"checking",reading:"assistant-setup"};
    return {phase:"ready"};
  })();
  const phase=at.phase,reading=at.reading??null;
  // Reading or rejecting a validated pending draft only needs the owner
  // session. Wallet/recovery blockers must not hide that decision from them.
  const pendingReview=setupRequest?.id?reviewedSetup?.setup?.status==="awaiting_approval"?{kind:"review" as const,setup:reviewedSetup.setup}:reviewedSetup?.error?{kind:"error" as const,message:reviewedSetup.error}:!reviewedSetup?{kind:"loading" as const}:null:null;
  /** That draft, where something else stands in the way of the steps; null wherever it is not to be drawn. */
  const blockedReview=phase==="exists"||phase==="resume"||phase==="check-failed"||reading==="saved-wallet"?pendingReview:null;
  async function create(practice=paper, liveConsent=false) {
    if(inFlight.current || busy || grant || !account)return;
    if(!privyOwner){setError("Your signing wallet is not ready. Sign in with X or email and try again.");return;}
    if(!name.trim()){setError(t("create.errName"));return;}
    if(strategy==="trencher"&&!TRENCHER_FACTORY){setError("Trencher's verified trading vault is not configured on this installation. Choose another strategy or try again after setup is complete.");return;}
    // AN EMPTY LIST IS NOT A CHOICE. Saved, it stands for the standard list, which nobody here has seen or picked. So
    // whichever page asks, nothing is saved and nothing is signed until there is something on it.
    if(strategy!=="trencher"&&basket.length===0){setError(NOTHING_LISTED);return;}
    // WAS `validAmount`, which took a dot decimal and nothing else — while the
    // field above is `inputMode="decimal"`, which renders a COMMA key on a
    // Spanish, German, French, Portuguese, Turkish or Indonesian keyboard. The
    // app handed people the separator its only validator refused, then said
    // "Enter positive amounts", which names neither thing that is wrong. On
    // the one screen where somebody bounds their own risk, that is a dead end.
    const perTrade=parseAmount(trade,CAP_FIELD),perDay=parseAmount(day,CAP_FIELD);
    for(const [labelKey,r] of [["create.labelPerTrade",perTrade],["create.labelPerDay",perDay]] as const){
      if(r.ok)continue;
      // Each refusal names the actual problem, and the ambiguous one names both
      // readings rather than picking one: "1.000" is a thousand in Berlin and
      // one in Boston, and a cap is sealed into a signature that cannot be
      // edited afterwards.
      //
      // THE FIELD NAME IS A PLACEHOLDER, not a prefix glued on in front. "Per
      // trade: enter an amount" is English word order, and several of the
      // shipped languages put the label somewhere else in the sentence.
      const label=t(labelKey);
      setError(r.reason==="ambiguous"?t("create.errAmbiguous",{label,a:r.readings[0]!,b:r.readings[1]!})
        :r.reason==="out-of-range"?t("create.errRange",{label,min:r.min,max:r.max})
        // The example is written in the reader's own separator. A hint that
        // shows a dot to somebody whose keyboard has a comma is the original
        // bug wearing a helpful expression.
        :t("create.errAmount",{label,sep:decimalSeparator()}));
      return;
    }
    if(!perTrade.ok||!perDay.ok)return;
    if(perTrade.value>perDay.value){setError(t("create.errOrder"));return;}
    if(!practice&&!ack&&!liveConsent){setError(t("create.errAck"));return;}
    inFlight.current=true;
    setPaper(practice);setBusy(true);setError("");
    try {
      // The account prop may have been loaded before another tab changed login.
      // Confirm this tenant and its no-agent status before any settings write.
      const current=await fetchAccountForSession(account.session);
      if(current.kind!=="ready"){
        onRefresh();
        throw new Error("We couldn't confirm your account. Try again after it reloads.");
      }
      if(current.account.status.exists){throw new Error("An agent is already active. Open your agent instead of creating another wallet.");}
      if(current.account.session.hosted&&privyOwner.account.address.toLowerCase()!==current.account.session.address?.toLowerCase())throw new Error("Your signing wallet changed. Wait for the wallet for this signed-in account, then try again.");
      // A stop may have removed the server grant while another tab retained
      // its revocation journal. Re-check immediately before any settings write
      // or new signature; the initial UI check is not an authorization cache.
      const saved=await recoverableFor(current.account.session);
      if(saved){setSavedRecovery({context:savedContext,grant:saved,failed:false});throw new Error("Resume your saved wallet on the Permission page before creating another permission.");}
      // Recheck expiry, connection standing and owner immediately before the
      // settings write/signature. A loaded setup is not an authorization cache.
      let setup:McpCreateReview|null=null;
      if(setupRequest?.id){
        const review=reviewedSetup?.setup;
        if(!review||review.owner!==current.account.session.address?.toLowerCase())throw new Error("Review your setup again before signing.");
        setStatus(review.status==="awaiting_approval"?"Approving your setup…":"Checking your approved setup…");
        setup=await approveMcpCreateSetup(review);
        // Approval can involve a slow request. Do not carry its result across
        // a login change, unmount, or a wallet created in another tab.
        const afterApproval=await fetchAccountForSession(current.account.session);
        if(!mounted.current||activeOwner.current!==review.owner||afterApproval.kind!=="ready"){
          onRefresh();
          throw new Error("Your signed-in account changed. Review the setup again before signing.");
        }
        if(afterApproval.account.status.exists)throw new Error("An agent is already active. Open your agent instead of creating another wallet.");
        if(await recoverableFor(afterApproval.account.session))throw new Error("Resume your saved wallet on the Permission page before creating another permission.");
        setAssistantSetup({owner:setup.owner,id:setup.id,setup,error:""});
      }
      const settings=await requestJson<{values:{customTokens?:unknown[];v4AdapterAddress?:string;ponsAdapterAddress?:string;ponsClassVaultFactory?:string}}>("/api/settings");
      const address=(value?:string)=>value&&/^0x[0-9a-fA-F]{40}$/.test(value) ? value as `0x${string}` : undefined;
      const pons=await verifiedAdapter(address(settings.values.ponsAdapterAddress),4663,setStatus);
      // The market answers ride the settings write that was already happening —
      // one round trip, not four.
      // A coin named here goes before one of that name that was saved earlier, and none is sent twice: after a signature
      // that was refused, the write before it has already saved this one.
      const before=((settings.values.customTokens??[]) as CustomToken[]).filter(t=>!wizardTokens.some(w=>w.address.toLowerCase()===t?.address?.toLowerCase()));
      let choices={};
      const kept:{ignored?:unknown}|null=await requestJson("/api/settings",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(choices={...setup?.riskSettings,owner:account.session.hosted?account.session.address:undefined,agentName:name.trim(),strategy,paperTradingEnabled:true,liveTradingEnabled:!practice,assetMode:strategy==="trencher"?"crypto":assetMode,basketSymbols:strategy==="trencher"?[]:basket,customTokens:[...wizardTokens,...before],...(strategy==="trencher"?{discoveryEnabled:true,officialCoinsEnabled:true,trencherFastEnabled:true,trencherLiveEnabled:!practice,tickSeconds:15}:{})})});
      // NOTHING IS SIGNED FOR AN AGENT THAT WOULD NOT RUN AS CHOSEN. What the
      // server left out was not saved, and practice or real money is among it.
      const missed=leftOutOf(kept?.ignored,choices);
      if(missed)throw new Error(`${missed} Nothing was signed. Reload the page and try again.`);
      /**
       * MERGED LOCALLY, NOT RE-READ — and getting this wrong would silently
       * undo the whole point of the step.
       *
       * `settings` was fetched BEFORE the PUT above, so re-reading
       * `settings.values.customTokens` here would miss every coin the owner just
       * named in the wizard. They would be stored, and then left out of the
       * signature that is about to be minted — so the agent would watch them and
       * refuse to buy them on `no-exit`, which is precisely the journey this
       * step exists to remove.
       */
      // The PARSED values, not `Number(trade)`. The raw string is what the
      // owner typed, and `Number("10,50")` is NaN while `Number("1.000")` is 1.
      const mintOptions={caps:{...INITIAL_CAPS,perTradeUsdg:perTrade.value,dailyUsdg:perDay.value},chainId:4663,extraTokens:[...((settings.values.customTokens??[]) as CustomToken[]),...wizardTokens].filter(isValidCustomToken) as CustomToken[],v4AdapterAddress:address(settings.values.v4AdapterAddress),ponsAdapterAddress:pons,ponsClassVaultFactory:address(settings.values.ponsClassVaultFactory),...(strategy==="trencher"?{trencherFactory:TRENCHER_FACTORY as `0x${string}`} : {}),hostedAs:account?.session.hosted ? account.session.address as `0x${string}` : undefined,onStatus:setStatus};
      const result=await createPrivyOwnedWallet(privyOwner.account,privyOwner.did,mintOptions);
      setGrant(result.local);setArmed(result.handoff.ok);setStep(isPrivyOwned(result.local)?"fund":"backup");setStatus("");
      if(!result.handoff.ok)setError(result.handoff.error ?? "Your wallet was created, but the service could not activate your agent. Retry activation with this saved permission.");
    }catch(e){setStatus("");setError(e instanceof Error ? e.message : "Could not create your agent. Try again.");}
    finally{inFlight.current=false;setBusy(false);}
  }
  async function declineSetup(){
    const review=reviewedSetup?.setup;
    if(!review||!account||inFlight.current||busy)return;
    inFlight.current=true;setBusy(true);setError("");
    try{
      const current=await fetchAccountForSession(account.session);
      if(current.kind!=="ready"||current.account.session.address?.toLowerCase()!==review.owner)throw new Error("Your signed-in account changed. Reload before deciding this setup.");
      await declineMcpCreateSetup(review);
      if(mounted.current&&activeOwner.current===review.owner)setDeclined(true);
    }catch(e){setError(e instanceof Error?e.message:"Could not decline this setup. Try again.");}
    finally{inFlight.current=false;setBusy(false);}
  }
  async function retryActivation(){
    if(!grant || inFlight.current || busy || !account)return;
    inFlight.current=true;
    setBusy(true);setError("");
    try{
      if(needsPermissionReplacement(grant))throw new Error("This permission was selected for revocation. Resume it on the Permission page instead of activating it again.");
      const current=await fetchAccountForSession(account.session);
      if(current.kind!=="ready"||!await trustedSavedGrant(grant,current.account.session,window.location.origin)){
        onRefresh();throw new Error("This saved wallet could not be verified for your current account. Open the Permission page.");
      }
      if(needsPermissionReplacement(grant))throw new Error("This permission is awaiting replacement. Resume it on the Permission page.");
      if(current.account.status.exists){
        if(!sameGrantPermission(current.account.status.grant,grant))throw new Error("Another permission is active for this account. Reload before continuing.");
        // A lost response can leave this permission durably stored. Match all
        // public bounds/provenance before skipping another handoff or signature.
        setArmed(true);onRefresh();return;
      }
      if(account.session.hosted&&(!privyOwner||!isPrivyOwned(grant)))throw new Error("Open the Permission page to confirm the signer for this saved wallet.");
      const handoff=await retryGrantHandoff(grant,account.session.hosted&&privyOwner?{
        ownerSigner:{account:privyOwner.account,binding:"privy-did-owner-v1",did:privyOwner.did},
        tenant:current.account.session.address as `0x${string}`,
        beforeSubmit:async()=>{
          if(needsPermissionReplacement(grant))throw new Error("This permission is awaiting replacement. Resume it on the Permission page.");
          const latest=await fetchAccountForSession(account.session);
          if(latest.kind!=="ready"||!await trustedSavedGrant(grant,latest.account.session,window.location.origin))throw new Error("Your signed-in account changed while confirming the wallet. Reload before retrying activation.");
          if(needsPermissionReplacement(grant))throw new Error("This permission is awaiting replacement. Resume it on the Permission page.");
          if(latest.account.status.exists&&!sameGrantPermission(latest.account.status.grant,grant))throw new Error("Another permission is active for this account. Reload before continuing.");
        },
      }:undefined);
      if(!handoff.ok)throw new Error(handoff.error??"Could not activate your agent. Your saved permission is ready to retry.");
      setArmed(true);onRefresh();
    }catch(e){setError(e instanceof Error ? e.message : "Could not activate your agent.");}finally{inFlight.current=false;setBusy(false);}
  }
  const steps=assistantProposalId?["limits","fund"]:(strategy==="trencher"?["agent","limits","fund"]:["agent","market","limits","fund"]);
  if(grant?.demoOwnerPrivateKey)steps.splice(steps.length-1,0,"backup");
  const index=steps.indexOf(step);

  // JUDGED ON THE WALLET ALONE. The standing counts the owner's
  // wallet and their current agent's account together, but a new
  // agent is a new, empty account — so a figure that includes the
  // old one would promise this agent tokens it will not have. And
  // an unread count is a dash, never `?? 0`.
  const circleShort=STRATEGIES.find((x) => x.id === strategy)?.circle &&
    tier &&
    tier.why !== "sign-in" &&
    !newAgentQualifies(tier);
  /** $MERRYMEN in the current agent's account, which a new agent does not start with. */
  const tokensStayBehind=tier && tier.agentTokens !== null && tier.agentTokens > 0;
  /** Energy is gated here and the wallet alone is short of full: said before anybody funds it. */
  const energyShort=tier &&
    tier.energyGate &&
    tier.why === "ok" &&
    tier.holderTokens !== null &&
    tier.holderTokens < ENERGY.fullTokens &&
    !STRATEGIES.find((x) => x.id === strategy)?.circle;

  const back=()=>step==="limits"?setStep(strategy==="trencher"?"agent":"market"):step==="market"?setStep("agent"):onBack();
  /** The two ways to start from the first step. Pressing `goLive` IS the consent to real money, so its warning stands beside it. */
  const startPractising=()=>void create(true);
  const goLive=()=>void create(false,true);
  /** The last step's button: practice or real money as chosen there, and real money only with `ack` ticked. */
  const createAsChosen=()=>void create();
  const createLabel=busy?"Creating your agent…":reviewedSetup?.setup?.status==="awaiting_approval"?(paper?"Approve and create practice agent":"Approve and create live agent"):assistantProposalId?(paper?"Create practice agent":"Create live agent"):"Create agent";
  const customise=()=>{setError("");setStep("agent");};
  const submitAgent=(e:FormEvent)=>{e.preventDefault();if(!name.trim()){setError(t("create.errName"));return;}setError("");setStep(strategy==="trencher"?"limits":"market");};
  const toggleBasket=(symbol:string)=>setBasket(b=>b.includes(symbol)?b.filter(s=>s!==symbol):[...b,symbol]);
  const addCoin=()=>{
    setCoinError("");
    const candidate={symbol:newCoin.symbol.trim(),address:newCoin.address.trim(),decimals:Number(newCoin.decimals)};
    if(!isValidCustomToken(candidate)){setCoinError("Needs a short symbol, a full 0x… address (42 characters) and whole-number decimals.");return;}
    // $MERRYMEN is energy, never a coin the permission covers (every signer drops it).
    if(isEnergyReserveToken(candidate.address)){setCoinError("That's $MERRYMEN — your agent's energy, not a coin it trades, so it isn't added here. Once your agent exists, ask it in chat to get its $MERRYMEN, or send it to the agent's account on Robinhood Chain.");return;}
    if(wizardTokens.some(t=>t.address.toLowerCase()===candidate.address.toLowerCase())){setCoinError("That address is already on the list.");return;}
    if(coinFault(candidate,wizardTokens)==="name"){setCoinError(`Something else is called ${candidate.symbol} here. Give this coin another short name.`);return;}
    // BOTH WRITES, as everywhere else: added AND selected. The distinction
    // between "know about this" and "trade it" is real, but hiding the
    // second half is what made it a trap.
    setWizardTokens(t=>[...t,candidate as CustomToken]);
    setBasket(b=>b.includes(candidate.symbol)?b:[...b,candidate.symbol]);
    setNewCoin({symbol:"",address:"",decimals:"18"});
  };
  /** Coins named here before a reload, put back as they were. What could not be added now is not put back. */
  const restoreCoins=useCallback((coins:readonly {symbol:string;address:string;decimals:number}[])=>setWizardTokens(coins.filter((t,i)=>coinFault(t,coins.slice(0,i))===null) as CustomToken[]),[]);
  const toLimits=()=>{setError("");setStep("limits");};
  /** "I understand" for an account whose key the Privy login holds; and "I saved it" for one whose key this browser showed. */
  const confirmPrivyBackup=(grant:Grant)=>{keepBackup(grant);setStep("fund");};
  const confirmKeyBackup=(grant:Grant)=>{keepBackup(grant);setReveal(false);setStep("fund");};
  const copyStatusPrompt=()=>{void navigator.clipboard?.writeText(STATUS_PROMPT).then(()=>setCopied(true)).catch(()=>setCopied(false));};
  const openAgent=()=>{onRefresh();onDone();};

  return {
    t, phase, reading, step, setStep, steps, index, name, setName, strategy, setStrategy, assetMode, setAssetMode, basket, setBasket,
    wizardTokens, newCoin, setNewCoin, coinError, tier, privyOwner, paper, setPaper, trade, setTrade, day, setDay, ack, setAck,
    backupAck, setBackupAck, reveal, setReveal, grant, armed, busy, status, error, setError, declined, copied, setupRequest,
    reviewedSetup, recovery, blockedReview, declineSetup, retryActivation, circleShort, tokensStayBehind, energyShort, back,
    startPractising, goLive, createAsChosen, createLabel, customise, submitAgent, toggleBasket, addCoin, restoreCoins, toLimits,
    confirmPrivyBackup, confirmKeyBackup, copyStatusPrompt, openAgent,
  };
}
