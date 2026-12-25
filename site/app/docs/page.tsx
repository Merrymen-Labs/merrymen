import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/world/Page";
import { npmWarning, windowsOffer } from "@/lib/downloads";

export const metadata: Metadata = {
  title: "Docs",
  description: "Install merrymen, create and fund a wallet, run it, set up Telegram, enable PC control, and understand what holds its limits.",
};

const TOC = [
  ["Getting started", [["install", "Install"], ["wallet", "Create and fund a wallet"], ["run", "Run it"], ["claude", "Use it from Claude"]]],
  ["Telegram", [["telegram", "Set up Telegram"], ["tg-groups", "Telegram groups"], ["commands", "Commands"], ["transfers", "Transfers"], ["pc-control", "PC remote control"], ["voice", "Voice and vision"], ["soul", "The soul"]]],
  ["Trading", [["strategies", "Strategies"], ["custom", "Write your own"], ["virtuals", "Stream to Virtuals"]]],
  ["Look it up", [["safety", "What holds the limits"], ["config", "Configuration"], ["troubleshooting", "When something fails"], ["faq", "Questions"]]],
] as const;

const GITHUB = "https://github.com/millw14/merrymen";
/** Beta testers' room. Kept in sync with TELEGRAM_BETA in app/page.tsx and components/Footer.tsx. */
const TELEGRAM_BETA = "https://t.me/+oL-7xzghFwA4OTc8";

/**
 * This guide follows README.md, and names today's places of the app (docs/screen-inventory.md): when a page there gets
 * another name, web/src/world/logic/directions.test.ts finds the sentence here.
 */
export default function Docs() {
  // What is really published, which is not always what this guide describes (lib/downloads.ts).
  const npm = npmWarning();
  const windows = windowsOffer();
  return (
    <Page title="How to run it yourself" who="a42" says="Long read. The owl helps." toc={TOC}
      lead="merrymen is a band of trading agents for Robinhood Chain that you can run on your own machine. Your keys stay there. This guide takes you from the install to an agent with a name that you talk to on Telegram.">
      {/* ── install ── */}
      <h2 id="install">Install</h2>
      <p>
        It runs on <strong>Linux, macOS and Windows</strong>: one Node package, no Docker, nothing to
        clone. It needs <strong>Node 22.13+</strong>, for the SQLite that is built into it. You have no
        Node yet? The installer in one line sets it up and puts merrymen on your PATH.
      </p>
      <pre className="code">
{`# Linux / macOS
curl -fsSL https://raw.githubusercontent.com/millw14/merrymen/main/install.sh | bash

# Windows (PowerShell)
irm https://raw.githubusercontent.com/millw14/merrymen/main/install.ps1 | iex`}
      </pre>
      <p>You already have Node 22.13+? This works on any system:</p>
      <pre className="code">
{`npm install -g merrymen
merrymen setup      # checks node / npm / PATH, prints exact fixes
merrymen start      # the app at localhost:3100 + the worker
merrymen update     # upgrade later (stops the band and installs; start it again after)`}
      </pre>
      {npm && (
        <div className="callout warn">
          <strong>npm is behind this guide.</strong> {npm} Telegram groups,{" "}
          <code>merrymen export</code> and <code>merrymen verify</code> are not in it. It also has no
          switch for real money: with that version a bundler key alone ends practice mode, so leave the key
          out. And it looks older than what you read here.
        </div>
      )}
      <p>
        On a Linux box without a screen the app won&apos;t open by itself. It prints{" "}
        <code>localhost:3100</code>; set <code>MERRYMEN_HOST=0.0.0.0</code> to reach it from a network you
        trust. Check a fresh box with <code>merrymen doctor</code>: it looks at Node, SQLite, the way to the
        chain, the keys, and whether it practises or trades for real. It needs no wallet.
      </p>
      <div className="callout">
        <strong>“merrymen: command not found”?</strong> npm&apos;s folder for programs isn&apos;t on your
        PATH. Use <code>npx merrymen start</code>, or run <code>merrymen setup</code>: it prints the fix for
        your system, which you need once.
      </div>
      <p>
        All your data lives in <code>~/.merrymen</code>: settings, permission, ledger, your strategies and
        your agent&apos;s soul. An upgrade never touches it. The app answers on{" "}
        <strong>localhost only</strong>. To reach it from your phone on a network you trust, start with{" "}
        <code>MERRYMEN_HOST=0.0.0.0 merrymen start</code>.
      </p>

      {/* ── wallet ── */}
      <h2 id="wallet">Create and fund a wallet</h2>
      <p>
        Open <code>localhost:3100/create</code>. You sign in, and the new agent is made on the mainnet. An
        install without that sign-in can&apos;t make a new one in the app, but it can bring back an owner key
        you already have, at <code>localhost:3100/you#old-wallet</code>. A key that was made in a browser has
        to be <strong>backed up</strong> before you send money.
      </p>
      {npm && (
        <p>
          The version npm installs today does it another way: open <code>localhost:3100/grant</code>. There is
          nothing to sign in to. It makes a fresh account on the testnet, shows you its owner key to{" "}
          <strong>back up</strong>, and lets you fund it. Use that one only to practise.
        </p>
      )}
      <table>
        <thead>
          <tr><th scope="col">The chain</th><th scope="col">What it is</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>mainnet · 4663</strong></td>
            <td>Real money. Real USDG, real stock tokens, real trades. Keys that were made in a browser lie there in plain text, so treat the account like a hot wallet and start small. Nobody gives anything away here: send ETH for the fees and USDG to trade with, from your own wallet or an exchange.</td>
          </tr>
          <tr>
            <td><strong>testnet · 46630</strong></td>
            <td>The sandbox. You choose it under “For experts” when you bring back an old wallet or renew the permission. ETH for <strong>fees</strong> is free there, and the permission, the limits, the checks, the live prices and the journal all run for real. The places to trade aren&apos;t there, so no trade goes through. <strong>Send ETH, not dollars:</strong> merrymen only knows the token addresses of the mainnet, so USDG sent to the testnet reads as 0 and is never traded. The band trades a pretend 1,000 USDG at live prices instead.</td>
          </tr>
        </tbody>
      </table>
      <div className="callout danger">
        <strong>Back up the owner key.</strong> It controls the account and every dollar in it. If you lose
        it, the money is gone. Nobody can bring it back for you.
      </div>
      <p>
        The size of each buy, what the agent may trade and the day its key ends are checked{" "}
        <strong>by the account contract, every time</strong>. The daily total, the trades per day and the
        loss stop are counted by merrymen&apos;s own software, the worker, before it signs. The worker can
        make any of them tighter, but never wider without a new signature of yours.
      </p>
      <div className="callout">
        <strong>Real money takes a key and a switch.</strong> Paste a free{" "}
        <a href="https://dashboard.pimlico.io" target="_blank" rel="noreferrer">Pimlico</a> API key at{" "}
        <code>localhost:3100/settings#chainkeys</code>, then turn on “Trade with real money” at{" "}
        <code>localhost:3100/settings#real-money</code>. merrymen builds the rest of the address for your
        wallet&apos;s chain, so it can never point at the wrong one. Without the key, or with the switch off,
        the band <strong>practises</strong>: real market, every check, nothing signed. If you know what a
        bundler is, you can still paste a whole bundler URL instead.
        {npm && <> The version npm installs today has no such switch: a key alone ends practice mode.</>}
      </div>

      {/* ── run ── */}
      <h2 id="run">Run it</h2>
      <pre className="code">
{`merrymen start      # the app (localhost:3100) + the worker
merrymen doctor     # checks node / keys / RPC / bundler / permission / db
merrymen status     # heartbeat, permission, trades, what it is worth
merrymen selftest   # one trade of nothing through the whole path
merrymen kill       # stop it: removes the permission from this machine
merrymen recover    # sends the account's money to a wallet of yours`}
      </pre>
      <p>
        Each round the worker does this: <strong>read the permission → look whether the market is all right →
        let the strategy propose → check the limits → try the quote → trade → write it down</strong>. It
        reads your settings every round, so what you change in the app counts from the next one. There is
        nothing to restart.
      </p>

      {/* ── claude ── */}
      <h2 id="claude">Use it from Claude</h2>
      <p>
        Connect Claude to your agent, and it can check on it, explain why it has or hasn&apos;t traded, and,
        if you allow it, suggest trades or setting changes that only happen once you approve them in
        Merrymen. The quickest way: tell Claude “set up merrymen mcp”, or add it with one press from{" "}
        <Link href="/claude">Set up Merrymen in Claude</Link>.
      </p>
      <div className="callout">
        This is for hosted Merrymen, at app.merrymen.dev. The rest of this guide is about running it
        yourself.
      </div>

      {/* ── telegram ── */}
      <h2 id="telegram">Set up Telegram</h2>
      <ol>
        <li>Write to <strong>@BotFather</strong>: <code>/newbot</code>. Copy the token it gives you.</li>
        <li>Open <code>localhost:3100/settings#telegram</code> and choose “I have a bot already”. Paste the token, press “Is it there?”, then “Keep”.</li>
        <li>Send your bot <code>/link &lt;code&gt;</code>, with the code that page now shows. It works once and makes you the owner. Only chats on your list are obeyed.</li>
      </ol>
      <p>
        The same page opens the chat with your bot, so you don&apos;t have to look for it. Commands work as
        they are. With an Anthropic key, plain English works too: “how are we doing?”, “pause everything”,
        “why did you buy that?”.
      </p>

      {/* ── telegram groups ── */}
      <h2 id="tg-groups">Telegram groups</h2>
      <p>
        Your agent can hang out in a Telegram group like one more person. It answers when it is called, now
        and then joins in, and remembers the chat. When somebody posts a coin of Robinhood Chain it takes a
        look, tags them, and says whether it is in or passes. Coins of other chains (Ethereum, Solana, BNB
        and the rest) it leaves alone. While it hunts new coins, its own judgment decides and every limit
        still applies: a message in a group can show it a coin, but never order a trade. It never posts
        alerts, sizes, prices, results or anything private.
      </p>
      <ol>
        <li>Add your bot to a group. It only talks in groups you added it to or approved. If somebody else adds it, it stays silent and asks you in your own chat: <strong>Stay</strong> or <strong>Leave</strong>.</li>
        <li>To let it follow the chat, write to <strong>@BotFather</strong>: <code>/setprivacy</code>, your bot, <strong>Disable</strong>. Then take the bot out of the group and add it again. Until then it only hears commands and answers to its own messages.</li>
        <li>Send <code>/groups</code> in your own chat with the bot to see every group it knows, with <strong>Stay</strong>, <strong>Leave</strong> and <strong>Forget</strong>.</li>
      </ol>
      <p>
        In Settings → Telegram you can turn it off, turn off <strong>Coins people post</strong>, or choose
        how much it talks in groups. In a group, <code>/forget</code> (only you) wipes what it remembers of
        that group, and <code>/forgetme</code> (anyone) removes what it remembers of them. It never joins in,
        or doesn&apos;t notice coins people post? Look at step 2, also at adding it again, and whether
        Telegram groups are on.
      </p>

      {/* ── commands ── */}
      <h2 id="commands">Commands</h2>
      <table>
        <tbody>
          <tr><td><code>/status /positions /pnl /trades</code></td><td>read the book as it is now</td></tr>
          <tr><td><code>/report · /brag · /why</code></td><td>the daily report · a scorecard to share · why the last trade</td></tr>
          <tr><td><code>/buy &lt;SYM&gt; &lt;usdg&gt; · /sell …</code></td><td>trade, inside every limit</td></tr>
          <tr><td><code>/transfer &lt;0x…&gt; &lt;usdg&gt;</code></td><td>send USDG out: refused for any wallet signed in the hosted app or with merrymen 0.20.0 and later (see <a href="#transfers">Transfers</a>)</td></tr>
          <tr><td><code>/alert &lt;SYM&gt; &gt; &lt;price&gt;</code></td><td>tells you once when a price is reached · <code>/alerts</code> · <code>/unalert</code></td></tr>
          <tr><td><code>/pause /resume · /strategy · /cap</code></td><td>steer the worker (<code>/cap</code> only makes it tighter)</td></tr>
          <tr><td><code>/name · /soul · /remember</code></td><td>name it, see who it is, teach it about you</td></tr>
          <tr><td><code>/groups · /forget · /forgetme</code></td><td>your <a href="#tg-groups">Telegram groups</a> · in a group: wipe its memory of that group · anyone in a group: drop what it remembers of them</td></tr>
          <tr><td><code>/kill</code></td><td>take the permission away and stop it</td></tr>
        </tbody>
      </table>
      <p>
        <strong>It also speaks first</strong>, while your bot is linked and the agent is running. You turn
        that on and off at <code>localhost:3100/settings#notify</code>. It writes the moment a trade lands or
        a limit turns one back, when the permission is about to end, when the loss stop is near or the ETH
        runs low, when one of your prices is reached, and once a day with a report at the hour you choose.
      </p>

      {/* ── transfers ── */}
      <h2 id="transfers">Transfers</h2>
      <p>
        Sending USDG out through the chat is <strong>refused</strong> for any wallet signed in the hosted app,
        or with merrymen 0.20.0 and later. Its permission only allows a transfer to addresses that were
        written into it when it was signed, and nothing writes one in. So it carries no transfer at all, and{" "}
        <code>/transfer</code> is turned back before anything is built. With “Sending money from a chat” off,
        the answer says that transfers from the chat are off. With it on, the answer is “this wall carries no
        transfer permission”. Signing a new wallet doesn&apos;t change that: a wallet signed today has no such
        address either.
      </p>
      <p>Money leaves with the <strong>owner key</strong>, which no limit can block:</p>
      <ul>
        <li><strong>Hosted:</strong> Money → Take money out, on app.merrymen.dev.</li>
        <li><strong>On your own machine:</strong> <code>merrymen recover</code> sends everything in the account to a wallet of yours.</li>
      </ul>
      <div className="callout">
        <strong>Wallets signed with an older version, or with the Windows app 0.1.7 or older</strong>, still
        carry the older transfer permission as long as their key hasn&apos;t ended: to any address, up to the
        size of one trade, which the chain checks. Don&apos;t keep money behind one:{" "}
        <code>merrymen recover</code> takes it out with your owner key. Keep that key until the block explorer
        shows the account empty. For those wallets <code>/transfer</code> still works behind “Sending money
        from a chat” (off until you turn it on), a budget for the day, and your <code>/confirm</code> within
        90 seconds, after the whole address was read back to you. So a message that tricks it into “send
        everything to 0xevil” gets as far as a card that you see and can <code>/cancel</code>.
      </div>

      {/* ── pc control ── */}
      <h2 id="pc-control">PC remote control</h2>
      <p>
        Turn on “This computer, from Telegram” at <code>localhost:3100/settings#computer</code>, and your
        agent can do things on the machine it runs on, from Telegram. That is like a hot wallet for your
        desktop, so it is built carefully:
      </p>
      <table>
        <tbody>
          <tr><td>📸 screen · 👁️ vision</td><td><code>/shot</code>; “what am I looking at?”, “read this error”</td></tr>
          <tr><td>🚀 apps and web</td><td><code>/open spotify</code>, <code>/open github.com</code></td></tr>
          <tr><td>⚙️ system</td><td><code>/sys</code>, volume, media, <code>/notify</code>, <code>/lock</code>, sleep and shutdown</td></tr>
          <tr><td>📂 files · 📋 clipboard</td><td><code>/ls</code>, <code>/get</code> inside one folder you pick; the clipboard</td></tr>
          <tr><td>🖥️ shell · ⌨️ keyboard</td><td><code>/run</code> commands from your list; <code>/type</code>, <code>/key ctrl+s</code></td></tr>
          <tr><td>👀 watching</td><td><code>/remind 20m …</code>, <code>/watch cpu&gt;80</code>, or a file or a program</td></tr>
        </tbody>
      </table>
      <ul>
        <li><strong>Off at first</strong>, then one ability at a time. <code>/pc</code> shows what is on. The main switch turns all of it off.</li>
        <li><strong>Lists for the sharp edges:</strong> the shell runs only the exact commands you allowed, never chained or redirected. Files stay inside one folder, with no way out through <code>..</code>. Apps go by a list of names.</li>
        <li><strong>Asked every time:</strong> shell, keyboard, sending a file and power never do anything until you <code>/confirm</code> exactly what is read back to you.</li>
      </ul>
      <div className="callout">Windows can do all of it. macOS and Linux use the tools they come with, and it says so where one is missing.</div>

      {/* ── voice ── */}
      <h2 id="voice">Voice and vision</h2>
      <p>
        Send a <strong>voice note</strong> on Telegram, and it is written down and run as a command. That
        needs a transcription key, at <code>localhost:3100/settings#voicenotes</code>.{" "}
        <strong>Vision</strong> (“what am I looking at?”) takes a picture of your screen and answers with
        Claude, through your own Anthropic key.
      </p>

      {/* ── soul ── */}
      <h2 id="soul">The soul</h2>
      <p>
        Every agent is somebody. Its soul is plain text in <code>~/.merrymen/soul/</code>:
      </p>
      <table>
        <tbody>
          <tr><td><code>IDENTITY.md</code></td><td>who it is: its name (<code>/name Will Scarlet</code>) and the day it was born</td></tr>
          <tr><td><code>OWNER.md</code></td><td>what it has learned about you, one line at a time, each with its date</td></tr>
          <tr><td><code>JOURNAL.md</code></td><td>what it writes about its day in the evening</td></tr>
        </tbody>
      </table>
      <p>
        You get closer with time: new companion, trusted companion (a week), old friend (a month), sworn
        brother-in-arms (100 days). It writes to you on those days, and its tone gets warmer. What it
        remembers is <strong>something to talk about, never a power</strong>: these files only colour the
        chat, and anything that looks like an address, a key or code is refused.
      </p>

      {/* ── strategies ── */}
      <h2 id="strategies">Strategies</h2>
      <p>Pick one at <code>localhost:3100/settings#way</code>, or with <code>/strategy &lt;name&gt;</code> on Telegram:</p>
      <table>
        <tbody>
          <tr><td><code>steady-basket</code></td><td>Buys a little of a weighted basket of stocks every round. Cash that lies around goes to the Morpho vault. This is the one it starts with.</td></tr>
          <tr><td><code>weekend-gap</code></td><td>Goes into each stock when its Chainlink price stops moving, because the market closed, and leaves when it moves again.</td></tr>
          <tr><td><code>llm-strategist</code></td><td>Claude proposes to buy, sell or hold, and plain code decides whether that may happen. It needs an Anthropic key.</td></tr>
        </tbody>
      </table>

      {/* ── custom ── */}
      <h2 id="custom">Write your own</h2>
      <p>Your strategies live in <code>~/.merrymen/strategies/</code>. They are read again as soon as you save them, a crash in one stays in it, and they are held to the limits you set.</p>
      <pre className="code">
{`merrymen strategy new my-bot   # a template with comments
# edit it, then choose "my-bot" in Settings`}
      </pre>
      <p>
        Export <code>{`{ name, tick(snapshot, ctx) }`}</code> as the default. <code>ctx</code> brings the
        checked list of tokens (<code>ctx.tokenBySymbol.QQQ</code>, <code>ctx.usdg(10)</code>). Whatever it
        proposes still goes through every step: is it well formed → is it inside the limits → does the quote
        work → does the account contract accept the key.
      </p>

      {/* ── virtuals ── */}
      <h2 id="virtuals">Stream to Virtuals</h2>
      <p>
        Your agent can post what it does on its page at <strong>app.virtuals.io</strong>. When you turn that
        on, every <strong>trade that landed</strong> and the <strong>daily report</strong> go to its public
        Virtuals Terminal. Refused trades are not posted one by one; the daily report sums them up.
      </p>
      <p>
        That is a <em>log</em>, not a proof: whoever reads it takes your word for the numbers. What they can
        check for themselves is the audit export. <code>merrymen export</code> writes the journal, each line
        chained to the one before, and <code>merrymen verify</code> checks it against nothing but itself and
        the chain. Share that if you want to be believed.
      </p>
      <ol>
        <li>Take the <strong>Virtuals API key</strong> from your agent&apos;s page on app.virtuals.io.</li>
        <li>Paste it at <code>localhost:3100/settings#streams</code> and turn on “Stream to Virtuals”.</li>
      </ol>
      <div className="callout">
        <strong>It is public, and off until you turn it on.</strong> The key is used <em>only</em> to post
        the log. It can never trade or move money, and it stays on your machine like every other key. Turn it
        off whenever you like, and nothing more goes out.
      </div>

      {/* ── safety ── */}
      <h2 id="safety">What holds the limits</h2>
      <p>
        There is one rule: <strong>the model proposes, and plain code decides.</strong> No strategist, no
        Telegram message and no voice note ever writes a transaction, moves money or touches your PC by
        itself. It has to come through a closed list of commands and, where it is about money, through your
        limits.
      </p>
      <ul>
        <li><strong>Trades</strong> have to pass the size your account contract checks, and the daily total, the number of trades and the loss stop the worker counts. Every swap is tried out first.</li>
        <li><strong>Transfers</strong> out through the chat are refused: no wallet signed in the hosted app, or with merrymen 0.20.0 and later, carries a permission for one. Money leaves with your owner key.</li>
        <li><strong>What it does on your PC</strong> is off until you turn it on, one ability at a time, from lists, and the sharp ones ask you each time.</li>
        <li><strong>Secrets</strong> live only in <code>~/.merrymen</code>, and the browser never gets to see them whole.</li>
        <li><strong>Stop</strong> takes the permission away, and on the chain the key ends by itself on the day you signed.</li>
      </ul>
      <div className="callout warn">
        On your own machine, keys lie in plain text today. Treat the account like a hot wallet: small
        amounts, and a backup of the owner key.
      </div>
      <h3>Why not the agent of a platform?</h3>
      <p>
        An agent that belongs to a platform runs on their servers, with their keys, as they see fit, and what
        protects you is their terms of service. merrymen turns that around. The agent runs on <em>your</em>{" "}
        machine, and the keys stay there. The size of each trade, the allowed tokens and the end date stand in
        your account contract on the chain. So an agent that was broken into can trade inside those, but it
        cannot sign as you, cannot send money to an address you never wrote in, and can spend your ETH only on
        network fees. The daily total, the number of trades and the loss stop are counted by the worker, and
        they hold as long as the worker does. If you turn on trading at the launchpad (Pons), each of those
        trades pays the contract that the trade names, and the chain cannot check that it is a real one of the
        launchpad.
        {npm && <> With the version npm installs today, a stolen agent key could also move the shares and coins out of the account.</>}{" "}
        And you don&apos;t have to believe it: the app links your account contract on the block explorer.
      </p>

      {/* ── config ── */}
      <h2 id="config">Configuration</h2>
      <p>
        <strong>Settings</strong> in the app decides. What people change most comes first, and the rest is
        under “For experts”. It is saved in <code>~/.merrymen/settings.json</code>, and secrets are never
        shown again. The order is <strong>settings file → environment → what it starts with</strong>. The
        environment is for a box without a screen: <code>MERRYMEN_BUNDLER_URL</code>,{" "}
        <code>ANTHROPIC_API_KEY</code>, <code>MERRYMEN_TELEGRAM_BOT_TOKEN</code>, <code>MERRYMEN_HOST</code>{" "}
        and more. The whole table is in the{" "}
        <a href={`${GITHUB}#readme`} target="_blank" rel="noreferrer">README</a>.
      </p>

      {/* ── troubleshooting ── */}
      <h2 id="troubleshooting">When something fails</h2>
      <h3>Windows: “running scripts is disabled on this system”</h3>
      <p>
        Windows PowerShell comes locked to <code>Restricted</code>, which blocks the <code>.ps1</code>{" "}
        commands of npm and merrymen (you see <code>PSSecurityException</code>). The installer fixes that for
        you now. If you installed earlier, run this once. It needs no administrator and counts only for you:
      </p>
      <pre className="code">{`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`}</pre>
      <p>
        Then <code>merrymen setup</code> works. Or go around it and write <code>merrymen.cmd setup</code>, or
        use cmd.exe or Git Bash.
      </p>
      <h3>The app won&apos;t open</h3>
      <p>Run <code>merrymen doctor</code>. The app comes ready-made in the package, so if it is missing, the install was usually cut short. Install again with <code>npm i -g merrymen@latest</code>.</p>
      <h3>No trade ever lands</h3>
      <p>
        Trading for real takes four things together: “Trade with real money” on in Settings → Real money, a
        wallet on <strong>mainnet · 4663</strong>, a <strong>Pimlico API key</strong> in Settings → For
        experts (or a whole bundler URL), and an account with <strong>ETH for fees and USDG to trade
        with</strong>. Without a bundler key the agent practises: it goes through everything but never signs.
        {npm && <> The version npm installs today has no switch for real money.</>} On the testnet no trade can
        land at all, because the places to trade aren&apos;t there, and USDG you sent there reads as 0. Go to
        the mainnet for real trades.
      </p>
      <h3>Telegram says “not authorized”</h3>
      <p>Only chats on your list are obeyed. Send <code>/link &lt;code&gt;</code> with the code from the Telegram page in Settings, and it is yours.</p>
      <h3>A command for the PC is refused</h3>
      <p>Turn on “This computer, from Telegram”, and the ability itself. Shell and apps also need the exact command or name on their list. <code>/pc</code> shows what is on.</p>
      <h3>Still stuck?</h3>
      <p>
        Ask in the <a href={TELEGRAM_BETA} target="_blank" rel="noreferrer">beta group on Telegram</a>, write to{" "}
        <a href="mailto:support@merrymen.dev">support@merrymen.dev</a>, or open an issue on{" "}
        <a href={GITHUB} target="_blank" rel="noreferrer">GitHub</a>. Say which system you use and what{" "}
        <code>merrymen doctor</code> prints.
      </p>
      <p>
        You can share what <code>merrymen doctor</code> prints: it says <em>whether</em> a key is there, never
        the key itself. It does show where things are installed, and that has your user name in it. Your{" "}
        <strong>bot token, private key and permission</strong> are another matter. Nobody who helps you needs
        them, and the beta group is a room with strangers in it. If you take a picture of your settings, look
        at what stands in the fields first.
      </p>

      {/* ── faq ── */}
      <h2 id="faq">Questions</h2>
      {/*
        This answer used to say renewing costs "zero gas and zero fees". It does
        not: a renewal first revokes the old permission ON-CHAIN, which is a
        transaction, and the permission page, the attention items and the Telegram
        prompt all say so. Monthly permissions make that fee a monthly event
        instead of a weekly one, a real saving, which the old copy hid.
      */}
      <h3>My agent&apos;s permission ran out. Do I pay to renew it? Do I have to set it up again?</h3>
      <p>
        <strong>A small network fee, and no.</strong> The permission runs for the number of days you chose
        when you signed it, <strong>30 at first</strong>, and then the agent stops trading until you renew.
        Renewing is <strong>one signature</strong> on the <code>/grant</code> page, and a{" "}
        <strong>small network fee</strong> in ETH that ends the old permission on the chain before the new one
        is signed. Your wallet, your money and your history stay exactly where they are. From three days
        before the end, the <code>/grant</code> page and your agent on Telegram remind you. On that page, and
        on the Perps page, an agent with a shorter permission can go to monthly with one press when you renew.
      </p>
      <h3>Does the end date also count for practice?</h3>
      <p>
        Yes, for practice and for real money alike. It makes sure that an agent you forgot doesn&apos;t run
        forever, and it is held twice: the worker stops the agent, and on the chain the account contract
        refuses the old key whatever the worker does. Renewing is the same either way: one signature, and the
        network fee that ends the old permission.
      </p>
      <h3>Is there an easier way? An app for the desktop?</h3>
      <p>
        Yes. The easiest is not to install anything: <a href="https://app.merrymen.dev/create">meet your
        agent</a> in the hosted app. On your own machine, the <a href="#install">installer in one line</a>{" "}
        looks after Node, installs merrymen, and <code>merrymen start</code> opens the app in your browser.
        You never have to write code.{" "}
        {windows ? (
          <>There is also a <a href={windows.url}>Windows desktop app</a>, with no terminal at all.</>
        ) : (
          <>There is a Windows desktop app too, but its last build signs an older, looser permission, so we
          don&apos;t offer it.</>
        )}{" "}
        It is the same merrymen either way. Your owner key stays yours: our server only ever holds a key with
        limits that you can take back.
      </p>
      <p>
        To keep it running after you log out or restart, use <code>merrymen service install</code>.{" "}
        <strong>It can&apos;t run while the computer is off.</strong> Nothing does, except a machine that stays
        on.
      </p>
    </Page>
  );
}
