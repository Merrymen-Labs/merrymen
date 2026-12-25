"use client";

import Link from "../Link";
import { HolderLink } from "../HolderLink";
import { XPosting } from "../XPosting";
import { TelegramCreateBot } from "../TelegramCreateBot";
import { AgentImageField } from "../AgentImageField";
import { isCircleStrategyId } from "../strategy";
import { FormPage as AppShell, FormHeading as PageHeader } from "../FormPage";
import { ENERGY, MERRYMEN_GATEWAY_ORIGIN, SLIPPAGE_BPS_MAX, TELEGRAM_GROUPS_CHATTINESS, type TelegramGroupsChattiness } from "@merrymen/core";
import { telegramLabel, telegramRow, type AgentDown, type TelegramRow } from "../agent-status";
import SetupChecklist from "../SetupChecklist";
import { SettingsProposal } from "../SettingsProposal";
import { count } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { CHATTINESS_LABEL, telegramListening, useSettingsForm } from "@/world/logic/useSettingsForm";
// QUARANTINED alongside /grant. A settings form is not a surface anybody shares
// from a phone, and its ~30 fields are styled against the old sheet — so it
// keeps it, and the sheet no longer reaches anything else.

function Field(props: {
  label: string;
  hint?: React.ReactNode;
  /** Optional "get a key ↗" link shown beside the label (opens the provider). */
  action?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <div className="mm-field setting-field">
    <label>
      <span className="mm-labelrow">
        <span className="mm-label">{props.label}</span>
        {props.action && (
          <a className="mm-getkey" href={props.action.href} target="_blank" rel="noreferrer">
            {props.action.label} ↗
          </a>
        )}
      </span>
      <span className="mm-input">{props.children}</span>
    </label>
    {/* THE EXPLANATION IS ALWAYS ON THE PAGE, under the control it is about.
        It sat behind a "?" that opened a floating card; the page is meant to
        explain itself, and a hint nobody opens explains nothing. */}
    {props.hint && <p className="mm-hint setting-hint">{props.hint}</p>}
    </div>
  );
}

function TelegramListeningNote({ row }: { row: TelegramRow }) {
  const t = useT();
  const heard = telegramListening(row, t);
  if (!heard) return null;
  const { text, codeShown } = heard;
  return (
    <div className="mm-danger" role="status">
      {text}
      {row.kind === "not-listening" && codeShown ? <> {t("settings.tg.codeWhenBack")}</> : null}
    </div>
  );
}

/** `onSaved`: after a save the server accepted — App hands it the chat's re-read, so the chips already on screen offer the ceiling just set. */
export default function SettingsPage({onFund, slug, onSaved, agentDown = null, liveBlocker = null}:{onFund:()=>void; slug: string | null; onSaved?: () => void;
  /** Why nothing will mint a Telegram link code now, from /api/grants (App.tsx, agent-status.ts agentDownOf). */
  agentDown?: AgentDown | null;
  /** The worker's reason for not trading for real, from the same answer: the Live trading switch says what it can and cannot do now. */
  liveBlocker?: string | null}) {
  const t = useT();
  const form = useSettingsForm({ slug, onSaved, agentDown, liveBlocker });

  if (!form.ready) {
    const { loadError, retry } = form;
    return (
      <AppShell>
        <PageHeader title="Settings" />
        <div className="mm-wrap">
          {loadError ? <><p role="alert" className="mm-note">Could not load your settings.</p><button className="mm-btn" onClick={retry}>Try again</button></> : <p role="status" className="mm-note">Loading settings…</p>}
        </div>
      </AppShell>
    );
  }

  const {
    view, draft, status, telegramCreating, telegramCreateAvailable, setTelegramCreateAvailable, trencherPrepared,
    settingsVerified, errors, botClaimed, botMoved, hosted, fomoOn, tg, setTgEnabled, setTgControl, setTgTransfer,
    setTgNotify, setTgGroups, setTgGroupCoins, setTgChattiness, setVirtualsEnabled, setDeskEnabled,
    setXPublicWalletIntro, setXTokenAddresses, setXTradeResults, setScoutEnabled, setClassSnipe, setLiveTrading,
    setAssetMode, setDiscoveryEnabled, setFomoData, setFomoMonitoring, setFomoFollow, setTrencherLive,
    setTrencherFast, setOfficialCoins, tgTest, telegramLaunchNote, setPcEnabled, setAgentEnabled, setAgentAutoShell,
    newToken, setNewToken, tradeNewToken, setTradeNewToken, tokenError, availableModels, modelsLoading, modelsError,
    tier, set, numError, setNum, v, urlPlaceholder, toggleSymbol, addToken, removeToken, save, retry, d,
    hasUnsavedChanges, activeSymbols, listedCoins, activeTokens, unsellable, secretPlaceholder, providers,
    llmProviderVal, prov, providerKeyField, providerKeyView, providerModelVal, setProviderModel, providerNeedsKey,
    tgEnabledVal, tgControlVal, tgTransferVal, tgNotifyVal, tgGroupsVal, tgGroupCoinsVal, tgChattinessVal,
    virtualsEnabledVal, deskEnabledVal, scoutEnabledVal, classSnipeVal, liveTradingVal, liveHold, liveWords,
    assetModeVal, discoveryEnabledVal, fomoDataVal, fomoMonitoringVal, fomoFollowVal, fomoFleetOnly, trencherLiveVal,
    officialCoinsVal, trencherPresetSelected, allowlistVal, pcEnabledVal, agentEnabledVal, agentAutoShellVal, capsVal,
    shellListVal, appListVal, toggleCap, PC_CAPS, testTelegram, prepareTrencher, telegramCreateChanged,
    telegramCreateConnected, telegramCreateMissing, chooseProvider, clearKey, addChatId, removeChatId,
    addShellCommand, removeShellCommand, addApp, removeApp, keepBotThere, trencherFastVal, xPublicWalletIntroVal,
    xTokenAddressesVal, xTradeResultsVal, proposalSymbols,
  } = form;

  return (
    <AppShell>
      {/* The rail, the tape, the tab bar and the search — none of which this
          page has ever had. Clicking Settings in the rail used to drop the
          reader onto a screen with no navigation at all and a brand mark as
          the only way back. */}
      <PageHeader title="Settings" />

      {/* SAY IT, THEN APPROVE IT. The first thing on the page is the way most
          owners will change anything: describe it, see the before and after,
          tap Approve. It is also where the agent's "Review & approve" button
          from Telegram and Chat lands (#proposal, ?propose=…). The form below
          is unchanged for anyone who would rather set a dial by hand. */}
      <div id="proposal">
        <SettingsProposal
          values={view.values as Record<string, unknown>}
          defaults={view.defaults as unknown as Record<string, unknown>}
          owner={view.owner}
          symbols={proposalSymbols}
          hosted={view.owner !== null}
          liveHold={liveHold}
          fomo={fomoOn}
          onApplied={retry}
        />
      </div>

      <fieldset className="mm-wrap" disabled={status === "saving…"} style={{ border: 0, minWidth: 0, margin: 0, padding: 0 }}>
        <p className="mm-note">
            Leave an API key blank to keep the saved key.
        </p>

        {/* Setup steps live here after the /app muster is done — a quiet, honest
            status strip read from real state, and a fast way back to fund or re-key. */}
        <SetupChecklist onFund={onFund} paper={view.values.paperTradingEnabled ?? view.defaults.paperTradingEnabled}/>

          {/* ── PAPER OR LIVE ───────────────────────────────────────────────
              THE SWITCH THAT DID NOT EXIST.

              Two other screens have been telling owners to "turn paper trading
              on in Settings" for months. There was no control here — not for
              paper, not for live — so the only way to change how an agent
              treated real money was a chat command most owners never found.
              Worse, it would not have helped: until `liveTradingEnabled` was
              added, nothing anywhere withheld permission to trade for real, and
              a funded agent on mainnet traded real money whatever its owner had
              chosen in the create wizard.

              FIRST ON THE PAGE because it outranks everything below it. A
              strategy, a cap or a venue only matters once you know whether the
              money is real. */}
          <div className="mm-section">{t("settings.section.tradingMode")}</div>
          <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.liveTrading")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={liveTradingVal}
                  onChange={(e) => setLiveTrading(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">{liveWords.state}</span>
              </span>
              <span className="mm-hint">{liveWords.hint}</span>
            </label>
          </div>
          {!liveTradingVal && (view.values.liveTradingEnabled ?? d.liveTradingEnabled) && (
            /* TURNING IT OFF IS NOT A NEUTRAL ACT IF REAL MONEY IS ALREADY OUT.
               On the paper rail the tick values the PAPER BOOK — positions come
               from `paperPositionsOf(bookRow.shares)` and nothing reads the
               chain — so tokens bought with real funds become invisible to the
               agent: no stop-loss, no take-profit, no exit of any kind, and a
               screen showing a tidy simulated book over the top of them.
               Nothing warns about it anywhere else, and switching back is the
               only thing that restores it. */
            <p className="mm-hint" style={{ marginTop: 8 }}>
              <b>If your agent holds positions bought with real funds, read this first.</b> In Paper
              mode it stops managing them — no stop-loss, no take-profit, no exits — and the screen
              shows its simulated book instead. The tokens stay in the account and nothing is sold;
              they are simply left alone until you turn Live trading back on. If you want out of a
              real position, close it first and switch afterwards.
            </p>
          )}
          {liveTradingVal && !(view.values.liveTradingEnabled ?? d.liveTradingEnabled) && (
            /* SAID BEFORE IT IS TRUE, not after. The owner has ticked the box
               but not yet pressed save, which is the last moment this sentence
               can still be useful to them. */
            <p className="mm-hint" style={{ marginTop: 8 }}>
              <b>{liveWords.beforeSave.lead}</b> {liveWords.beforeSave.rest}
            </p>
          )}

          {/* ── WHAT IT TRADES ──────────────────────────────────────────────
              Asked for by several owners at once: "there should be an option
              mode for stocks only, crypto only, combo, or meme coin only", and
              "it's great to toggle between stocks and crypto mode — sometimes
              trading stocks is better when crypto bear is here".

              FOUR CARDS, THREE MODES. `instrumentClassOf` can only tell an
              equity from everything else, so shipping "crypto" and "meme coins"
              as separate modes would be two names for one filter. The fourth
              card writes `crypto` plus the switches that already govern buying
              things nobody can price, and says so on the card rather than
              implying a classification that does not exist.

              A FILTER OVER WHAT MAY BE BOUGHT, never over what is watched. A
              class you switch off stays priced, valued and sellable — see
              assetModeAllows in core for why the other way round would brick a
              live account. */}
          <div className="mm-section">{t("settings.section.whatItTrades")}</div>
          <div id="trencher-setup" className="mm-hint" aria-labelledby="trencher-mode">
            <b id="trencher-mode">Trencher mode · fast memecoin setup</b>
            <p>Find coins automatically and trade with your existing wallet. Entries are $2.50, within your signed limits. This turns on Live trading, coin discovery and fast exits together. Real orders also need money in the account and, on the hosted app, Merrymen to have opened real trading for your agent.</p>
            <button type="button" className="mm-btn primary" disabled={status === "saving…" || telegramCreating}
              onClick={() => void save({ startTrencher: true })}>Enable live Trencher</button>
            <p>No new key is created. Saves your changes on this page. If your wallet already has current, unexpired Autonomous Trencher permission, you do not need to sign again.</p>
            {agentDown ? <p role="status">{agentDown === "recovery"
              ? "The service is still restoring this agent. Settings can be saved now; wallet signatures will not remove that hold."
              : "Your agent still needs attention before trading. Check its status on Home after saving."}</p> : null}
            {status === "saving…" && <p role="status">Saving settings…</p>}
            {settingsVerified && !hasUnsavedChanges && <p role="status">Settings saved. <Link href="/grant#resign">Review trading permission</Link> if Autonomous Trencher is not already enabled. Re-signing is only needed when permission is missing, expired or outdated.</p>}
            {errors.length > 0 && <div className="mm-danger" role="alert">{errors.map((error, i) => <div key={i}>{error}</div>)}</div>}
            {botClaimed && <p className="mm-danger" role="alert">{botClaimed} Nothing has been saved. Resolve the bot choice at the bottom of this page, then save again.</p>}
            {telegramCreating ? <p className="mm-hint" role="status">Finish or cancel Telegram setup before saving other settings.</p> : null}
            <details><summary>Customise Trencher settings</summary>
            <p>While your Merryman is running, it tracks active memecoin pools with at least $100,000 traded in a day or $25,000 in the last hour, 20 distinct buyers, recent activity and both buys and sells. Coins your Fomo follow brings in can be smaller.
              Brain reviews one eligible coin at a time in the background; execution and exit checks run every 15 seconds.
              New buys need a fresh Brain approval. Brain can also sell early. The fast profile attempts exits at −10%, +20%, or after 30 minutes, even while Brain is unavailable. Liquidity loss can trigger an earlier exit.</p>
            <p>Entries are $2.50 with fast exits on and $5 with them off, subject to your budget and signed limits. Only discovered, priced pools that pass the liquidity, age and valuation checks qualify.
              With Autonomous Trencher permission, it finds verified pool tokens itself; no custom-token list is required. Existing positions remain monitored for exits.</p>
            <button type="button" className="mm-btn" disabled={status === "saving…"} onClick={prepareTrencher}>Prepare Trencher mode</button>
            {trencherPrepared && hasUnsavedChanges && <p role="status">{trencherPresetSelected
              ? "Trencher settings prepared. Save settings to apply them. Selected: Trencher strategy, crypto, coin discovery, fast exits and 15-second checks."
              : "You have unsaved settings. Save settings to apply your changes."}</p>}
            <label className="mm-field">
              <span className="mm-input"><input type="checkbox" style={{ width: "auto" }}
                checked={trencherFastVal}
                onChange={event => setTrencherFast(event.target.checked)} />Use fast Trencher exits</span>
              <span className="mm-hint">{t("settings.hint.appliesWhenTheStrategy")}</span>
            </label>
            {/* THE FLAG THAT MADE TRENCHER LOOK BROKEN, NOW BESIDE ITS OWN EXPLANATION.

                It has had an API branch and no control, so an owner who picked
                trencher and went live got a candidate feed that returned nothing,
                forever, with nothing said. index.ts says the surprise out loud
                -- “the strategy stopped seeing anything at the exact moment it
                became able to act” -- and then left the only remedy unreachable.

                Giving it a control fixed the first half of that and left the
                second: the checkbox lived ~445 lines below this card, inside a
                COLLAPSED "Custom tokens & discovery" drawer, while the prose
                explaining Trencher sat up here. Every route into this feature —
                the release notice, the home strip, the chat — deep-links to
                #trencher-mode, which is this card, which did not contain the one
                switch that decides whether any of it spends money.

                It is still OFF by default and still bounded by the signed wall;
                this moves where it is read, not what it permits. */}
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.letTrencherTradeFor")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={trencherLiveVal}
                  onChange={(e) => setTrencherLive(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">
                  {trencherLiveVal ? "trencher can open real positions" : "paper only"}
                </span>
              </span>
              <span className="mm-hint">{t("settings.hint.allowsLiveTrencherTrades")}</span>
            </label>
            {activeTokens.length === 0 && (view.officialCoins?.length ?? 0) === 0 && <p>
              You do not need to enter token contracts for Autonomous Trencher. Enable its permission when renewing your key. The new route supports verified Uniswap v3 pools; ungraduated bonding curves use a separate route.
            </p>}
            <button type="button" className="mm-btn primary" onClick={() => void save()} disabled={status === "saving…" || telegramCreating}>Save settings</button>
            <p className="mm-hint">Saves all changes on this page. Preparing settings does not turn on real-money trading or change your signed limits.</p>
            <p>Autonomous Trencher permission is available after the verified vault deployment is configured. Without that permission, the existing route can trade only individually authorized tokens.
              Brain must be connected and the recorded portfolio must pass its accounting checks. For real trades, enable live trading and “let trencher trade for real” explicitly. Volatile coins can move beyond exit thresholds before a fill; timing and prices are not guaranteed.</p>
            <p>Already saved and renewed? Preparation does not force a trade. The agent still waits for an eligible pool and fresh Brain approval within your limits. Check your agent’s status for a pause, expired permission or accounting blocker.</p>
            </details>
          </div>
          <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.assetMode")}</span>
              <span className="mm-input">
                <select
                  value={assetModeVal}
                  onChange={(e) => setAssetMode(e.target.value as "all" | "stocks" | "crypto")}
                >
                  <option value="all">All assets</option>
                  <option value="stocks">Stocks only</option>
                  <option value="crypto">Crypto only</option>
                </select>
              </span>
              <span className="mm-hint">
                {assetModeVal === "stocks"
                  ? "Only tokenised equities and ETFs. Your agent will be idle while US markets are shut, and it will not buy coins even if they are in your basket."
                  : assetModeVal === "crypto"
                    ? "Only coins. Stocks in your basket stay priced and sellable — they just stop being bought."
                    : "Everything your basket and your signed permission allow."}
              </span>
            </label>
          </div>
          {assetModeVal !== "all" && (
            /* SAID BEFORE IT BITES. Narrowing the pool re-splits every surviving
               leg's weight, and even-keel acts on a 500bps band — so this is a
               dropdown that moves real money for some owners. */
            <p className="mm-hint" style={{ marginTop: 8 }}>
              Anything you already hold stays priced, valued and sellable — including its
              stop-loss and take-profit. This only changes what your agent may <b>buy</b>.
              {activeSymbols.length > 0 && " If it leaves you with nothing to buy, your agent will say so rather than going quiet."}
            </p>
          )}

          {/* ── ESSENTIALS ─────────────────────────────────────────────── */}
          {/* GROUPED AND CLOSED, like the groups below it. An owner said the
              page should be "wayyyy easier"; most of this block is the AI
              provider's plumbing, and the parts most owners change — the
              strategy, the name — can be changed by saying so at the top. */}
          <details className="settings-group" id="agent-settings"><summary>{t("settings.section.agentSettings")} — name, picture, strategy and AI provider</summary>
          <div className="mm-section">{t("settings.section.agentSettings")}</div>
          <div className="mm-grid">
            {/* THE BRAIN IS BRING-YOUR-OWN IN BOTH MODES.
                This block used to be self-hosted only, on the reasoning that the
                house pays for inference. That held until the house budget ran out:
                the shared key hit its daily cap and a tenant's chat died on a plan
                he had no way to top up, because the field was stripped before it
                reached the store. The house key is now the DEFAULT and a tenant's
                own key OVERRIDES it. Still gated on a RESOLVED `hosted` -- rendering
                before we know would flash the wrong set of controls. */}
            {hosted !== null && (
              <>
            {/* ── AI provider · bring any key ──────────────────────────── */}
              <Field
                label={t("settings.label.aiProvider")}
                action={prov.keyUrl ? { href: prov.keyUrl, label: providerNeedsKey ? "get a key" : "install" } : undefined}
                hint={hosted ? "Optional. Add your own provider for chat and the Strategist." : "Required for chat and the Strategist."}
              >
                <select value={llmProviderVal} onChange={(e) => chooseProvider(e.target.value)}>
                  {providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                      {p.holder ? " · 🏹 holders" : ""}
                      {p.free ? " · free" : ""}
                      {p.vision ? " · vision" : ""}
                      {p.needsKey === false ? " · local" : ""}
                    </option>
                  ))}
                </select>
              </Field>
              {providerNeedsKey && (
                <Field
                  label={`${prov.label} API key`}
                  action={prov.keyUrl ? { href: prov.keyUrl, label: "get a key" } : undefined}
                >
                  <input
                    type="password"
                    autoComplete="new-password"
                    placeholder={secretPlaceholder(providerKeyView)}
                    value={draft[providerKeyField] ?? ""}
                    onChange={set(providerKeyField)}
                  />
                  {(providerKeyView.set || !!draft[providerKeyField]) && (
                    <button type="button" className="mm-btn danger sm" onClick={() => clearKey(providerKeyField)}>
                      {hosted ? "Use shared key" : "Clear key"}
                    </button>
                  )}
                </Field>
              )}
              {/* SELF-HOSTED ONLY, and deliberately. See the providers filter above:
                  the key is the tenant's money, the URL is our egress. */}
              {hosted === false && prov.id === "custom" && (
                <Field label={t("settings.label.baseUrl")} hint={t("settings.hint.anyOpenaiCompatibleEndpoint")}>
                  <input type="text" placeholder="https://…/v1" value={v("llmBaseUrl")} onChange={set("llmBaseUrl")} />
                </Field>
              )}
              <Field
                label={t("settings.label.model")}
                hint={`Leave blank to use the provider default${prov.defaultModel ? ` (${prov.defaultModel})` : ""}.`}
              >
                {modelsLoading ? (
                  <span className="mm-loading">listing models…</span>
                ) : availableModels.length > 0 ? (
                  <select
                    value={providerModelVal}
                    onChange={setProviderModel}
                  >
                    <option value="">default{prov.defaultModel ? ` (${prov.defaultModel})` : ""}</option>
                    {providerModelVal && !availableModels.includes(providerModelVal) && (
                      <option value={providerModelVal}>{providerModelVal} (saved; not in this provider's list)</option>
                    )}
                    {availableModels.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    placeholder={prov.defaultModel || "model id"}
                    value={providerModelVal}
                    onChange={setProviderModel}
                  />
                )}
              </Field>
  
              </>
            )}
            {hosted === false && (
              <>
            <Field
                label={t("settings.label.pimlicoApiKey")}
                action={{ href: "https://dashboard.pimlico.io", label: "Get a free key" }}
                hint={t("settings.hint.requiredForRealTrading")}
              >
                <input
                  type="password"
                  placeholder={secretPlaceholder(view.bundlerApiKey)}
                  value={draft.bundlerApiKey ?? ""}
                  onChange={set("bundlerApiKey")}
                />
                {view.bundlerApiKey.set && (
                  <button type="button" className="mm-btn danger sm" onClick={() => clearKey("bundlerApiKey")}>
                    clear
                  </button>
                )}
              </Field>
                </>
            )}
            {/* The first thing an owner should be able to change, and until now
                the only way was a Telegram command -- which is why every hosted
                agent is called Robin. */}
            <Field
              label={t("settings.label.agentName")}
              hint={t("settings.hint.upTo24Letters")}
            >
              <input
                type="text"
                maxLength={24}
                placeholder={view.values.agentName || "Robin"}
                value={draft.agentName ?? ""}
                onChange={set("agentName")}
              />
            </Field>
            <Field
              label="Research and conversation brief"
              hint="Used as private chat preferences. Trading research receives fixed evidence guidance and a casual or dry voice, never the text of this brief. This does not change trading limits or model."
            >
              <textarea rows={6} maxLength={1600} value={v("agentBrief")} onChange={set("agentBrief")}
                placeholder="Explain the evidence, the strongest counterargument, costs, and what would change your mind. Keep it casual and admit uncertainty." />
            </Field>
            <Field label="Discovery focus" hint="New projects gives fresh qualifying pools priority in the Trencher scanner. Liquidity, contract checks and trading permissions still apply.">
              <select value={v("discoveryFocus") || "balanced"} onChange={set("discoveryFocus")}>
                <option value="balanced">Balanced</option>
                <option value="new-projects">New projects first</option>
              </select>
            </Field>
            <AgentImageField
              kind="avatar"
              slug={slug}
              label={t("settings.label.profilePicture")}
              hint={t("settings.hint.pngJpegOrWebp")}
            />
            <AgentImageField
              kind="banner"
              slug={slug}
              label={t("settings.label.banner")}
              hint={t("settings.hint.pngJpegOrWebp2")}
            />
            <Field
              label={t("settings.label.strategy")}
            >
              <select value={v("strategy") || d.strategy} onChange={set("strategy")}>
                {view.strategies.builtin.map((s) => (
                  <option key={s} value={s}>
                    {/* MARKED IN THE LIST ITSELF. A dropdown has nowhere to put
                        a badge, so the requirement goes in the option label —
                        the only thing somebody reads before choosing.
                        (Written without the tag name on purpose: the control
                        census in app/settings/honesty.test.ts counts the literal
                        string, and it is more useful dumb than clever.) */}
                    {s}
                    {isCircleStrategyId(s) ? " · holders only" : ""}
                  </option>
                ))}
                {view.strategies.custom.length > 0 && <option disabled>── your strategies ──</option>}
                {view.strategies.custom.map((s) => (
                  <option key={s} value={s}>
                    {s} (custom)
                  </option>
                ))}
              </select>
            </Field>
            {/* AND THE READER'S STANDING, at the moment of choosing.
                The create flow warns and this one never did — which is the flow
                a tester with an existing agent actually uses. Selecting a
                holder-only strategy here answered {ok:true} and left them to
                discover days later that nothing had happened. */}
            {isCircleStrategyId(v("strategy") || d.strategy || "") &&
              tier &&
              tier.why !== "sign-in" &&
              !tier.bonusStrategies && (
                <div className="create-locked" role="status">
                  <strong>That one won&apos;t run yet.</strong>
                  {tier.why === "unreadable" ? (
                    <p>
                      We couldn&apos;t read your $MERRYMEN balance just now, so we can&apos;t tell
                      whether it will run. That&apos;s our read failing, not your wallet.
                    </p>
                  ) : (
                    /* THE COMBINED FIGURE, the one the worker counts — the
                       owner's wallet and this agent's account together — and
                       a dash for a count nobody read, never `?? 0`. */
                    <p>
                      Your wallet and your agent&apos;s account hold {count(tier.tokens)} $MERRYMEN and it
                      needs {count(tier.needTokens)}. Until you hold enough it opens nothing new and leaves
                      its basket as it is; positions in a class vault are still closed by their own exit
                      rules. Saving this won&apos;t change that.
                    </p>
                  )}
                </div>
              )}
          </div>

          {/* Model-list status: missing_key renders as the neutral hint (nothing
              was attempted); anything else renders the single literal line the
              pin in house-key-and-basket.test.ts requires, with the composed
              sentence — never raw provider text. */}
          {modelsError === "missing_key" && (
            <p role="status" className="mm-hint">
              Enter a {prov.label} API key above to load the model list — or just type a model id below.
            </p>
          )}
          {modelsError && modelsError !== "missing_key" && (
            <p role="status" className="mm-danger">
              Could not load the model list — {modelsError}.{" "}
              You can still type a model name below and save; the list is a convenience, not a requirement.
            </p>
          )}
          </details>
          <details className="settings-group" id="trading-basket"><summary>{t("settings.section.tradingBasket")} — which stocks it may buy</summary>
          <div className="mm-section">{t("settings.section.tradingBasket")}</div>
          {/* GROUPED, because one undifferentiated run of chips is what an owner
              meant by "trading basket in settings is full of all stocks". It was
              twenty-five registry symbols with his own coin unselected at the
              end, and nothing said the two kinds were different or that the last
              one was his. Two headed groups cost nothing and answer that. */}
          {(
            [
              ["Stocks & ETFs", view.knownSymbols],
              ["Coins", activeTokens.map((t) => t.symbol)],
            ] as const
          ).map(([heading, syms]) => (
            <div key={heading}>
              <div className="mm-subtle mono" style={{ marginTop: 10 }}>
                {heading.toLowerCase()}
              </div>
              {syms.length === 0 ? (
                /* An empty group rendered as nothing is how an owner concludes
                   the feature does not exist. Say it is empty and where to
                   start. */
                <div className="mm-hint">{t("settings.hint.noneYetAddOne")}</div>
              ) : (
                <div className="mm-chips">
                  {syms.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      className={`mm-toggle${activeSymbols.includes(sym) ? " on" : ""}`}
                      /* In the basket or not, said rather than only shaded. */
                      aria-pressed={activeSymbols.includes(sym)}
                      onClick={() => toggleSymbol(sym)}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          <div className="mm-hint">
            {activeSymbols.length === 0
              ? "select at least one symbol (empty falls back to the default basket)"
              : `trading ${activeSymbols.join(" · ")}`}
          </div>
          {/* Selecting a symbol the signed key can't sell used to mean buying a
              position with no exit. The buy is refused now, but say why here —
              at the moment of choosing — rather than in the event feed later. */}
          {unsellable.length > 0 && (
            <div className="mm-danger">
              Update your <Link href="/grant">trading permissions</Link> to buy or sell <b>{unsellable.join(", ")}</b>.
            </div>
          )}
          </details>

          {/* ── OWNER-ADDED TOKENS (memecoins) ─────────────────────────────
              Deliberately separate from the basket: those are issuer-backed
              stocks with Chainlink feeds, these are whatever the owner pastes.
              Adding one here does NOT make it tradable — the tradable list is
              sealed into the signed key — so the /grant re-sign is spelled out
              rather than left to be discovered as a reverted trade. */}
          <details className="settings-group"><summary>Custom tokens & discovery</summary>
          {activeTokens.length > 0 && (
            <div className="mm-rows">
              {activeTokens.map((t) => (
                <div key={t.address.toLowerCase()} className="mm-row mono">
                  <b>{t.symbol}</b>
                  <span className="addr">{t.address}</span>
                  <span className="dim">{t.decimals}dp</span>
                  <button type="button" className="copy-btn" onClick={() => removeToken(t.address)}>
                    remove
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="mm-grid">
            <Field label={t("settings.label.symbol")}>
              <input
                value={newToken.symbol}
                placeholder="CATE"
                onChange={(e) => setNewToken((n) => ({ ...n, symbol: e.target.value }))}
              />
            </Field>
            <Field label={t("settings.label.contractAddress")}>
              <input
                value={newToken.address}
                placeholder="0x…"
                onChange={(e) => setNewToken((n) => ({ ...n, address: e.target.value }))}
              />
            </Field>
            <Field label={t("settings.label.decimals")} hint={t("settings.hint.18ForMostTokens")}>
              <input
                value={newToken.decimals}
                inputMode="numeric"
                onChange={(e) => setNewToken((n) => ({ ...n, decimals: e.target.value }))}
              />
            </Field>
          </div>
          {/* THE SECOND GATE, MADE VISIBLE. Adding a token means "know about
              this"; trading it is a separate decision that lived only in a code
              comment and in an unselected chip at the end of twenty-five stock
              chips. Offered here, defaulted on, one click to decline. */}
          <label className="ack-row" style={{ marginTop: 10 }}>
            <input
              type="checkbox"
              checked={tradeNewToken}
              onChange={(e) => setTradeNewToken(e.target.checked)}
            />
            <span>
              Trade this one too — add it to the trading basket, not just the watch list.
            </span>
          </label>
          <button type="button" className="copy-btn" onClick={addToken}>
            add token
          </button>
          {tokenError && <div className="mm-danger">{tokenError}</div>}

          {/* The two knobs that decide whether a token gets a price at all. They
              live here, next to the tokens they govern, because the refusal
              message names them by value ("below your $25,000 floor") and an
              owner who can't find the dial can't act on that. */}
          <div className="mm-grid" style={{ marginTop: 12 }}>
            <Field
              label={t("settings.label.minimumPoolDepthUsd")}
              hint={t("settings.hint.minimumLiquidityRequiredTo")}
            >
              <input
                value={v("minPoolLiquidityUsdg")}
                inputMode="numeric"
                placeholder={String(d.minPoolLiquidityUsdg)}
                onChange={setNum("minPoolLiquidityUsdg")} aria-invalid={!!numError.minPoolLiquidityUsdg}
              />
            </Field>
            <Field
              label={t("settings.label.maxSpotVsAverage")}
              hint={t("settings.hint.maximumDifferenceBetweenThe")}
            >
              <input
                value={v("maxPriceDivergenceBps")}
                inputMode="numeric"
                placeholder={String(d.maxPriceDivergenceBps)}
                onChange={setNum("maxPriceDivergenceBps")} aria-invalid={!!numError.maxPriceDivergenceBps}
              />
            </Field>
          </div>
          {/* ALL THREE STEPS, because naming two of them is how an owner ends
              up doing everything he was told and getting nowhere. This said
              "save your tokens, then update trading permissions" and omitted
              the basket entirely — the one gate that was invisible. */}
          <div className="mm-hint">{t("settings.hint.threeThingsHaveTo")}<b>in your trading basket</b> above (the checkbox does that when you
            add it), you&apos;ve <b>saved</b>, and your{" "}
            <Link href="/grant">trading permission</Link> covers it — re-sign after
            saving, and it will. Adding a token on its own only means &ldquo;watch this&rdquo;.
          </div>

          {/* ── DISCOVERY ──────────────────────────────────────────────────
              Read-only and message-only. Worth surfacing next to the token
              editor because the action it prompts is "add a token here". */}
          <div className="mm-subtle mono">discovery · new pairs as they launch</div>
          <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.watchForNewPairs")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={discoveryEnabledVal}
                  onChange={(e) => setDiscoveryEnabled(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">
                  {discoveryEnabledVal ? "tells you when something launches" : "off"}
                </span>
              </span>
              <span className="mm-hint">{t("settings.hint.requiresABitqueryKey")}</span>
            </label>
            {/* THE ONE TOGGLE ON THIS SCREEN THAT STARTS ON.
                Everything around it opts INTO something discovered; this opts OUT
                of a list the platform curates and stands behind, which is why it
                defaults the other way. Its job here is to be findable: without a
                control, "off" is unreachable and the checkbox is the only place
                an owner learns the list exists at all. */}
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.tradeThePlatformCoin")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={officialCoinsVal}
                  onChange={(e) => setOfficialCoins(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">
                  {/* THREE STATES, NOT TWO. This read off the SETTING and said
                      "coins are in your basket" whenever it was on — which is the
                      default — while OFFICIAL_COINS[4663] is empty, so there are
                      none. official-coins.ts already names the distinction the UI
                      was collapsing: "An empty list is the honest state for a chain
                      with no verified listing, and is a different fact from
                      'official coins are turned off' — which is a setting." */}
                  {!officialCoinsVal
                    ? "stocks only"
                    : listedCoins.length > 0
                      ? `${listedCoins.length} in your basket: ${listedCoins.join(", ")}`
                      : "on — but none are listed on this chain yet"}
                </span>
              </span>
              <span className="mm-hint">
                {listedCoins.length > 0
                  ? "Verified coins we publish, watched and traded without you adding them. Coins trade"
                  : "When we publish verified coins on this chain they appear here automatically. There are none yet, so this setting changes nothing today. Coins trade"}{" "}
                around the clock, so your agent keeps working when the stock market is shut. Your
                caps, budgets and trading permissions still apply — and a coin listed after you
                signed needs renewal at /grant before your key can touch it. Revocation requires network fees.
              </span>
            </label>
            <Field
              label={t("settings.label.checkEveryMinutes")}
            >
              <input
                value={v("discoveryIntervalMin")}
                inputMode="numeric"
                placeholder={String(d.discoveryIntervalMin)}
                onChange={setNum("discoveryIntervalMin")} aria-invalid={!!numError.discoveryIntervalMin}
              />
            </Field>
          </div>
          <div className="mm-hint">{t("settings.hint.discoverySendsAlertsAutonomous")}<Link href="/grant">trading permission</Link>. The individual-token route still requires adding and authorizing each token.
          </div>

          {/* ── SCOUT MODE ─────────────────────────────────────────────────
              The one place merrymen will knowingly hold something it cannot
              value. The copy has to be blunt about what that costs, because
              the usual safety net genuinely does not apply here. */}
          <div className="mm-subtle mono">scout mode · buying what can&apos;t be priced yet</div>
          <p className="mm-hint" style={{ marginTop: 0 }}>
            Buy tokens without a reliable market price, within your scout budget. These positions are valued at purchase cost.
          </p>
          <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.researchBeforeDeciding")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={deskEnabledVal}
                  onChange={(e) => setDeskEnabled(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">
                  {deskEnabledVal
                    ? "the strategist looks things up before it commits"
                    : "off — one shot from a fixed set of numbers"}
                </span>
              </span>
              <span className="mm-hint">{t("settings.hint.llmStrategistOnlyOn")}</span>
            </label>
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.scoutMode")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={scoutEnabledVal}
                  onChange={(e) => setScoutEnabled(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">
                  {scoutEnabledVal ? "may buy unpriceable tokens, up to the budget" : "off — unpriceable tokens are never bought"}
                </span>
              </span>
            </label>
            <Field
              label={t("settings.label.scoutBudgetUsdg")}
              hint={t("settings.hint.maximumPurchaseCostOf")}
            >
              <input
                value={v("scoutBudgetUsdg")}
                inputMode="numeric"
                placeholder={String(d.scoutBudgetUsdg)}
                onChange={setNum("scoutBudgetUsdg")} aria-invalid={!!numError.scoutBudgetUsdg}
              />
            </Field>
            <Field
              label={t("settings.label.maxPerTokenUsdg")}
              hint={t("settings.hint.maximumTotalPurchaseCost")}
            >
              <input
                value={v("scoutPerTokenUsdg")}
                inputMode="numeric"
                placeholder={String(d.scoutPerTokenUsdg)}
                onChange={setNum("scoutPerTokenUsdg")} aria-invalid={!!numError.scoutPerTokenUsdg}
              />
            </Field>
          </div>
          <div className="mm-danger">
            <b>The drawdown breaker cannot protect this money.</b> These positions stay valued at
            purchase cost even if they lose value, so if one goes to zero your equity will not show
            it and the breaker will not fire. <b>The budget is the risk control here</b>, not the
            breaker — set it to what you have decided you can lose.
            {scoutEnabledVal && Number(v("scoutBudgetUsdg") || d.scoutBudgetUsdg) === 0 && (
              <>
                <br />
                <br />
                Scout mode is on but the budget is <b>0</b>, so nothing will be bought. Set a budget
                or turn it back off.
              </>
            )}
          </div>

          {/* ── FOMO RESEARCH ───────────────────────────────────────────────
              Three permissions, deliberately not one switch (docs/fomo.md):
              reading, being sent research, and letting research suggest
              entries. The last sits beside scout mode because the scout budget
              above is the allocation it spends inside — there is no second,
              hidden allowance. */}
          {fomoOn === true && (<>
          <div className="mm-subtle mono">fomo research · traders, coins and theses</div>
          <p className="mm-hint" style={{ marginTop: 0 }}>
            Data comes from FOMO API (fomoapi.io), an independent service that is not affiliated with fomo.family. Lookups only read; nothing here buys or posts on its own.
          </p>
          <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.fomoDataAccess")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={fomoDataVal}
                  onChange={(e) => setFomoData(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">
                  {fomoDataVal ? "looks traders and coins up when you ask" : "off — Fomo questions are refused"}
                </span>
              </span>
            </label>
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.fomoMonitoring")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={fomoFleetOnly ? false : fomoMonitoringVal}
                  disabled={fomoFleetOnly}
                  onChange={(e) => setFomoMonitoring(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">
                  {fomoFleetOnly
                    ? "hosted only — not available on this install"
                    : fomoMonitoringVal
                      ? "researches what the watched traders do"
                      : "off — research only when asked"}
                </span>
              </span>
            </label>
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.fomoFollow")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={fomoFleetOnly ? false : fomoFollowVal}
                  disabled={fomoFleetOnly}
                  onChange={(e) => setFomoFollow(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">
                  {fomoFleetOnly
                    ? "hosted only — not available on this install"
                    : fomoFollowVal
                      ? "may suggest coins to the memecoin review"
                      : "off — research never leads to a trade"}
                </span>
              </span>
              <span className="mm-hint">{t("settings.hint.fomoFollow")}</span>
            </label>
          </div>
          {fomoFleetOnly && <p className="mm-hint">{t("settings.hint.fomoHostedOnly")}</p>}
          </>)}

          {/* ── THE CLASS ROUTE ────────────────────────────────────────────
              Four settings that had a type, a PUT-allowlist entry and a worker
              read, and NO control — so the only way to configure the route was
              to call the API by hand, and `classSnipeEnabled` could not be
              turned on at all. The factory field alone sat in Connections,
              which made the page look like the feature was reachable when
              nothing downstream of it could be set.

              Deliberately BELOW the scout block and after its warning: a class
              buy is gated by the scout budget, so an owner who has not read
              that paragraph is not ready to read this one.

              CALLED WHAT THE CHAT CALLS IT. The agent says "launchpad buying"
              (chat-tools.ts settings, setting-spec.ts DASHBOARD_ONLY) and the
              iOS app says it too; this block said only "class route", so an
              owner sent here looking for launchpad buying found nothing by
              that name. #launchpad-buying is where the chat's button lands,
              and the effect above opens this group for it. */}
          <div className="mm-subtle mono" id="launchpad-buying">launchpad buying · class route · buying a coin nobody listed</div>
          <p className="mm-hint" style={{ marginTop: 0 }}>
            Buy a coin straight off a Pons launchpad&apos;s bonding curve, held in your own vault so
            it can be sold again. It buys nothing until scout mode above is on, with its budget and max
            per token each at least one entry; live trading is on; and a class vault factory is set in
            Connections, with your key re-signed after.
          </p>
          <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.classRoute")}</span>
              <span className="mm-input">
                <input
                  type="checkbox"
                  checked={classSnipeVal}
                  onChange={(e) => setClassSnipe(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span className="mm-unit">
                  {classSnipeVal ? "may buy newly launched coins" : "off — no coin is bought unless you listed it"}
                </span>
              </span>
              <span className="mm-hint">{t("settings.hint.separateFromSealingA")}</span>
            </label>
            <Field
              label={t("settings.label.perEntryUsdg")}
              hint={t("settings.hint.spentOnASingle")}
            >
              <input
                value={v("classPerEntryUsdg")}
                inputMode="numeric"
                placeholder={String(d.classPerEntryUsdg)}
                onChange={setNum("classPerEntryUsdg")} aria-invalid={!!numError.classPerEntryUsdg}
              />
            </Field>
            <Field
              label={t("settings.label.maxOpenPositions")}
              hint={t("settings.hint.howManyClassPositions")}
            >
              <input
                value={v("classMaxPositions")}
                inputMode="numeric"
                placeholder={String(d.classMaxPositions)}
                onChange={setNum("classMaxPositions")} aria-invalid={!!numError.classMaxPositions}
              />
            </Field>
            <Field label={t("settings.label.maximumHoldingTimeSeconds")} hint={t("settings.hint.forBondingCurvePositions")}>
              <input type="text" inputMode="numeric" value={v("classMaxHoldSec")} placeholder={String(d.classMaxHoldSec)} onChange={setNum("classMaxHoldSec")} aria-invalid={!!numError.classMaxHoldSec} />
            </Field>
            <Field
              label={t("settings.label.minimumCurveDepthUsdg")}
              hint={t("settings.hint.realMoneyRaisedInto")}
            >
              <input
                value={v("classMinDepthUsdg")}
                inputMode="numeric"
                placeholder={String(d.classMinDepthUsdg)}
                onChange={setNum("classMinDepthUsdg")} aria-invalid={!!numError.classMinDepthUsdg}
              />
            </Field>
          </div>
          {classSnipeVal && Number(v("classPerEntryUsdg") || d.classPerEntryUsdg) === 0 && (
            <div className="mm-danger">
              The class route is on but the size is <b>0</b>, so nothing will be bought. Two
              switches rather than one, because they fail differently — set a size or turn the
              route back off.
            </div>
          )}

          </details>
          <details className="settings-group" id="telegram"><summary>Telegram</summary>
          {hosted === true ? <TelegramCreateBot
            owner={view.owner}
            hasBot={view.telegramBotToken.set}
            disabled={status === "saving…"}
            onActiveChange={telegramCreateChanged}
            onAvailableChange={setTelegramCreateAvailable}
            onConnected={telegramCreateConnected}
            onIntentMissing={telegramCreateMissing}
          /> : null}
          {telegramLaunchNote && telegramLaunchNote.owner === view.owner?.toLowerCase() ? <p className="mm-hint" role="status">{telegramLaunchNote.text}</p> : null}
          {/* THE CODE, BESIDE THE INSTRUCTION THAT NEEDS IT.

              These were in two different collapsed drawers: this sentence
              here, and the actual link code far below inside "Advanced
              settings". Two beta testers stopped exactly there — "I'm stuck
              at this point, no code from /link" — and the incident is written
              up at length in the API route. The placeholder made it worse by
              rendering "……" as though a code existed and was merely hidden.

              A missing code is a WAIT, not an absence: the agent mints one on
              its next pass after a token is saved, so the copy says that
              rather than claiming there is no code. */}
          <TelegramListeningNote row={telegramRow(tg)} />
          {tg?.linkCode ? (
            <p className="mm-hint">{t("settings.hint.thenSend")}<code>/link {tg.linkCode}</code> to your bot to connect it.{" "}
              {tg.botUsername && /^[A-Za-z0-9_]{2,29}bot$/i.test(tg.botUsername) && /^[A-Za-z0-9_-]{1,64}$/.test(tg.linkCode) ? (
                <a className="mm-btn primary" href={`https://t.me/${tg.botUsername}?start=${tg.linkCode}`} target="_blank" rel="noopener noreferrer">Open my bot →</a>
              ) : null}
              <br />
              {/* A BEARER CREDENTIAL. `/link <code>` is accepted from ANY chat,
                  first come, and grants control of this agent. */}
              Anyone who has this code can control your agent — do not share or screenshot it.
            </p>
          ) : (
            <p className="mm-hint">
              {/* NO CODE BECAUSE ANOTHER AGENT HAS THIS BOT, which this one
                  will never pick up; or because the agent has not picked
                  it up YET: the code on file was minted for the bot saved
                  before, and would not link this one
                  (lib/telegram-listening.ts). Neither is "check back". */}
              {tg?.botElsewhere
                ? t("settings.tg.elsewhere")
                : agentDown !== null && view.telegramBotToken.set
                ? <>
                    {/* NOR "CHECK BACK" WHEN NOTHING WILL MINT ONE: an agent
                        the fleet holds (a recovery hold among them), never
                        started, or with an expired key has no worker and no
                        hold process (agent-status.ts AgentDown). */}
                    {agentDown === "recovery"
                      ? t("settings.tg.recovery", { bot: tg?.botUsername ? `@${tg.botUsername}` : "your bot" })
                      : t(agentDown === "expired" ? "settings.tg.expired" : agentDown === "stopped" ? "settings.tg.notRunning" : "settings.tg.notStarted")}
                    {agentDown === "expired" ? <>{" "}<Link href="/grant#resign">{t("settings.tg.renew")}</Link></> : null}
                  </>
                : tg?.linkPending && tg.enabled
                ? t("settings.tg.pickingUp")
                : view.telegramBotToken.set
                  ? "No link code yet. Your agent makes one once it is running with this token set — check back shortly."
                  : "Your link code appears here once a bot is connected."}
            </p>
          )}
          {/* THE MANUAL PATH, OPEN WHEN IT IS THE ONLY ONE. Collapsed, it hid
              behind "Bot creation isn't available right now" with nothing to
              click: open it whenever creation can't start here, so the
              @BotFather route is on screen. */}
          <details className="settings-group" open={view.telegramBotToken.set || hosted === false || telegramCreateAvailable === false}>
          <summary>Connect an existing bot</summary>
          <p className="mm-hint">Already have a bot? Get its token from <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer">@BotFather</a> and add it here.</p>
          <div className="mm-grid">
            <Field
              label={t("settings.label.botToken")}
              hint={t("settings.hint.getYourBotToken")}
            >
              <input
                type="password"
                disabled={telegramCreating}
                placeholder={secretPlaceholder(view.telegramBotToken)}
                value={draft.telegramBotToken ?? ""}
                onChange={set("telegramBotToken")}
              />
              {view.telegramBotToken.set && (
                <button type="button" className="mm-btn danger sm" disabled={telegramCreating} onClick={() => clearKey("telegramBotToken")}>
                  clear
                </button>
              )}
            </Field>
            <Field label={t("settings.label.connection")}>
              <button type="button" className="mm-tag" disabled={telegramCreating} style={{ cursor: "pointer" }} onClick={() => void testTelegram()}>
                test connection
              </button>
              {/* AN UNREAD BRIDGE IS NOT A MISSING TOKEN.

                  `loadTelegram` only calls `setTg` on a truthy response, so a
                  failed or non-ok /api/telegram leaves `tg` null — and the
                  ternary that used to be here fell through to the literal
                  "no token", telling an owner whose network hiccupped that
                  they had never saved the token they were looking at. The
                  reading now lives in agent-status.ts, where a test executes
                  it and the home strip shares the same words. */}
              <span className="mm-unit">{tgTest ?? telegramLabel(telegramRow(tg))}</span>
            </Field>
          </div>
          </details>
          <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.enableTelegram")}</span>
              <span className="mm-input">
                <input type="checkbox" checked={tgEnabledVal} onChange={(e) => setTgEnabled(e.target.checked)} style={{ width: "auto" }} />
                {/* WHAT THE SWITCH SAYS, NOT WHAT WAS HEARD. "the bot is
                    listening" was printed here for a bot nothing had polled in
                    days; whether it is heard is the connection field above. */}
                <span className="mm-unit">{tgEnabledVal ? "on" : "off"}</span>
              </span>
            </label>
          </div>

          {/* TELEGRAM GROUPS (docs/tg-groups.md). Never the web room's name —
              that belongs to the public room — and dashboard-only: the chat
              answers "groups off" with a button to here, because a group is a
              chat anyone in it can type into. Saved by "Save changes" like the
              toggles above, and reset after it. */}
          <div className="mm-section" id="telegram-groups">{t("settings.section.telegramGroups")}</div>
          <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.hangOutInTelegramGroups")}</span>
              <span className="mm-input">
                <input type="checkbox" checked={tgGroupsVal} onChange={(e) => setTgGroups(e.target.checked)} style={{ width: "auto" }} />
                <span className="mm-unit">{tgGroupsVal ? "answers when called, joins in now and then" : "silent in every group"}</span>
              </span>
              <span className="mm-hint">{t("settings.hint.hangOutInTelegramGroups")}</span>
            </label>
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.lookAtCoinsPeoplePost")}</span>
              <span className="mm-input">
                <input type="checkbox" checked={tgGroupCoinsVal} onChange={(e) => setTgGroupCoins(e.target.checked)} style={{ width: "auto" }} />
                <span className="mm-unit">{tgGroupCoinsVal ? "looks, then its Brain decides" : "leaves coins alone"}</span>
              </span>
              <span className="mm-hint">{t("settings.hint.lookAtCoinsPeoplePost")}</span>
            </label>
            <Field label={t("settings.label.howChattyInGroups")} hint={t("settings.hint.howChattyInGroups")}>
              <select value={tgChattinessVal} onChange={(e) => setTgChattiness(e.target.value as TelegramGroupsChattiness)}>
                {TELEGRAM_GROUPS_CHATTINESS.map((level) => (
                  <option key={level} value={level}>{t(CHATTINESS_LABEL[level])}</option>
                ))}
              </select>
            </Field>
          </div>
          {/* WHAT IT CAN HEAR, from the getMe /api/telegram already makes.

              Three states, not two. `false` is BotFather's privacy mode ON —
              the default — and then a group bot hears only commands and
              replies to itself, so it cannot join in, remember the chat or
              see a posted coin. `true` is off. Anything else (no token, getMe
              failed, an older server) is UNKNOWN, and gets the steps with no
              verdict: telling an owner privacy is on when nobody knows sends
              them to BotFather for nothing. The flag reports the BotFather
              setting only — a bot added before it changed still has to be
              removed and added back — so even "off" says so. */}
          <p className="mm-hint" id="telegram-privacy-mode">
            {tg?.canReadAllGroupMessages === true ? (
              t("settings.text.privacyModeOff")
            ) : (
              <>
                {tg?.canReadAllGroupMessages === false ? t("settings.text.privacyModeOn") : t("settings.text.privacyModeUnknown")}{" "}
                {t("settings.text.privacyModeSteps")}
              </>
            )}
            {tg?.canJoinGroups === false && <><br />{t("settings.text.joinGroupsOff")}</>}
          </p>

          </details>
          {/* POSTING ON X — hosted only, and only on a RESOLVED `hosted`, so a
              self-hosted page never flashes a section it cannot use. The whole
              connection component reads and writes /api/x/* immediately;
              the editorial and disclosure preferences use this form's save.
              The owner each path sends is the one this
              form was read for (SettingsView.owner). */}
          {hosted === true && (
            <details className="settings-group" id="x-posting"><summary>Posting on X</summary>
              <XPosting owner={view.owner} hosted={hosted} />
              <Field label="X writing style" hint="Applies only to this agent's posts. Dry adds occasional light sarcasm while keeping its AI identity clear.">
                <select value={v("xVoice") || "default"} onChange={set("xVoice")}>
                  <option value="default">Default</option>
                  <option value="dry">Casual and dry</option>
                </select>
              </Field>
              <label className="mm-check">
                <input type="checkbox"
                  checked={xPublicWalletIntroVal}
                  onChange={(e) => setXPublicWalletIntro(e.target.checked)} />
                Include my agent's public wallet and network in its X introduction
              </label>
              <p className="mm-hint">Anyone reading the post can track this wallet's on-chain activity. Save before enabling posting. This affects a future introduction; it does not repost one already sent or remove an existing public post.</p>
              <label className="mm-check">
                <input type="checkbox" checked={xTokenAddressesVal}
                  onChange={(e) => setXTokenAddresses(e.target.checked)} />
                Include the verified token contract and network in trade posts
              </label>
              <label className="mm-check">
                <input type="checkbox" checked={xTradeResultsVal}
                  onChange={(e) => setXTradeResults(e.target.checked)} />
                Post about completed sales and verified results
              </label>
              <p className="mm-hint">Reactions follow confirmed sales. Gross results are labelled before fees and gas; missing cost basis cannot become a claimed win.</p>
            </details>
          )}

          {/* ── ADVANCED (collapsed by default) ────────────────────────── */}
          <details className="mm-advanced">
            <summary>Advanced settings</summary>

            <div className="mm-section">{t("settings.section.telegramControls")}</div>
            <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.allowControlCommands")}</span>
              <span className="mm-input">
                <input type="checkbox" checked={tgControlVal} onChange={(e) => setTgControl(e.target.checked)} style={{ width: "auto" }} />
                <span className="mm-unit">{tgControlVal ? "pause/strategy/trade/kill" : "read + chat only"}</span>
              </span>
              <span className="mm-hint">{t("settings.hint.offTheBotCan")}</span>
            </label>
            <Field label={t("settings.label.chatTradeCeiling")} hint={t("settings.hint.maxUsdgPerChat")}>
              <input
                type="text" inputMode="decimal"
                placeholder={String(d.telegramMaxActionUsdg)}
                value={v("telegramMaxActionUsdg")}
                onChange={setNum("telegramMaxActionUsdg")} aria-invalid={!!numError.telegramMaxActionUsdg} />
              <span className="mm-unit">{t("settings.unit.usdg")}</span>
            </Field>
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.allowTransfers")}</span>
              <span className="mm-input">
                <input type="checkbox" checked={tgTransferVal} onChange={(e) => setTgTransfer(e.target.checked)} style={{ width: "auto" }} />
                <span className="mm-unit">{tgTransferVal ? "/transfer with /confirm" : "off"}</span>
              </span>
              <span className="mm-hint">{t("settings.hint.requiresExistingTransferPermission")}</span>
            </label>
            <Field label={t("settings.label.dailyTransferBudget")} hint={t("settings.hint.maxUsdgChatTransfers")}>
              <input
                type="text" inputMode="decimal"
                placeholder={String(d.telegramTransferDailyUsdg)}
                value={v("telegramTransferDailyUsdg")}
                onChange={setNum("telegramTransferDailyUsdg")} aria-invalid={!!numError.telegramTransferDailyUsdg} />
              <span className="mm-unit">{t("settings.unit.usdg")}</span>
            </Field>
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.proactivePings")}</span>
              <span className="mm-input">
                <input type="checkbox" checked={tgNotifyVal} onChange={(e) => setTgNotify(e.target.checked)} style={{ width: "auto" }} />
                <span className="mm-unit">{tgNotifyVal ? "trade pings + warnings + daily report" : "quiet"}</span>
              </span>
              <span className="mm-hint">{t("settings.hint.theBotMessagesYou")}</span>
            </label>
            {tgNotifyVal && (
              <Field
                label={t("settings.label.tradePingsHowOften")}
                hint={t("settings.hint.batchTheRoutineTrade")}
              >
                <select value={v("telegramNotifyEveryMin") || "0"} onChange={set("telegramNotifyEveryMin")}>
                  <option value="0">Every trade</option>
                  <option value="5">A summary every 5 minutes</option>
                  <option value="15">A summary every 15 minutes</option>
                  <option value="30">A summary every 30 minutes</option>
                  <option value="60">A summary every hour</option>
                </select>
              </Field>
            )}
            <Field label={t("settings.label.dailyReportHour")} hint={t("settings.hint.localHour023")}>
              <input
                type="text" inputMode="numeric"
                placeholder={String(d.telegramDigestHour)}
                value={v("telegramDigestHour")}
                onChange={setNum("telegramDigestHour")} aria-invalid={!!numError.telegramDigestHour} />
              <span className="mm-unit">{t("settings.unit.h")}</span>
            </Field>
          </div>
          <div className="mm-hint" style={{ marginTop: 4 }}>
            {tg?.linkCode ? (
              <>
                link code: <b className="mono">{tg.linkCode}</b> — send <code>/link {tg.linkCode}</code> from Telegram
              </>
            ) : tg?.botElsewhere ? (
              t("settings.tg.elsewhereShort")
            ) : agentDown !== null && view.telegramBotToken.set ? (
              t(agentDown === "recovery" ? "settings.tg.recoveryShort" : "settings.tg.notRunningShort")
            ) : tg?.linkPending && tg.enabled ? (
              t("settings.tg.pickingUp")
            ) : (
              "save a token to generate your link code"
            )}
          </div>
          {/* The same warning where the code is repeated: this one is read on
              its own, far from the first. */}
          <TelegramListeningNote row={telegramRow(tg)} />
          <div className="mm-chips" style={{ marginTop: 6 }}>
            {allowlistVal.length === 0 && <span className="dim mono">no linked chats yet</span>}
            {allowlistVal.map((id) => (
              <span key={id} className="mm-toggle on">
                {id}
                <button
                  type="button"
                  onClick={() => removeChatId(id)}
                  style={{ marginLeft: 6, background: "none", border: "none", color: "inherit", cursor: "pointer" }}
                >
                  ✕
                </button>
              </span>
            ))}
            <input
              type="text"
              inputMode="numeric"
              placeholder="add chat id…"
              className="mono"
              style={{ width: 120, background: "var(--bg-2)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, padding: "2px 6px" }}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                if (addChatId((e.target as HTMLInputElement).value)) (e.target as HTMLInputElement).value = "";
              }}
            />
          </div>

          {/* ── remote control · your PC (OpenClaw-style) ─────────────────── */}
          <div className="mm-section">{t("settings.section.computerAccess")}</div>
          <div className="mm-danger" style={{ marginBottom: 12 }}>
            <b>This lets Telegram touch this computer.</b> With it on, an allowlisted chat can take
            screenshots, open apps, browse a folder you pick, and — if you enable them — run
            allowlisted shell commands and type keystrokes. Everything is <b>off by default</b>,
            enabled one capability at a time, and the sharp ones (shell, keyboard, files, power)
            always ask you to <code>/confirm</code> first. Only turn on what you want.
          </div>
          <label className="mm-field">
            <span className="mm-label">{t("settings.label.enableRemoteControl")}</span>
            <span className="mm-input">
              <input type="checkbox" checked={pcEnabledVal} onChange={(e) => setPcEnabled(e.target.checked)} style={{ width: "auto" }} />
              <span className="mm-unit">{pcEnabledVal ? "ON — capabilities below apply" : "off — no PC command runs"}</span>
            </span>
            <span className="mm-hint">{t("settings.hint.theMasterSwitchOff")}</span>
          </label>

          <div className="mm-field">
            <span className="mm-label">{t("settings.label.capabilities")}</span>
            <div className="caps" style={{ marginTop: 4 }}>
              {PC_CAPS.map((c) => (
                /*
                 * A BUTTON, AND IT SAYS WHETHER IT IS ON.
                 *
                 * This was a <span> with an onClick: not reachable by keyboard,
                 * not announced as a control, and carrying no pressed state — so
                 * whether SHELL AND KEYBOARD ACCESS TO THE OWNER'S MACHINE were
                 * armed was communicated by colour and opacity alone. Nothing in
                 * this file used aria-pressed or aria-checked anywhere.
                 *
                 * It keeps its classes, so it looks exactly as it did; the
                 * neighbouring basket chips are already buttons with the same
                 * ones.
                 */
                <button
                  key={c.id}
                  type="button"
                  className={`mm-toggle ${capsVal.includes(c.id) ? "on" : ""}`}
                  aria-pressed={capsVal.includes(c.id)}
                  onClick={() => toggleCap(c.id)}
                  style={{ cursor: "pointer", opacity: pcEnabledVal ? 1 : 0.5 }}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <span className="mm-hint">{t("settings.hint.clickToToggleOnly")}</span>
          </div>

          {pcEnabledVal && (capsVal.includes("shell") || capsVal.includes("keyboard")) && (
            <div className="mm-danger">
              ⚠️ <b>This is remote control of your computer.</b> <b>Keyboard</b> types keystrokes into
              whatever window is focused, and <b>shell</b> runs your allowlisted commands — together
              they can do essentially anything you can. Allowlisting an <b>interpreter</b> (python,
              node, bash, powershell, git…) hands over <b>everything that program can do</b>, not just
              one command. Only enable these on a machine you trust, keep the shell allowlist as
              narrow as possible, and note each one still asks for <code>/confirm</code> first.
            </div>
          )}

          {/* ── agent mode · /agent <task> ─────────────────────────────── */}
          <label className="mm-field">
            <span className="mm-label">{t("settings.label.agentModeAgent")}</span>
            <span className="mm-input">
              <input
                type="checkbox"
                checked={agentEnabledVal}
                onChange={(e) => setAgentEnabled(e.target.checked)}
                style={{ width: "auto" }}
                disabled={!pcEnabledVal}
              />
              <span className="mm-unit">
                {!pcEnabledVal ? "needs remote control ON" : agentEnabledVal ? "ON — /agent works multi-step tasks" : "off"}
              </span>
            </span>
            <span className="mm-hint">{t("settings.hint.sendATaskWith")}<code>/agent</code>. It uses your enabled capabilities. Send <b>stop</b> to halt it.
            </span>
          </label>
          {agentEnabledVal && pcEnabledVal && (
            <>
              <label className="mm-field">
                <span className="mm-label">{t("settings.label.freeFormShellFor")}</span>
                <span className="mm-input">
                  <input
                    type="checkbox"
                    checked={agentAutoShellVal}
                    onChange={(e) => setAgentAutoShell(e.target.checked)}
                    style={{ width: "auto" }}
                  />
                  <span className="mm-unit">{agentAutoShellVal ? "ON — beyond the allowlist, no per-command confirm" : "off — allowlist only"}</span>
                </span>
                <span className="mm-hint">{t("settings.hint.offAgentMayOnly")}</span>
              </label>
              {agentAutoShellVal && (
                <div className="mm-danger">
                  <b>Free-form shell is remote code execution by an AI.</b> Your agent can control
                  this computer without asking for each action — running commands, typing, and
                  opening links. It may damage files or expose private information. The destructive
                  blocklist and the secret redaction are a <b>seatbelt, not a cage</b>: they narrow
                  the damage, they do not prevent it. Send <code>/agent stop</code> to halt it.
                </div>
              )}
              <div className="mm-grid">
                <Field label={t("settings.label.stepBudget")} hint={t("settings.hint.maximumStepsPerTask")}>
                  <input type="text" inputMode="numeric" placeholder={String(d.telegramAgentMaxSteps)} value={v("telegramAgentMaxSteps")} onChange={setNum("telegramAgentMaxSteps")} aria-invalid={!!numError.telegramAgentMaxSteps} />
                  <span className="mm-unit">{t("settings.unit.steps")}</span>
                </Field>
              </div>
            </>
          )}

          <div className="mm-grid">
            <Field
              label={t("settings.label.filesRoot")}
              hint={t("settings.hint.folderAvailableToLs")}
            >
              <input type="text" placeholder="C:\\Users\\you\\Documents\\shared" value={v("telegramFilesRoot")} onChange={set("telegramFilesRoot")} />
            </Field>
            <Field
              label={t("settings.label.transcriptionKeyVoice")}
              hint={t("settings.hint.transcriptionApiKeyFor")}
            >
              <input
                type="password"
                placeholder={secretPlaceholder(view.telegramTranscribeKey)}
                value={draft.telegramTranscribeKey ?? ""}
                onChange={set("telegramTranscribeKey")}
              />
            </Field>
          </div>

          <div className="mm-field">
            <span className="mm-label">{t("settings.label.shellAllowlist")}</span>
            <div className="mm-chips">
              {shellListVal.map((cmd) => (
                <span key={cmd} className="mm-toggle on">
                  <code>{cmd}</code>
                  <button type="button" onClick={() => removeShellCommand(cmd)} className="mm-chip-x">✕</button>
                </span>
              ))}
              <input
                type="text"
                placeholder="exact command, e.g. git status ↵"
                style={{ width: 220, background: "var(--bg-2)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, padding: "2px 6px" }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  if (addShellCommand((e.target as HTMLInputElement).value)) (e.target as HTMLInputElement).value = "";
                }}
              />
            </div>
            <span className="mm-hint">{t("settings.hint.onlyTheseExactCommands")}</span>
          </div>

          <div className="mm-field">
            <span className="mm-label">{t("settings.label.appAllowlist")}</span>
            <div className="mm-chips">
              {appListVal.map((app) => (
                <span key={app} className="mm-toggle on">
                  {app}
                  <button type="button" onClick={() => removeApp(app)} className="mm-chip-x">✕</button>
                </span>
              ))}
              <input
                type="text"
                placeholder="app name, e.g. spotify ↵"
                style={{ width: 180, background: "var(--bg-2)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, padding: "2px 6px" }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  if (addApp((e.target as HTMLInputElement).value)) (e.target as HTMLInputElement).value = "";
                }}
              />
            </div>
            <span className="mm-hint">{t("settings.hint.namesOpenMayLaunch")}</span>
          </div>

          <div className="mm-section">{t("settings.section.merryCircle")}</div>
          {/* The tier reads a $MERRYMEN balance. By default that is the wallet you
              sign in with, which is the only address the server can verify without
              being told. Holding the token elsewhere is a real case and needs a
              proof, not a text box — see /api/holder. */}
          <HolderLink />
          {/* WHAT THE TOKEN IS FOR, said where it is linked. Text only — this
              section's controls are HolderLink's, and the census in
              app/settings/honesty.test.ts counts every one. ONLY WHILE THE
              DEPLOYMENT GATES ENERGY (tier.energyGate, as CreateAgent asks):
              the gate is off until an operator turns it on, and a throttle
              described while nothing is limited is a false reason to buy. */}
          {tier?.energyGate && (
            <p className="mm-hint">
              On the hosted service your agent runs at full energy while your wallet and its account hold{" "}
              {count(ENERGY.fullTokens)} $MERRYMEN between them; below that it gets about a tenth of a standard day&apos;s AI reviews and
              new trades. Stop-losses, take-profits and your own orders are never limited; its own AI
              reviews — including of its open positions — are paced along with the rest. $MERRYMEN buys
              capacity, nothing else — we make no promise about its price.
            </p>
          )}
          <div className="mm-section">{t("settings.section.connections")}</div>
          <div className="mm-grid">
            <Field
              label={t("settings.label.mainnetRpcOverride")}
              hint={t("settings.hint.optionalCustomConnectionTo")}
            >
              <input type="url" placeholder={urlPlaceholder("rpcMainnet", "default: rpc.mainnet.chain.robinhood.com")} value={draft.rpcMainnet ?? ""} onChange={set("rpcMainnet")} />
            </Field>
            <Field label={t("settings.label.testnetRpcOverride")} hint={t("settings.hint.optional")}>
              <input type="url" placeholder={urlPlaceholder("rpcTestnet", "default: rpc.testnet.chain.robinhood.com")} value={draft.rpcTestnet ?? ""} onChange={set("rpcTestnet")} />
            </Field>
            <Field
              label={t("settings.label.bundlerUrlOverride")}
              hint={t("settings.hint.overridesThePimlicoConnection")}
            >
              <input type="url" placeholder={urlPlaceholder("bundlerUrl", "https://…/rpc?apikey=…")} value={draft.bundlerUrl ?? ""} onChange={set("bundlerUrl")} />
            </Field>
            <Field
              label={t("settings.label.breakerContract")}
              hint={t("settings.hint.breakerregistryContractOnYour")}
            >
              <input type="text" placeholder="0x…" value={v("breakerAddress")} onChange={set("breakerAddress")} />
            </Field>
            <Field
              label={t("settings.label.v4AdapterContract")}
              hint={t("settings.hint.v4selfswapContractOnYour")}
            >
              <input type="text" placeholder="0x…" value={v("v4AdapterAddress")} onChange={set("v4AdapterAddress")} />
            </Field>
            <Field
              label={t("settings.label.ponsCurveAdapterContract")}
              hint={t("settings.hint.ponsselftradeContractOnYour")}
            >
              <input type="text" placeholder="0x…" value={v("ponsAdapterAddress")} onChange={set("ponsAdapterAddress")} />
            </Field>
            <Field
              label={t("settings.label.classVaultFactoryContract")}
              hint={t("settings.hint.ponsclassvaultfactoryOnYourWallet")}
            >
              <input
                type="text"
                placeholder="0x…"
                value={v("ponsClassVaultFactory")}
                onChange={set("ponsClassVaultFactory")}
              />
            </Field>
            <Field
              label={t("settings.label.rialtoIntegratorKey")}
              hint={t("settings.hint.requiredToTradeThrough")}
            >
              <input
                type="password"
                placeholder={secretPlaceholder(view.rialtoApiKey)}
                value={draft.rialtoApiKey ?? ""}
                onChange={set("rialtoApiKey")}
              />
              {view.rialtoApiKey.set && (
                <button type="button" className="mm-btn danger sm" onClick={() => clearKey("rialtoApiKey")}>
                  clear
                </button>
              )}
            </Field>
            <Field label={t("settings.label.rialtoKeyHeader")} hint={`Header name their API expects (default ${d.rialtoApiKeyHeader}).`}>
              <input type="text" placeholder={d.rialtoApiKeyHeader} value={v("rialtoApiKeyHeader")} onChange={set("rialtoApiKeyHeader")} />
            </Field>
          </div>

          <div className="mm-section">{t("settings.section.virtuals")}</div>
          <div className="mm-grid">
            <label className="mm-field">
              <span className="mm-label">{t("settings.label.streamToVirtuals")}</span>
              <span className="mm-input">
                <input type="checkbox" checked={virtualsEnabledVal} onChange={(e) => setVirtualsEnabled(e.target.checked)} style={{ width: "auto" }} />
                <span className="mm-unit">{virtualsEnabledVal ? "live activity → your $MERRYMEN agent page" : "off"}</span>
              </span>
              <span className="mm-hint">{t("settings.hint.publishesLandedTradesAnd")}<b>Outbound &amp; public</b> — off by default; nothing streams until
                you turn this on and add a key.
              </span>
            </label>
            <Field
              label={t("settings.label.virtualsApiKey")}
              hint={t("settings.hint.getThisFromYour")}
            >
              <input
                type="password"
                placeholder={secretPlaceholder(view.virtualsApiKey)}
                value={draft.virtualsApiKey ?? ""}
                onChange={set("virtualsApiKey")}
              />
              {view.virtualsApiKey.set && (
                <button type="button" className="mm-btn danger sm" onClick={() => clearKey("virtualsApiKey")}>
                  clear
                </button>
              )}
            </Field>
            <Field
              label={t("settings.label.bitqueryApiKey")}
              action={{ href: "https://account.bitquery.io/", label: "get a key" }}
              hint={t("settings.hint.requiredForTokenDiscovery")}
            >
              <input
                type="password"
                placeholder={secretPlaceholder(view.bitqueryApiKey)}
                value={draft.bitqueryApiKey ?? ""}
                onChange={set("bitqueryApiKey")}
              />
              {view.bitqueryApiKey.set && (
                <button type="button" className="mm-btn danger sm" onClick={() => clearKey("bitqueryApiKey")}>
                  clear
                </button>
              )}
            </Field>
            <Field
              label={t("settings.label.merryCircleToken")}
              action={{ href: `${MERRYMEN_GATEWAY_ORIGIN}/claim`, label: "claim one" }}
              hint={t("settings.hint.claimWithYourMerrymen")}
            >
              <input
                type="password"
                placeholder={secretPlaceholder(view.merrymenToken)}
                value={draft.merrymenToken ?? ""}
                onChange={set("merrymenToken")}
              />
              {view.merrymenToken.set && (
                <button type="button" className="mm-btn danger sm" onClick={() => clearKey("merrymenToken")}>
                  clear
                </button>
              )}
            </Field>
          </div>

          <div className="mm-section">{t("settings.section.tradingPreferences")}</div>
          <div className="mm-grid">
            <Field label={t("settings.label.swapVenue")} hint={t("settings.hint.rialtoRequiresAnIntegrator")}>
              <select value={v("swapVenue") || d.swapVenue} onChange={set("swapVenue")}>
                <option value="uniswap">uniswap</option>
                <option value="rialto">rialto</option>
              </select>
            </Field>
            <Field label={t("settings.label.maxSlippage")} hint={t("settings.hint.vsThePreTrade")}>
              <input type="text" inputMode="numeric" placeholder={String(d.slippageBps)} value={v("slippageBps")} onChange={setNum("slippageBps")} aria-invalid={!!numError.slippageBps} />
              <span className="mm-unit">{t("settings.unit.bps")}</span>
            </Field>
            <Field label={t("settings.label.performanceFee")} hint={t("settings.hint.calculatedOnNewPeak")}>
              <input type="text" inputMode="numeric" placeholder={String(d.perfFeeBps)} value={v("perfFeeBps")} onChange={setNum("perfFeeBps")} aria-invalid={!!numError.perfFeeBps} />
              <span className="mm-unit">{t("settings.unit.bps")}</span>
            </Field>
            <Field label={t("settings.label.marketCheckInterval")} hint={t("settings.hint.anActiveBookIs")}>
              <input type="text" inputMode="numeric" placeholder={String(d.tickSeconds)} value={v("tickSeconds")} onChange={setNum("tickSeconds")} aria-invalid={!!numError.tickSeconds} />
              <span className="mm-unit">{t("settings.unit.sec")}</span>
            </Field>
            <Field label={t("settings.label.buyAmountPerCheck")} hint={t("settings.hint.amountSpreadAcrossThe")}>
              <input type="text" inputMode="decimal" placeholder={String(d.buyPerTickUsdg)} value={v("buyPerTickUsdg")} onChange={setNum("buyPerTickUsdg")} aria-invalid={!!numError.buyPerTickUsdg} />
              <span className="mm-unit">{t("settings.unit.usdg")}</span>
            </Field>
            <Field
              label={t("settings.label.takeProfit")}
              hint={t("settings.hint.steadyBasketSellA")}
            >
              <input type="text" inputMode="numeric" placeholder={String(d.takeProfitBps)} value={v("takeProfitBps")} onChange={setNum("takeProfitBps")} aria-invalid={!!numError.takeProfitBps} />
              <span className="mm-unit">{t("settings.unit.bps")}</span>
            </Field>
            <Field label={t("settings.label.idleCashFloor")} hint={t("settings.hint.steadyBasketCashKept")}>
              <input type="text" inputMode="decimal" placeholder={String(d.idleFloorUsdg)} value={v("idleFloorUsdg")} onChange={setNum("idleFloorUsdg")} aria-invalid={!!numError.idleFloorUsdg} />
              <span className="mm-unit">{t("settings.unit.usdg")}</span>
            </Field>
            <Field label={t("settings.label.gapBudget")} hint={t("settings.hint.weekendGapTotalUsdg")}>
              <input type="text" inputMode="decimal" placeholder={String(d.gapEnterBudgetUsdg)} value={v("gapEnterBudgetUsdg")} onChange={setNum("gapEnterBudgetUsdg")} aria-invalid={!!numError.gapEnterBudgetUsdg} />
              <span className="mm-unit">{t("settings.unit.usdg")}</span>
            </Field>
            <Field label={t("settings.label.claudeVisionModel")} hint={t("settings.hint.modelForAnthropicAnd")}>
              <input type="text" placeholder={d.llmModel} value={llmProviderVal === "anthropic" ? providerModelVal : v("llmModel")} onChange={llmProviderVal === "anthropic" ? setProviderModel : set("llmModel")} />
            </Field>
            <Field label={t("settings.label.strategistDecisionInterval")}>
              <input type="text" inputMode="numeric" placeholder={String(d.llmIntervalMin)} value={v("llmIntervalMin")} onChange={setNum("llmIntervalMin")} aria-invalid={!!numError.llmIntervalMin} />
              <span className="mm-unit">{t("settings.unit.min")}</span>
            </Field>
            <Field label={t("settings.label.llmMaxPerAction")} hint={t("settings.hint.hardStrategistCeilingPer")}>
              <input type="text" inputMode="decimal" placeholder={String(d.llmMaxActionUsdg)} value={v("llmMaxActionUsdg")} onChange={setNum("llmMaxActionUsdg")} aria-invalid={!!numError.llmMaxActionUsdg} />
              <span className="mm-unit">{t("settings.unit.usdg")}</span>
            </Field>
          </div>

          </details>

          <button className="mm-btn primary" onClick={() => void save()} disabled={status === "saving…" || telegramCreating}>
            {hasUnsavedChanges && status === "Changes saved" ? "Save changes" : status ?? "Save changes"}
          </button>
          {botClaimed && (
            <div className="mm-note" role="alert">
              <p style={{ marginTop: 0 }}>{botClaimed}</p>
              <p className="mm-hint">Nothing has been saved yet.</p>
              <button className="mm-btn danger sm" onClick={() => void save({ moveBot: true })} disabled={status === "saving…" || telegramCreating}>
                Move it here
              </button>{" "}
              <button className="mm-btn sm" onClick={keepBotThere}>
                Keep it there
              </button>
            </div>
          )}
          {botMoved && (
            <p className="mm-note" role="status">
              The bot answers this agent now, and has stopped answering the other one. Link your chat to it here: send it
              /link with the code shown under Telegram once it appears.
            </p>
          )}
          {errors.length > 0 && (
            <div className="mm-danger mono">
              {errors.map((e, i) => (
                <div key={i}>{e}</div>
              ))}
            </div>
          )}

      </fieldset>
    </AppShell>
  );
}
