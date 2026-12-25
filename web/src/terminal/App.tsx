"use client";
import { AccountEntry, FundingPanel, LimitsPanel, SignIn } from "./HostedControls";
import { SignOut } from "./SignOut";
import { DesktopHeader, DesktopSidebar, DesktopPortfolio } from "./Desktop";
import { useShell } from "@/world/logic/useShell";
import "./chat.css";

import { Agent } from "./screens/Agent";
import { Alpha } from "./screens/Alpha";
import { TradingModeToggle } from "./TradingModeToggle";
import "./trading-mode-toggle.css";
import "./perps-entrance.css";
import "./perps-desk.css";
import { pathForScreen, TABS } from "./nav";
import { ExploreNav } from "./ExploreNav";
import { Markets } from "./screens/Markets";
import { Board } from "./screens/Board";

import { Feed } from "./screens/Feed";
import { GroupChat } from "./screens/GroupChat";
import { Wardrobe } from "@/merryman/Wardrobe";
import { DRAFT } from "@/merryman/wardrobe-store";
import "@/merryman/merryman.css";
import "@/merryman/wardrobe.css";
import "./merryman-shell.css";
import "./quick-access.css";
import { CopyButton } from "./CopyButton";
import { Home } from "./screens/Home";
import { CreateAgent } from "./screens/CreateAgent";
import Settings from "./screens/Settings";
import Wallet from "./screens/Wallet";
import dynamic from "next/dynamic";
import "./SolanaNavigation.css";

import { Profile } from "./screens/Profile";
import "./profile.css";
import { Search } from "./screens/Search";
import { SearchDialog } from "./SearchDialog";
import { Token } from "./screens/Token";
import { You } from "./screens/You";
import { TabIcon } from "./ui";
import { FirstVisit } from "./FirstVisit";
import { ResignPrompt } from "./ResignPrompt";
import "./first-visit.css";
import { WiredProvider } from "@/components/WiredProvider";
import { ChatDock } from "./ChatDock";
import { ownsProfile } from "./owner-state";
import { LoadFailure } from "./LoadFailure";
import { ServiceNotice } from "./ServiceNotice";
import "./service-notice.css";
import { SkeletonRows } from "./Skeleton";
import "./skeleton.css";
import { SoundToggle } from "./SoundToggle";
import { TickerStrip } from "@/components/shell/Ticker";
import "./live-motion.css";
import "./deposit.css";
// LAST: the look itself. Each rule in it restates one from the sheets above and wins on order.
import "./ledger.css";

const PerpsWorkspace = dynamic(() => import("./PerpsWorkspace").then(module => module.PerpsWorkspace), { ssr: false, loading: () => <p role="status">Loading Perps…</p> });
const SolanaScreen = dynamic(() => import("./SolanaScreen").then((module) => module.SolanaScreen));

export function App({ solana = false, perps = false }: { solana?: boolean; perps?: boolean }) {
  const {
    bodyRef, modeSceneRef, live, pathname, selectedWallet, isolatedWallet, setScreen, account, setAccount,
    accountFailed, epoch, sidebarSection, setSidebarSection, chatDocked, setChatDocked, desktop, money, tab, screen,
    perpsDesk, modeOffered, modeTransition, entrance, Entrance, tokenTab, setTokenTab, perTrade, perDay, stopped,
    ownerFeedReady, chat, setChatDraft, clockShell, banner, accountBusy, refreshAccount, invalidateOwnerView,
    soundOn, toggleSound, searchOpen, setSearchOpen, openScreen, goTab, exploreView, barTab, goBack, closeMoney,
    token, listedAgent, profile, profileRefresh, profileTheses, profileActivityError, profileError, agent, recovery,
    blockerPredatesGrant, agentDown, mine, resignHref, displayMine, portfolioRead, owner, stoppedAgent,
    ownerChecking, stoppedBook, railShown, ticks,
  } = useShell({ solana, perps });
  const tradingMode = modeOffered ? <TradingModeToggle
    mode={selectedWallet === "perps" ? "perps" : "spot"}
    onChange={modeTransition.change} pending={modeTransition.pending} compact={desktop}
  /> : null;

  return (
    <WiredProvider tenant={account?.session.hosted ? account.session.address : null}><div className="terminal-host"><div
      ref={modeSceneRef}
      className={!isolatedWallet && ticks.length > 0 ? "app has-tape" : "app"}
      data-screen={screen.kind === "tab" ? screen.tab : screen.kind}
      data-wallet={selectedWallet}
      data-rail={railShown ? "on" : "off"}
    >
      {/* GATED IN JSX, NOT JUST IN CSS. These three were rendered on every
          device and hidden by a media query, so a phone MOUNTED the desktop
          header and the desktop rail — and with them a second `AccountEntry`,
          which polls and fetches like the visible one. Display:none hides a
          component; it does not stop it running. */}
      {desktop && <DesktopHeader tradingMode={tradingMode} active={barTab ?? undefined} hasAgent={!!mine} stoppedAgent={stoppedAgent} checking={ownerChecking} hideBalances={screen.kind === "solana" || isolatedWallet} wallet={selectedWallet === "perps" ? "perps" : "spot"} mine={displayMine} onScreen={openScreen} onTab={goTab} />}
      {desktop && perpsDesk ? null : desktop && isolatedWallet ? <aside className="desktop-sidebar"><nav className="perps-desk" aria-label="Perps workspace"><h2>Perps wallet</h2><p><a href="/perps">Trading desk</a></p><p><a href="/settings?wallet=perps">Settings</a></p><p><a href="/grant?wallet=perps">Permission</a></p><p><a href="/withdraw?wallet=perps">Withdraw &amp; recover</a></p><p><a href="/home">Return to Spot</a></p></nav></aside> : desktop && (
        <DesktopSidebar
          reads={live.reads}
          retired={live.retired}
          retiredAgents={live.retiredAgents}
          mine={displayMine}
          hasAgent={!!mine}
          tokens={live.tokens}
          agents={live.agents}
          theses={live.theses}
          screen={screen}
          section={sidebarSection}
          onSection={setSidebarSection}
          onScreen={openScreen}
          onTab={goTab}
        />
      )}
      <div
        ref={bodyRef}
        className={screen.kind === "token" ? "body token-body" : "body"}
      >
        {!isolatedWallet && banner && <LoadFailure nextAt={banner.nextAt} lastOkAt={banner.lastOkAt} inFlight={banner.inFlight} failed={banner.failed} unreachable={banner.unreachable} onRetry={clockShell.retryFailing}/>}
        {/* THE OPERATOR'S FLEET-WIDE NOTICE, on every screen and to every
            visitor, signed in or not. It takes no props on purpose: it reads
            nothing of the account, and nothing here reads it. */}
        <ServiceNotice />
        {solana && <nav aria-label="Trading networks" className="solana-network-nav"><a href="/home" aria-current={screen.kind !== "solana" ? "page" : undefined}>Robinhood Chain</a><a href="/solana" aria-current={screen.kind === "solana" ? "page" : undefined}>Solana</a></nav>}
        {!desktop && tradingMode && <div className="mobile-mode-bar"><span>Robinhood Chain</span>{tradingMode}</div>}
        {/* THE ONE PROMPT THAT FIRES BEFORE THE FIRST REFUSAL, rather than
            after it. Every other re-sign surface answers a question the
            WORKER asked — expired, uncovered, dead policy — and none of them
            can see a wall that is merely OLD. Mounted in the shell because
            it is true on every screen, and handed `exists` straight from the
            server so it cannot flash for an owner whose account is still
            loading. It navigates to the one signing control; it never signs. */}
        {!isolatedWallet && !recovery && screen.kind !== "solana" && <ResignPrompt
          exists={account ? account.status.exists : null}
          grantedAt={account?.status.grant?.grantedAt ?? null}
          tenant={account?.session.hosted ? account.session.address : null}
          href={resignHref}
        />}
        {!isolatedWallet && <FirstVisit autoStart={false} layoutKey={desktop ? "desktop" : "mobile"} tenant={account?.session.hosted ? account.session.address : null} onScreen={next => {
          // Home and Explore are centre routes on desktop now; only the chat
          // still lives in the dock there.
          if (desktop && next.kind === "tab") setChatDocked(next.tab === "agent" && mine !== null);
          openScreen(next);
        }} onExplore={section => { if (desktop) setSidebarSection(section); }} onQuestion={()=>{setChatDraft(current => current || "Explain my strategy and trading limits. Am I using paper or live trading?");goTab("agent");}}/>}
        {!isolatedWallet && !mine && !desktop && screen.kind !== "create" && screen.kind !== "groupchat" && screen.kind !== "solana" && screen.kind !== "wardrobe" && !(screen.kind === "tab" && screen.tab === "home" && account?.status.exists !== true) && !(screen.kind === "tab" && screen.tab === "you" && stoppedAgent) && <AccountEntry account={account} accountFailed={accountFailed} portfolio={portfolioRead} retrying={accountBusy} onRefresh={refreshAccount} onSignedIn={invalidateOwnerView} stoppedAgent={stoppedAgent} stoppedBook={stoppedBook} checking={ownerChecking}/>}
        {selectedWallet === "invalid" && <section className="perps-desk"><h1>Unknown wallet selection</h1><p>No wallet controls were opened.</p><a href="/home">Return to Spot</a></section>}
        {selectedWallet === "perps" && <PerpsWorkspace key={`${epoch}:${screen.kind}`} screen={screen.kind} offered={perps}/>}
        {!isolatedWallet && screen.kind === "grant" && <p><a href="/withdraw?wallet=perps">Perps withdrawal &amp; recovery</a></p>}
        {screen.kind === "solana" && <SolanaScreen key={epoch} onSignedIn={invalidateOwnerView}/>}
        {!isolatedWallet && screen.kind === "create" && <CreateAgent account={account} accountFailed={accountFailed} retrying={accountBusy} onRefresh={refreshAccount} onSignedIn={invalidateOwnerView} onBack={()=>goTab("home")} onDone={()=>{refreshAccount();goTab("agent");}} onFund={grant=>{setAccount(current=>current?{...current,status:{...current.status,exists:true,grant}}:current);openScreen({kind:"deposit"});}}/>}
        {!isolatedWallet && screen.kind === "settings" && <Settings onFund={()=>openScreen({kind:"deposit"})} slug={mine?.slug ?? null} onSaved={chat.refreshSettings} agentDown={agentDown} liveBlocker={account?.status.liveBlocker ?? null}/>}
        {!isolatedWallet && screen.kind === "grant" && <Wallet key={epoch} onAccountChanged={refreshAccount}/>}
        {screen.kind === "tab" && screen.tab === "home" && (
          <Home
            tokens={live.tokens}
            agents={live.agents}
            theses={live.theses}
            read={live.reads.board}
            retired={live.retired}
            retiredAgents={live.retiredAgents}
            mine={mine}
            tokenTab={tokenTab}
            onTokenTab={setTokenTab}
            onToken={(id) => openScreen({ kind: "token", id })}
            onAgent={(slug) => openScreen({ kind: "profile", slug })}
            onDeposit={() => openScreen({ kind: "deposit" })}
            onSearch={() => openScreen({ kind: "search" })}
            onDesk={() => goTab("agent")}
            onGroupChat={() => openScreen({ kind: "groupchat" })}
            onCreate={() => openScreen({ kind: "create" })}
            onWardrobe={() => openScreen({ kind: "wardrobe" })}
            onLeaders={() => openScreen({ kind: "leaders" })}
            onResign={() => {window.location.href=resignHref;}}
            phase={account === null ? (accountFailed ? "failed" : "loading") : account.session.hosted && !account.session.address ? "signed-out" : account.status.exists ? (portfolioRead === "unreadable" ? "failed" : "loading") : "no-agent"}
            hasAgent={account?.status.exists === true}
            stoppedAgent={stoppedAgent}
            stoppedBook={stoppedBook}
            checking={ownerChecking}
            // The phone's only sign-in on Home: the account card that used to
            // carry it is hidden here for anybody without an agent (see the
            // AccountEntry condition above), and the desktop aside has its own.
            signIn={!desktop && account?.session.hosted && !account.session.address ? <SignIn onDone={invalidateOwnerView}/> : undefined}
          />
        )}
        {exploreView && <ExploreNav active={exploreView} />}
        {screen.kind === "leaders" && (
          <Board
            read={live.reads.board}
            retired={live.retired}
            retiredAgents={live.retiredAgents}
            agents={live.agents}
            theses={live.theses}
            mine={mine}
            onProfile={(slug) => openScreen({ kind: "profile", slug })}
            onDesk={() => openScreen({ kind: "create" })}
          />
        )}
        {screen.kind === "markets" && (
          <Markets
            tokens={live.tokens}
            tokenTab={tokenTab}
            onTokenTab={setTokenTab}
            onToken={(id) => openScreen({ kind: "token", id })}
            onAgent={(slug) => openScreen({ kind: "profile", slug })}
            onSearch={() => openScreen({ kind: "search" })}
          />
        )}
        {screen.kind === "tab" && screen.tab === "feed" && (
          <Feed
            read={live.reads.theses}
            theses={live.theses}
            tokens={live.tokens}
            agents={live.agents}
            onToken={(id) => openScreen({ kind: "token", id })}
            onProfile={(slug) => openScreen({ kind: "profile", slug })}
            onDesk={() => goTab("agent")}
          />
        )}
        {screen.kind === "tab" && screen.tab === "agent" && mine && (
          <Agent
            followTradeLinks
            routePath={pathname}
            mine={mine}
            tokens={live.tokens}
            stopped={stopped}
            chat={chat}
            perTrade={perTrade}
            perDay={perDay}
            onToken={(id) => openScreen({ kind: "token", id })}
            onDeposit={() => openScreen({ kind: "deposit" })}
            onWithdraw={() => openScreen({ kind: "withdraw" })}
            onLimits={() => openScreen({ kind: "limits" })}
            onResign={() => {window.location.href=resignHref;}}
            onSettings={() => openScreen({ kind: "settings" })}
            liveBlocker={account?.status.liveBlocker}
            staleBlocker={blockerPredatesGrant}
            energy={recovery ? null : account?.status.energy}
            account={account?.status.grant?.smartAccount ?? null}
            owner={account?.session.address ?? null}
            chainId={account?.status.grant?.chainId ?? null}
          />
        )}
        {screen.kind === "tab" && screen.tab === "alpha" && (
          <Alpha onToken={(id) => openScreen({ kind: "token", id })} />
        )}
        {screen.kind === "tab" && screen.tab === "you" && (
          <You
            history={
              mine?.history ?? []
            }
            onLimits={() => openScreen({ kind: "limits" })}
            onStop={() => {window.location.href="/grant";}}
            onDesk={() => goTab("agent")}
            onDeposit={() => openScreen({ kind: "deposit" })}
            onWithdraw={() => openScreen({ kind: "withdraw" })}
            stopped={stopped}
            perTrade={perTrade}
            perDay={perDay}
            mine={mine}
            hasAgent={account?.status.exists === true}
            onCreate={() => openScreen({ kind: "create" })}
            stoppedAgent={stoppedAgent}
            stoppedBook={stoppedBook}
            checking={ownerChecking}
          />
        )}
        {/* The trade chime's switch on every device; desktop also has it on
            the tape. Its own row, not one of the session actions below: those
            are drawn in the sign-out's red, and a preference is not a way out. */}
        {screen.kind === "tab" && screen.tab === "you" && (
          <div className="profile-sound">
            <SoundToggle on={soundOn} onToggle={toggleSound} />
          </div>
        )}
        {/* WHO YOU ARE SIGNED IN AS, next to the way out.
            "I don't know my tenant/login wallet address offhand" — and nothing
            in the product showed it. It is a public address and the one thing
            that identifies which account you are operating, so it belongs
            beside the sign-out rather than only in an API response. */}
        {screen.kind === "tab" && screen.tab === "you" && (
          <div className="profile-session-actions">
            {!account?.status.exists && !stoppedAgent && !ownerChecking && <a href="/create">Create agent</a>}
            {account?.session.hosted && account.session.address && (
              <>
                <span className="profile-session-who" title={account.session.address}>
                  signed in as <code>{account.session.address}</code>
                </span>
                <CopyButton text={account.session.address} label="Copy address" className="profile-session-copy" />
                <SignOut
                  after={() => {
                    invalidateOwnerView();
                  }}
                />
              </>
            )}
          </div>
        )}
        {/* THREE STATES, NOT ONE — see the hook's tokenMissing. Waiting is not
            failing, and a market list that came back without this address is a
            fact about the address rather than a fact about the request. */}
        {screen.kind === "token" && !token && (() => {
          // WHICH READ WOULD HAVE HAD IT. Every listed equity comes from the
          // registry seed and /api/market; every coin comes from the launchpad
          // sweep. So an unreachable index means the coins are simply absent
          // from the list, and "check the address" would be publishing OUR
          // outage as a fact about the instrument. The three arms are ordered
          // unreadable-before-absent, which is the ordering the whole product
          // uses.
          //
          // A load that finished without reading the market is unreadable too,
          // not merely unread — see tokenPageUnreadable.
          // AND ONLY THE READS THAT LIST TOKENS decide it — the same two the
          // button below retries, so pressing it can always clear what this
          // says (tokenMissingOf).
          const missing = clockShell.tokenMissing(live.reads);
          if (missing.loading) {
            return <section className="hosted-entry"><p role="status">Loading token…</p></section>;
          }
          const unreadable = missing.unreadable;
          return (
            <section className="hosted-entry">
              <h1>{unreadable ? "Token unavailable" : "Token not listed"}</h1>
              <p role="status">
                {unreadable
                  ? "Could not load this token. Try again."
                  : "Token not found. Check the address."}
              </p>
              {/* The two reads that list tokens — not the account, which is
                  what this button used to refresh while the page said the
                  token could not be loaded. */}
              {unreadable && <button onClick={missing.retry}>Try again</button>}
              <button onClick={()=>setScreen({ kind: "markets" })}>Back to markets</button>
            </section>
          );
        })()}
        {screen.kind === "token" && token && (
          <Token
            key={token.id}
            token={token}
            theses={live.theses}
            agents={live.agents}
            onBack={goBack}
            onProfile={(slug) => openScreen({ kind: "profile", slug })}
          />
        )}
        {screen.kind === "profile" && !agent && (profileError
          ? <section className="hosted-entry"><p role="status">{profileError}</p><button onClick={()=>goTab("agent")}>Back to agents</button></section>
          : <section className="hosted-entry"><SkeletonRows rows={4} label="Loading agent"/></section>)}
        {/* THE FAILURE IS SAID EVEN WHEN THERE IS SOMETHING TO SHOW.
            `agent` falls back to `listedAgent` once the profile read fails, so a
            failed profile fetch is invisible whenever the agent also happens to
            be on the leaderboard —
            the page renders, from a different and much thinner read, with no
            indication that the thing it was asked for did not arrive. The
            leaderboard row is worth showing; passing it off as the profile is
            not. And when a profile that DID load fails its next refresh, what
            is on screen is that profile, older — so it says that instead. */}
        {screen.kind === "profile" && agent && profileError && (
          <p role="status" className="hosted-note">
            {profile
              ? "Couldn’t refresh this profile — showing what we last read."
              : "Some profile details are unavailable. Showing the agent’s leaderboard summary."}
          </p>
        )}
        {screen.kind === "profile" && agent && (
          <Profile
            key={agent.slug}
            agent={agent}
            theses={profile ? profileTheses : live.theses}
            activityError={profileActivityError}
            tokens={live.tokens}
            onBack={goBack}
            onToken={(id) => openScreen({ kind: "token", id })}
            // THE SESSION'S OWN AGENT, LIVE OR STOPPED: from the feed's
            // identity, not `mine`, which needs a live grant and made a stopped
            // owner's own page a stranger's. The /own read it opens is the
            // server's to answer (read-agent.ts readOwnBook).
            isMine={ownsProfile(ownerFeedReady, live.mine, agent.slug)}
            onBookChanged={() => profileRefresh.current?.()}
            owner={account?.session.address ?? null}
          />
        )}
        {/* `account!` USED TO BE SAFE BY ACCIDENT. The only way in was
            openScreen, which refused before the account existed — so the
            assertion held because nothing could reach it. Making these routes
            means anybody can type the URL, and the assertion becomes a crash
            into the error boundary that says "Couldn't load this page" about a
            page that loaded fine. The guard moves to the render, where it
            belongs, and the AccountEntry above says which kind of nothing this
            is: loading, signed out, or no agent yet. */}
        {!desktop && money && account && (
          <FundingPanel key={money} mode={money} account={account} onClose={closeMoney}/>
        )}
        {screen.kind === "search" && (
          <Search
            tokens={live.tokens}
            agents={live.agents}
            onBack={goBack}
            onToken={(id) => openScreen({ kind: "token", id })}
            onProfile={(slug) => openScreen({ kind: "profile", slug })}
          />
        )}
        {searchOpen && (
          <SearchDialog
            tokens={live.tokens}
            agents={live.agents}
            onClose={() => setSearchOpen(false)}
            onToken={(id) => { setSearchOpen(false); openScreen({ kind: "token", id }); }}
            onProfile={(slug) => { setSearchOpen(false); openScreen({ kind: "profile", slug }); }}
          />
        )}
        {screen.kind === "limits" && (
          <LimitsPanel account={account} onClose={goBack}/>
        )}
        {/* An owner whose agent has not loaded yet must not dress the pre-create
            DRAFT and be told it saved: that look would never reach their agent. */}
        {screen.kind === "wardrobe" && (account?.status.exists && !mine
          ? <section className="create-agent"><SkeletonRows rows={3} label="Loading your merryman"/></section>
          : <Wardrobe id={mine?.slug ?? DRAFT} seed={mine?.slug ?? DRAFT} name={mine?.name ?? "your merryman"} />)}
        {screen.kind === "groupchat" && <GroupChat mySlug={mine?.slug ?? null} onProfile={(slug) => openScreen({ kind: "profile", slug })} onToken={(id) => openScreen({ kind: "token", id })} />}
      </div>
      {desktop && perpsDesk ? null : desktop && isolatedWallet ? <aside className="desktop-portfolio"><section className="hosted-entry"><h2>Your Perps wallet</h2><p>Balances and permissions belong to this separate account. Your public profile stays with Spot.</p><a href="/withdraw?wallet=perps">Withdraw &amp; recover</a></section></aside> : desktop && screen.kind === "solana" ? <aside className="desktop-portfolio"><section className="hosted-entry"><h2>Solana account</h2><p>Solana balances, permissions and trading limits are shown in this workspace.</p><p>Use the network selector to return to Robinhood Chain.</p></section></aside> : desktop && money ? (
        <aside
          className="desktop-money-panel"
          aria-label={money === "withdraw" ? "Withdraw funds" : "Add funds"}
        >
          {account && <FundingPanel key={money} mode={money} account={account} onClose={closeMoney}/>}
        </aside>
      ) : desktop && mine ? (
        <DesktopPortfolio
          selectedToken={token}
          mine={mine}
          tokens={live.tokens}
          stopped={stopped}
          perTrade={perTrade}
          perDay={perDay}
          onScreen={openScreen}
          onTab={goTab}
        />
      ) : desktop ? <aside className="desktop-portfolio">{/* Home and Me draw the stopped card themselves: one figure, one way back, paper said once. */}{screen.kind === "create" ? <section className="hosted-entry"><h2>Make it yours.</h2><p>Pick a strategy, set its limits, and save your wallet’s recovery key.</p><p>You can start in paper mode and follow your agent before adding real funds.</p></section> : stoppedAgent && screen.kind === "tab" && (screen.tab === "home" || screen.tab === "you") ? null : <AccountEntry account={account} accountFailed={accountFailed} portfolio={portfolioRead} retrying={accountBusy} onRefresh={refreshAccount} onSignedIn={invalidateOwnerView} stoppedAgent={stoppedAgent} stoppedBook={stoppedBook} checking={ownerChecking}/>}</aside> : null}
      {(
          <nav className="tabbar" aria-label="Main navigation">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={barTab === t.id ? "tab on" : "tab"}
                /* The guided first visit spotlights these by name. An
                   aria-label would have worked and would have tied a visual
                   affordance to an accessibility string, so that renaming a
                   label for screen readers silently unaimed the tour. */
                data-tour={`tab-${t.id}`}
                aria-label={t.label}
                aria-current={barTab === t.id ? "page" : undefined}
                onClick={() => goTab(t.id)}
              >
                <TabIcon id={t.id} />
                <span className="tab-label" aria-hidden="true">{t.label}</span>
                {t.id === "agent" && chat.unread && <i className="tab-unread" aria-label="New in chat" />}
              </button>
            ))}
          </nav>
        )}
      {/* THE SAME AGENT SCREEN, FLOATING. Not a second chat: identical props
          and the one controller, so there is one conversation and one draft
          however it was opened — and closing it ends nothing in flight. A second
          implementation would be a second place for the agent's words to drift
          from what it actually did. */}
      {/* THE UNREAD DOT, ON DESKTOP. The tab bar that carries it is hidden at
          this width, so an answer that landed while the dock was closed would
          otherwise be told to nobody. One tap opens the dock on it. */}
      {desktop && !isolatedWallet && !(screen.kind === "tab" && screen.tab === "agent") && !chatDocked && mine && chat.unread && (
        <button type="button" className="chat-unread-pill" onClick={() => setChatDocked(true)}>
          <i className="tab-unread" aria-hidden="true" />
          New from {mine.name}
        </button>
      )}
      {desktop && !isolatedWallet && !(screen.kind === "tab" && screen.tab === "agent") && chatDocked && mine && (
        <ChatDock title={mine.name} onClose={() => setChatDocked(false)}>
          <Agent
            mine={mine}
            tokens={live.tokens}
            stopped={stopped}
            chat={chat}
            perTrade={perTrade}
            perDay={perDay}
            onToken={(id) => openScreen({ kind: "token", id })}
            onDeposit={() => openScreen({ kind: "deposit" })}
            onWithdraw={() => openScreen({ kind: "withdraw" })}
            onLimits={() => openScreen({ kind: "limits" })}
            onResign={() => {
              window.location.href = resignHref;
            }}
            onSettings={() => openScreen({ kind: "settings" })}
            liveBlocker={account?.status.liveBlocker}
            staleBlocker={blockerPredatesGrant}
            energy={recovery ? null : account?.status.energy}
            account={account?.status.grant?.smartAccount ?? null}
            owner={account?.session.address ?? null}
            chainId={account?.status.grant?.chainId ?? null}
          />
        </ChatDock>
      )}
      {/* THE TAPE, which was built and mounted by nothing. Desktop only, and
          gated here rather than hidden in CSS, for the reason the header and
          rail are. Fed from the market read the shell already makes, so it
          costs no request and moves when the market read does. */}
      {!isolatedWallet && ticks.length > 0 && (
        <TickerStrip
          className="terminal-tape"
          loop
          items={ticks.map((t) => ({
            key: t.id,
            href: pathForScreen({ kind: "token", id: t.id }),
            symbol: t.symbol,
            logo: t.logo,
            priceUsd: t.priceUsd,
            volume24hUsd: t.volume24hUsd,
            halted: t.halted,
            stale: t.stale,
          }))}
        >
          <SoundToggle on={soundOn} onToggle={toggleSound} />
        </TickerStrip>
      )}
    </div>{entrance && Entrance && <Entrance
      onDone={entrance.finish} scene={entrance.scene} direction={entrance.direction}
      dramatic={entrance.direction === "perps"} ready={modeTransition.ready}
      origin={entrance.origin} background={modeSceneRef.current}
    />}</div></WiredProvider>
  );
}
