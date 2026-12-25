"use client";
/**
 * EVERYTHING THE SHELL KNOWS, WITHOUT A SINGLE LINE OF DRAWING.
 *
 * This is the part of the old App above its `return`, moved word for word: the
 * address and the screen it names, every read on its own clock, the account and
 * the session it belongs to, the one chat, what this agent is and is not, whose
 * agent a signed-in owner without a live one has, and what Back means. It is
 * mounted once, at the top, by whatever draws the app; a drawing never mounts a
 * second clock and never re-derives one of these.
 */
import { performanceFromWire } from "@/terminal/agent-performance";
import { usePathname, useSearchParams } from "next/navigation";
import { requestJson, type AccountState } from "@/terminal/HostedControls";
import { stockReads } from "./stock-reads";
import type { SidebarSection } from "@/terminal/Desktop";
import { useEffect, useMemo, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { autonomyOf } from "@merrymen/core";
import { pausedRecovery, recoveryAutonomy, recoveryFunds } from "@/terminal/recovery-view";
import { workerSilentSince } from "@/terminal/worker-stale";
import { chatKeyFor } from "@/terminal/chat-store";
import { useChatController } from "@/terminal/chat-controller";
import { workerHeardFromOf } from "@/terminal/chat-payload";
import { agentDownOf } from "@/terminal/agent-status";
import { chatTape } from "@/terminal/chat-thread";
import { fetchRead, liveOf, seedSources, tokenById, withQuotes, type LiveSources, type Screen, type Tab, type TokenTab } from "@/terminal/live";
import { useShellClocks } from "@/terminal/live-clocks";
import { terminalWallet } from "@/terminal/perps-navigation";
import { useTradingModeTransition } from "@/terminal/use-trading-mode-transition";
import { closeTarget, exploreViewOf, pathForScreen, screenForPath } from "@/terminal/nav";
import { adoptDraft } from "@/merryman/wardrobe-store";
import { glanceOfHow, thesisOfHow, type ProfileAgent } from "@/terminal/profile-view";
import { useDesktopDetail } from "@/terminal/desktop-detail";
import { capsOf, profileShown, realCashOf } from "@/terminal/account-read";
import { accountFeedRead, feedMatchesAccount, readAccountForSession } from "@/terminal/account-session";
import { ownBookSlug, ownerStateOf, perpsReadWanted, stoppedOf } from "@/terminal/owner-state";
import { useOwnBookRead, usePerpsWalletRead } from "@/terminal/owner-reads";
import { useLiveNews, useSoundPref } from "@/terminal/live-news";
import { ticksOf } from "@/terminal/ticker";
import { goTo } from "@/terminal/navigate";

const desktopSnapshot = () => window.matchMedia("(min-width: 1100px)").matches;
function subscribeDesktop(onChange: () => void) {
  const media = window.matchMedia("(min-width: 1100px)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export type Shell = ReturnType<typeof useShell>;

/** What the account read answers where nobody is signed in on a server for many. */
const SIGNED_OUT: AccountState = { session: { hosted: true, address: null }, status: { exists: false, tenant: null } };

export function useShell({ solana = false, perps = false, stranger = false, stocks = true }: { solana?: boolean; perps?: boolean; /** Is a page open on which a stock's price stands? See stock-reads.ts. */ stocks?: boolean; /** The request for this page carried no login: that is the first answer, and the first read confirms it. */ stranger?: boolean }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const modeSceneRef = useRef<HTMLDivElement>(null);
  /**
   * THE LATEST ANSWER OF EVERY READ, and the screens drawn from them.
   *
   * Each read runs on its own clock and applies its answer the moment it
   * arrives (live-clocks.ts); `live` is derived from all of them, so the feed
   * no longer waits for the launchpad sweep to be drawn, and no read's answer
   * overwrites another's.
   */
  const [sources, setSources] = useState<LiveSources>(seedSources);
  const live = useMemo(() => liveOf(sources), [sources]);
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const selectedWallet = terminalWallet(pathname, searchParams?.toString() ?? "");
  const isolatedWallet = selectedWallet !== "spot";
  const requestedScreen = useMemo(()=>screenForPath(pathname, solana, perps),[pathname, solana, perps]);
  // In place, never a round trip — see navigate.ts.
  const setScreen = (next: Screen) => goTo(pathForScreen(next));
  const [account, setAccount] = useState<AccountState|null>(stranger ? SIGNED_OUT : null);
  /** Last complete account read, used to spot a cookie changed in another tab. */
  const confirmedSession = useRef<AccountState["session"] | null>(null);
  /**
   * DID THE LAST ACCOUNT READ FAIL? `account` alone cannot say: it is null both
   * before the first read answers and after it failed, and the screens rendered
   * "Loading your account…" for both — for ever, after a failure.
   */
  const [accountFailed, setAccountFailed] = useState(false);
  /** Bumped by a session transition, which starts every clock again from nothing. */
  const [epoch, setEpoch] = useState(0);
  /**
   * EVERYTHING, FROM NOTHING — after the owner signs in or out. The clocks
   * restart on this epoch; invalidateOwnerView below stops the old reads before
   * React has a chance to run the effect cleanup.
   */
  const resetLive = () => {
    setSources(seedSources());
    setEpoch((e) => e + 1);
  };
  const [sidebarSection, setSidebarSection] =
    useState<SidebarSection>("markets");
  /**
   * Is the floating chat open? DESKTOP ONLY, and it is deliberately not a screen.
   *
   * On a phone the chat IS the screen, which is right — a phone shows one
   * thing. On desktop, replacing the whole centre to talk to your agent throws
   * away the chart you were reading, and getting back to it means leaving the
   * conversation behind. Reported as "i dont find it intuitive to get to the
   * page where im talking to the agent. i have to click around a bunch".
   *
   * Not a route, because it is an overlay over whatever you were looking at and
   * that page did not go anywhere — the same reasoning the money panel already
   * follows here.
   */
  const [chatDocked, setChatDocked] = useState(false);
  const desktop = useSyncExternalStore(subscribeDesktop, desktopSnapshot, () => false);
  const desktopDetail = useDesktopDetail(desktop, requestedScreen, live.tokens[0]?.id, live.agents[0]?.slug);
  // Deposit and withdraw were component state, which
  // meant the browser's Back button could not dismiss them and the tab bar
  // disappeared while they were open — the most trapped a person could be in
  // this shell, on the two screens where money moves. They are routes now, so
  // Back works, a refresh keeps you there, and the link is shareable.
  const money =
    !isolatedWallet && (requestedScreen.kind === "deposit" || requestedScreen.kind === "withdraw")
      ? requestedScreen.kind
      : null;
  // On a phone the money panel IS the screen. On desktop it is a side panel
  // over whatever you were looking at, so the body keeps rendering that — the
  // one place the URL and the body legitimately differ, because the panel is an
  // overlay and the page under it did not go anywhere.
  // The tab this visit started on, not an assumed Feed: "/" is Home now.
  const [tab, setTab] = useState<Tab>(() => requestedScreen.kind === "tab" ? requestedScreen.tab : "home");
  // HOME AND EXPLORE ARE THE CENTRE ON DESKTOP TOO. The desktop used to swap
  // both for the last token chart opened (or the first one listed), so a
  // first-time visitor at "/" met an arbitrary chart and Home never rendered
  // there at all. The money panel is an overlay and keeps the page under it.
  // The page under the panel is the one that was showing when it opened; the
  // last token chart is only for a cold load of /deposit or /withdraw.
  const underMoney = useRef<Screen | null>(null);
  if (!money) underMoney.current = requestedScreen;
  const screen: Screen = isolatedWallet && requestedScreen.kind === "tab" ? { kind: "perps" } : desktop && money ? (underMoney.current ?? desktopDetail) : requestedScreen;
  const perpsDesk = selectedWallet === "perps" && screen.kind === "perps";
  const modeOffered = perps && screen.kind !== "solana" && selectedWallet !== "invalid";
  const modeTransition = useTradingModeTransition({
    identity: `${epoch}:${account?.session.hosted ?? "unknown"}:${account?.session.address?.toLowerCase() ?? "signed-out"}`,
    route: `${pathname}${searchParams?.size ? `?${searchParams}` : ""}`,
    mode: selectedWallet === "perps" ? "perps" : "spot",
    offered: modeOffered,
    source: modeSceneRef,
  });
  const entrance = modeTransition.transition;
  const Entrance = entrance?.Entrance;
  const [tokenTab, setTokenTab] = useState<TokenTab>("buys");
  // Null until read — `String(caps ?? "")` rendered an unread key as "$0.00 per trade".
  const { perTrade, perDay } = capsOf(account);
  const stopped = account?.status.mode !== "live" && account?.status.mode !== "paper";
  /**
   * WHERE THIS READER'S CHAT IS KEPT — see chat-store.ts.
   *
   * Null while the session is still loading, and null for a hosted visitor who
   * is signed out. The controller remembers whose it was, because sign-out
   * clears the account first and the key of the owner LEAVING is the one that
   * has to be deleted.
   */
  const chatKey = chatKeyFor(account?.session ?? null);
  const ownerFeedReady = feedMatchesAccount(account?.session ?? null, live.feedTenant);
  /**
   * THE CHAT, MOUNTED ONCE, HERE — see chat-controller.ts.
   *
   * It lived in the Agent screen, which exists only while the chat is on
   * screen, so a reply in flight or an order being followed died when the dock
   * closed or the tab changed. Both Agent mounts below draw this one.
   * `open` is whether it is on screen, for the unread dot. `moves` is the
   * owner's tape only when it was READ, so the agent's own fills can join the
   * thread — never an empty stand-in for a read that failed. An answered order
   * reads the account and the market again at once, rather than on the next
   * minute's pass.
   */
  const chat = useChatController({
    chatKey,
    open: !isolatedWallet && ((screen.kind === "tab" && screen.tab === "agent") || (desktop && chatDocked)),
    moves: chatTape({ agentExists: account?.status.exists, read: ownerFeedReady ? live.reads.mine : "unreadable", moves: ownerFeedReady ? live.mine?.moves : undefined }),
    // The account and the owner's book, read again now: the same two reads
    // sign-in and a new agent ask for (refreshAccount, below).
    onOutcome: () => refreshAccount(),
  });
  // The two names the refresh loop and sign-out already clear the chat with.
  const setChatDraft = chat.setDraft;
  const setTurns = (_cleared: []) => chat.clearThread();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [screen]);

  /**
   * EVERY READ ON ITS OWN CLOCK — see live-clocks.ts and refresh-loop.ts.
   *
   * This was one pass a minute over quotes, six reads in a Promise.all and the
   * account, and nothing rendered until the slowest — the launchpad sweep, at
   * 10-12s cold — had come back. Now the feed reads every ten seconds while
   * the tab is visible (a minute while hidden, so the title can count what
   * arrived), the market and its quotes every thirty, the board every minute,
   * the sweep every two, and the account and the owner's book every minute as
   * before; each applies its answer as it lands.
   *
   * THE WAVE 1 HONESTY IS KEPT, per read. Every clock books its next pass
   * whatever happened (backing off 5s, 15s, then its own cadence), the first
   * success takes its failure off the line, whatever was on screen stays there,
   * and the one outage line (bannerOf) names the half that failed, dates the
   * oldest figure it is apologising for, and says "Can't reach merrymen" only
   * when nothing answered anywhere. A read that half landed is still a failure:
   * each public read's clock fails on its own unreadable answer.
   *
   * A TAB COMING BACK INTO VIEW runs what went stale while it was hidden, and
   * nothing that ran seconds ago (wake), rather than every read at once.
   *
   * THE CLOCKS ARE A HOOK (live-clocks.ts useShellClocks), so a test mounts
   * what the shell mounts. The shell hands it the reads and its own setters,
   * and draws from what it returns: the outage line, whether the account is
   * being read, the retries, and the token page's three states. Set only when
   * one of these changes, not on every clock's start and end, which re-rendered
   * the whole tree some twenty-three times a minute for nothing.
   */
  const [stock] = useState(() => stockReads());
  useEffect(() => { if (stock.look(stocks)) void stock.quotes().then((q) => setSources((p) => withQuotes(p, q))); }, [stock, stocks]);
  const clockShell = useShellClocks(epoch, (alive) => {
    let firstAccount = true;
    return {
      fetchRead,
      loadQuotes: stock.quotes,
      loadChanges: stock.changes,
      update: setSources,
      readAccount: async () => {
        const first = firstAccount;
        firstAccount = false;
        try {
          const result = await readAccountForSession(
            confirmedSession.current,
            () => requestJson<AccountState["session"]>("/api/auth/session"),
            () => requestJson<AccountState["status"]>("/api/grants"),
          );
          if(!alive()) return;
          if (result.kind === "changed") {
            // The cookie changed elsewhere. The old tenant's account and book
            // cannot stay visible while the new tenant's grants read fails.
            invalidateOwnerView();
            return;
          }
          if (result.kind === "unverified") {
            // With no session answer, the owner of this browser is unknown.
            // Fail closed once, then let the new clock retry with its backoff.
            if (confirmedSession.current) {
              invalidateOwnerView();
              setAccountFailed(true);
              return;
            }
            throw result.error;
          }
          if (result.kind === "failed") throw result.error;
          const { session, status } = result.account;
          confirmedSession.current = session;
          setAccount({session,status});
          setAccountFailed(false);
          // Not on the first pass: there is no conversation of this session's to
          // clear yet, and a draft typed while the page loaded is the owner's.
          if(!first && session.hosted && !session.address){setTurns([]);setChatDraft("");}
        } catch (error) {
          if (!alive()) return;
          // The reader gets one plain sentence (LoadFailure); the cause goes here.
          console.warn("[merrymen] account read failed:", error);
          setAccountFailed(true);
          throw error;
        }
      },
      hidden: () => document.hidden,
    };
  });
  /** The one outage line over all of them; null while every read on it is healthy. */
  const banner = clockShell.shell.banner;
  /** The account or the owner's book is being read right now — a retry asked for, or the timer's. */
  const accountBusy = clockShell.shell.accountBusy;
  /** The account and the owner's book, again, now — see ShellClocksHandle.refreshAccount. */
  const refreshAccount = clockShell.refreshAccount;
  /**
   * A successful sign-in makes the previous account answer untrustworthy. It
   * may have been a signed-out `{exists:false}` result, and merely retrying
   * leaves that result and the previous owner's book on screen if grants fails.
   * Stop old requests synchronously, then show loading until this session and
   * its grant have both been read. The same reset is used for sign-out.
   */
  const invalidateOwnerView = () => {
    modeTransition.cancel();
    clockShell.invalidate();
    confirmedSession.current = null;
    setAccount(null);
    setAccountFailed(false);
    resetLive();
    setTurns([]);
    setChatDraft("");
  };

  /**
   * A REAL-MONEY TRADE LANDING, SAID — see live-news.ts.
   *
   * A short tone if the reader turned sound on (off by default), and "(3)
   * merrymen" in the tab title while the tab is hidden, both from the feed
   * reads above and nothing else: no request of their own, never on the first
   * read, and never for a hold, a paper fill or a refusal.
   */
  const [soundOn, toggleSound] = useSoundPref();
  useLiveNews({ theses: live.theses, read: live.reads.theses, soundOn });

  // SEARCH OPENS OVER THE PAGE, not instead of it (SearchDialog). The /search
  // route still renders the full screen for a link that arrives there.
  const [searchOpen, setSearchOpen] = useState(false);
  const openScreen = (next: Screen) => {
    if (next.kind === "search") {
      setSearchOpen(true);
      return;
    }
    // There is nothing to fund before an agent exists, and the deposit panel
    // reads `account.status.grant` — so the guard stays, and it sends people to
    // the screen that can actually create one.
    // That used to be /you, which showed three competing "create" prompts and,
    // from /you itself, did nothing at all: the same URL is not a navigation.
    //
    // ONLY TO ADD MONEY, and only once the account was read. The way out is open
    // to everybody: an agent that was stopped still has its money, and a new
    // browser or a recovery key can say whose it is where this read cannot.
    if (next.kind === "deposit" && account && !account.status.exists) {
      goTo("/create");
      return;
    }
    setScreen(next);
  };
  const goTab = (next: Tab) => {
    if (isolatedWallet) {
      setTab(next);
      setScreen({ kind: "tab", tab: next });
      return;
    }
    /**
     * THE SAME BUTTON, A DIFFERENT PLACE TO PUT IT.
     *
     * Every existing caller of goTab("agent") — the sidebar's "Open chat", the
     * portfolio panel's "Chat with X", the tab bar — now opens the dock on
     * desktop rather than navigating. One entry point, so there is no second
     * one to keep in step, and the phone is untouched.
     */
    if (desktop && next === "agent") {
      // Only when there is an agent to talk to: the dock needs `mine`, so a
      // visitor's click used to do nothing and then pop the dock open later.
      if (mine) {
        setChatDocked(true);
        return;
      }
      if (account && !account.status.exists) {
        goTo("/create");
        return;
      }
    }
    setTab(next);
    setScreen({ kind: "tab", tab: next });
  };
  // FROM THE URL, not from the click history. `tab` is only ever written by
  // goTab, so a cold load of /alpha left the bar highlighting Home until the
  // user clicked something.
  const activeTab = screen.kind === "tab" ? screen.tab : requestedScreen.kind === "tab" ? requestedScreen.tab : tab;
  // Explore's views all light Explore in the bar; Research (alpha) included.
  // The account's own screens (wardrobe, settings, wallet, limits, money) are
  // part of Me, and creating an agent starts from Home — so no screen falls
  // back to whatever tab happened to be clicked last.
  const exploreView = exploreViewOf(screen);
  const barTab: Tab | null = exploreView ? "feed"
    : ["wardrobe", "settings", "grant", "limits", "deposit", "withdraw"].includes(screen.kind) ? "you"
    : screen.kind === "create" ? "home"
    : screen.kind === "perps" || screen.kind === "solana" ? null
    : activeTab;
  /**
   * WHERE BACK AND CLOSE GO: the last place the reader was browsing, not the
   * last tab they happened to click. A profile opened from Home's board goes
   * back to Home, a token opened from Markets back to Markets. Closing Add
   * money returns to the page it was opened over, detail pages included — see
   * closeTarget.
   */
  const lastBrowse = useRef<Screen | null>(null);
  const browseKey = pathForScreen(screen);
  useEffect(() => {
    if (!["token", "profile", "search", "limits", "deposit", "withdraw"].includes(screen.kind)) lastBrowse.current = screen;
    // Keyed on the path: `screen` is a new object on every render.
  }, [browseKey]);
  const goBackTo = (back: Screen | null) => (back ? setScreen(back) : goTab(tab));
  const goBack = () => goBackTo(closeTarget({ money: false, under: null, lastBrowse: lastBrowse.current, desktop }));
  /** Closing Add money or Withdraw: back to the page it was opened over. */
  const closeMoney = () => goBackTo(closeTarget({ money: true, under: underMoney.current, lastBrowse: lastBrowse.current, desktop }));
  const token =
    screen.kind === "token" ? tokenById(live.tokens, screen.id) : undefined;
  const listedAgent =
    screen.kind === "profile"
      ? live.agents.find((a) => a.slug === screen.slug)
      : undefined;
  const [profile,setProfile]=useState<ProfileAgent|null>(null);
  /** The open profile's own re-read, for the owner's book switch — see Profile's onBookChanged. */
  const profileRefresh=useRef<(() => void) | null>(null);
  const [profileTheses,setProfileTheses]=useState<import("@/terminal/live").Thesis[]>([]);
  const [profileActivityError,setProfileActivityError]=useState("");
  const [profileError,setProfileError]=useState("");
  const profileSlug=screen.kind==="profile" ? screen.slug : null;
  useEffect(()=>{
    setProfile(null);setProfileTheses([]);setProfileActivityError("");setProfileError("");
    if(!profileSlug)return;
    let alive=true;
    const refresh = () => requestJson<import("@/lib/read-agent").AgentProfile & { theses: import("@/terminal/live").Thesis[]; thesesRead: boolean }>(`/api/agents/${encodeURIComponent(profileSlug)}`).then(p=>{
      if(!alive)return;
      setProfileError("");
      setProfileTheses(p.theses ?? []);
      setProfileActivityError(p.thesesRead === false ? "Recent decisions could not be loaded." : "");
      // HOW IT DECIDES, FROM ITS OWN DECISIONS. This was hard-coded thesis ""
      // and glance "custom", so every profile read "Its own rules" — a claim
      // about a Trencher or a steady basket that it wrote its own. read-agent
      // already sends `how`; profile-view.ts turns it into words, and an agent
      // that published none stays unpublished rather than guessed.
      // The rest past `glance` is the profile's own: the chart's timestamps and
      // whether they reach the whole period, TOP TRADES, and the stats line.
      setProfile({mode:p.mode,recentTrades:p.recentTrades,activityRead:p.activityRead,slug:p.slug,name:p.name,handle:p.handle,owner:p.handle,pnlBps:p.pnlBps,paperPnlBps:p.paperPnlBps,performance:p.performance === undefined ? undefined : performanceFromWire(p.performance),unrankedWhy:p.unrankedWhy,gas:p.gas,holdingsRead:p.holdingsRead,curve:p.growth.map(v=>v.g),curveKind:"growth" as const,contributionsEvidenced:p.contributionsEvidenced,landed:p.landed,filledPaper:p.filledPaper,paperFills:p.paperFills,last:null,publicBook:p.publicBook,holdingsUsd:p.publicBook && p.holdingsRead ? p.holdings.reduce((sum,h)=>sum+h.valueUsdg,0) : null,thesis:thesisOfHow(p.how),glance:{...glanceOfHow(p.how),legs:p.publicBook ? p.holdings.map(h=>({symbol:h.symbol,weight:(h.shareBps??0)/100})) : undefined},
        growthPoints:p.growth,growthComplete:p.growthComplete,topTrades:p.topTrades,topTradesRead:p.topTradesRead,tradeCount:p.tradeCount,tradeCountFloor:p.tradeCountFloor,avgHoldSec:p.avgHoldSec,joinedAt:p.joinedAt,gasless:p.gasless});
    }).catch(e=>{if(alive)setProfileError(e.message);});
    void refresh();
    profileRefresh.current = () => { void refresh(); };
    const timer = setInterval(refresh, 30_000);
    return()=>{alive=false;clearInterval(timer);profileRefresh.current=null;};
  },[profileSlug]);
  useEffect(()=>{if(pathname==="/agent" || pathname==="/chat")setSidebarSection("agents");},[pathname]);
  // The rail shows on trading screens only (railShown), and opens on Markets.
  useEffect(() => {
    if (desktop && (screen.kind === "token" || screen.kind === "markets")) setSidebarSection("markets");
  }, [desktop, screen.kind]);
  // Never the leaderboard row while the profile read is in flight — see profileShown.
  const agent=profileShown(profile, profileError, listedAgent);
  /**
   * WHAT THIS AGENT ACTUALLY IS, decided once and handed to every surface.
   *
   * This line used to be a ternary over `mode` alone, producing "Paper trading"
   * / "Running" / "Idle" / "Offline". Two things were wrong with it, and a
   * tester found both.
   *
   * It never mentioned the BLOCKER, so nine owners whose keys predate a wall fix
   * sat under the word "Paper trading" while the one thing that would end it —
   * a new signature and a small network fee — was named only in a worker log
   * they never see.
   *
   * And it left the BALANCE alone. An account holding 0.000000 USDG rendered
   * "Available cash $964", because with no real money the agent drops to paper
   * and the paper book's balance is what the account line then reports. Nothing
   * lied; the screen simply printed practice money in the shape of deposited
   * money, and the reader supplied the only meaning available to them.
   *
   * `autonomyOf` lives in core so the chat and the feed read the same words.
   * Real cash comes from `balances.cashUsdg`, which is a chain multicall in
   * /api/grants — NOT `glance.cashUsd`, which is the book and is exactly the
   * figure that must not be trusted to say whether money exists.
   */
  const recovery = pausedRecovery(account?.status.recovery);
  /**
   * IS THE BLOCKER OLDER THAN THE SIGNATURE?
   *
   * Both halves come from this one response: `grantedAt` from the grant store
   * the POST wrote synchronously, `workerAliveAt` from the mirrored `agents`
   * row that also carries `liveBlocker` — so the comparison is between two
   * facts that arrived together, not a race between sources.
   *
   * Both must be present. A missing timestamp is not a fresh signature, and
   * defaulting either way would turn "we don't know" into a claim.
   *
   * NAMED, because the desk needs the fact itself and not the verdict's word
   * for it. It used to be handed `autonomy.state === "checking"`, which stopped
   * meaning this once a silent worker could answer NOT RUNNING instead.
   */
  const blockerPredatesGrant =
    account?.status.grant?.grantedAt !== undefined && account?.status.workerAliveAt
      ? account.status.grant.grantedAt > account.status.workerAliveAt
      : false;
  const autonomy = recoveryAutonomy(autonomyOf({
    mode: account?.status.mode ?? null,
    liveBlocker: account?.status.liveBlocker ?? null,
    expired:
      account?.status.grant?.expiresAt !== undefined
        ? account.status.grant.expiresAt * 1000 < Date.now()
        : false,
    // NULL WHEN THE ROUTE COULD NOT READ IT. `Number(null)` is 0, and zero is
    // the one value `autonomyOf` answers with "Add funds" — to a funded owner,
    // whenever the node was slow. See realCashOf.
    realCashUsd: realCashOf(account),
    blockerPredatesGrant,
    /**
     * HAS THE WORKER STOPPED? The SERVER's answer (`workerStale` on the same
     * response), read back as the beat it went quiet at — never this browser's
     * clock against a server timestamp. An older server sends no answer, and
     * the agent is described as it describes itself. See worker-stale.ts.
     */
    workerSilentSince: workerSilentSince(account?.status),
    // Whole days left on the key, counted up; `autonomyOf` keeps the window.
    expiresSoonDays:
      account?.status.grant?.expiresAt !== undefined
        ? Math.ceil((account.status.grant.expiresAt * 1000 - Date.now()) / 86_400_000)
        : null,
  }), recovery);
  // `recoveryFunds` from the same `account` as `recovery`, so the notice never
  // pairs one tenant's hold with another read's account or cash.
  // `workerHeardFrom` from the same answer as the verdict: whether ANY beat
  // ever landed, which IDLE alone cannot say — a never-started agent and one
  // before its first pass both wear it. The chat needs the difference.
  // See workerHeardFromOf: only an explicit null is "never", absent is unknown.
  // `agentDown` from the same answer too, for the Telegram link-code wait on
  // Home and in Settings. A recovery hold is its own reason: the held tenant
  // is not admitted, nothing runs its worker, and the recovery listener links
  // no new chat (agent-status.ts AgentDown).
  // Settings can open before a portfolio exists or its feed answers. Its
  // Telegram wait depends on the authoritative grants read alone.
  const agentDown = recovery ? "recovery" as const : agentDownOf(account?.status, Date.now());
  const mine = account?.status.exists && ownerFeedReady && live.mine ? {...live.mine, statusLabel: autonomy.label, autonomy, recovery,
    workerHeardFrom: workerHeardFromOf(account.status),
    agentDown,
    ...(recovery ? { chg24: null, recoveryFunds: recoveryFunds(account.status) } : {})} : null;
  /**
   * Where the re-sign button goes — and, for wrong-chain, on WHICH network.
   *
   * These handlers are a full page load, so React state and props both die on
   * the way and a URL is the only carrier that survives. `action.chain` is set
   * only where the remedy is a signature on a DIFFERENT network; everywhere
   * else the grant screen's own selector is already correct and must be left
   * alone, because pinning it to the loaded grant is what stops a mainnet owner
   * silently re-signing onto the sandbox.
   */
  const resignHref = autonomy.action?.chain
    ? `/grant?chain=${autonomy.action.chain}#resign`
    : "/grant#resign";
  // THE SHELL FOR A VISITOR WITH NO AGENT — and every figure on it is unknown,
  // not zero. `equity:0, cashUsd:0` rendered "$0.00" in the header and the
  // sidebar for somebody who has no account at all, which is a balance we have
  // never read for a book that does not exist.
  // A VISITOR WITH NO AGENT gets the idle arm, not a blocked or paper one:
  // there is no agent to be blocked and no book to simulate. `autonomyOf` with
  // a null mode returns exactly that, so the shell carries a real answer rather
  // than a placeholder every surface then has to special-case.
  const emptyMine = {name:"Your agent",slug:null,handle:null,owner:null,equity:null,chg24:null,mode:null,thesis:null,moves:[],glance:{id:"custom" as const,label:"",cashUsd:undefined},autonomy:autonomyOf({mode:null,liveBlocker:null})};
  const displayMine = mine ?? emptyMine;
  // The merryman dressed during creation becomes this agent's look the first
  // time its slug is known — unless the owner already dressed this agent.
  const mineSlug = mine?.slug ?? null;
  useEffect(() => { if (mineSlug) adoptDraft(mineSlug); }, [mineSlug]);
  // The grants read can finish before the first feed read. In that window the
  // feed has no tenant yet because it has no answer; keep its loading state.
  // Once it answers, a wrong-tenant feed is never shown as this owner's book.
  const portfolioRead = accountFeedRead(account?.session ?? null, live.feedTenant, live.reads.mine);
  /**
   * WHOSE AGENT THIS SESSION HAS WHEN IT HAS NO LIVE ONE — see owner-state.ts.
   *
   * `mine` above needs a live grant, so an owner who stopped theirs was drawn
   * as a newcomer everywhere. This names that state once, from the account,
   * the session's own feed identity, the owner-only read of that slug's book
   * (a slug alone is every Privy sign-in's, agent or not) and, for a removed
   * record with a book, the Perps wallet (a login trading there is not told
   * its agent is stopped). The Spot screens only: the Perps workspace has its
   * own. The same owner-only read is the stopped card's figure, re-asked with
   * each account read.
   */
  const ownerInputs = { account, feed: portfolioRead, feedAnswered: live.feedTenant !== undefined, feedIsOwn: ownerFeedReady, named: live.mine };
  const ownBook = useOwnBookRead(isolatedWallet ? null : ownBookSlug(ownerInputs), account?.status);
  const perpsWallet = usePerpsWalletRead(account?.session ?? null, perps && !isolatedWallet && perpsReadWanted({ ...ownerInputs, book: ownBook }), account?.status);
  const owner = ownerStateOf({ ...ownerInputs, book: ownBook, perps: perps ? perpsWallet : "none" });
  const stoppedAgent = isolatedWallet ? null : stoppedOf(owner);
  const ownerChecking = !isolatedWallet && owner.kind === "checking";
  const stoppedBook = stoppedAgent ? ownBook : undefined;
  /**
   * THE MARKET RAIL IS FOR TRADING SCREENS. On a token, a public profile, a
   * search or the market list it is the fastest way between coins; on Home,
   * the wardrobe, create and settings it was 300px of tickers beside a screen
   * about something else, and it squeezed the merryman into a sliver. Those
   * screens get the width instead. Perps keeps its own rail as it was.
   */
  const railShown = isolatedWallet || ["token", "profile", "search", "markets"].includes(screen.kind);
  /** The tape's rows, from the market read above — desktop only; see ticker.ts. */
  const ticks = desktop ? ticksOf(live.tokens, Date.now() / 1000) : [];

  return {
    bodyRef, modeSceneRef, sources, setSources, live, pathname, searchParams, selectedWallet, isolatedWallet,
    requestedScreen, setScreen, account, setAccount, confirmedSession, accountFailed, setAccountFailed, epoch,
    setEpoch, resetLive, sidebarSection, setSidebarSection, chatDocked, setChatDocked, desktop, desktopDetail, money,
    tab, setTab, underMoney, screen, perpsDesk, modeOffered, modeTransition, entrance, Entrance, tokenTab,
    setTokenTab, perTrade, perDay, stopped, chatKey, ownerFeedReady, chat, setChatDraft, setTurns, clockShell,
    banner, accountBusy, refreshAccount, invalidateOwnerView, soundOn, toggleSound, searchOpen, setSearchOpen,
    openScreen, goTab, activeTab, exploreView, barTab, lastBrowse, browseKey, goBackTo, goBack, closeMoney, token,
    listedAgent, profile, setProfile, profileRefresh, profileTheses, setProfileTheses, profileActivityError,
    setProfileActivityError, profileError, setProfileError, profileSlug, agent, recovery, blockerPredatesGrant,
    autonomy, agentDown, mine, resignHref, emptyMine, displayMine, mineSlug, portfolioRead, ownerInputs, ownBook,
    perpsWallet, owner, stoppedAgent, ownerChecking, stoppedBook, railShown, ticks,
  };
}
