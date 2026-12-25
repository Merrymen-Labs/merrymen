# The logic behind the old screens

For whoever draws the new ones. Each hook is the working half of an old screen, moved here word for word, and the old screen still runs on it. You call the hook and draw. What the server answers is in `SERVER.md`.

## Talk, create, sign-in

**For all of them**

- One file per hook, named after it: `import { useTalk } from "@/world/logic/useTalk"`. You get one flat object with the old names. Take what you need. Do not fetch, sign or save a second time what the hook already does.
- The state lives in the component that calls the hook and goes when that component goes. Call it in the place, above anything that animates. Never give that component a `key` that changes with a step, a tab or a sheet.
- `phase` is today's order of checks. Draw the picture it names; do not ask the parts again in an order of your own.
- `null` is "not read" or "nobody said". It is never zero, none or off.
- `error` is a sentence ready to show, in a `role="alert"`. Empty or null means none.
- Words in quotes are today's. Yours may be shorter, but must say the same thing at the same moment: what stands before a press here stands before that press there. Nobody is "he" on the new screens: use the name, or "I".
- "Off while `busy`" means a real `disabled`.
- Each file exports the type of what it returns (`Talk`, `Create`, …), so the whole object can be handed down.

| You draw | You need |
|---|---|
| the talk and its writing line | [`useTalk`](#usetalk-the-talk) |
| a Yes card anywhere: talk, coin, row, Sell | [`confirmWith`](#confirmwithchat-the-yes-card) |
| signing in | [`usePrivySignIn`, `useWalletSignIn`](#useprivysignin-and-usewalletsignin-signing-in) |
| signing out | [`useSignOut`](#usesignout-signing-out) |
| a first agent | [`useCreate`](#usecreate-a-first-agent) |
| the address money goes to | [`fundingNotices`](#fundingnoticesaccount-around-the-address) |
| how much risk | [`useRiskLevel`](#userisklevel-how-much-risk) |
| "tell your agent how to work" | [`useTellHim`](#usetellhim-change-settings-in-your-own-words) |
| coins the agent asks for | [`useProposals`](#useproposals-coins-the-agent-asks-for) |
| Telegram and its next step | [`useTelegramSetup`, `useTurnOnTelegram`](#usetelegramsetup-and-useturnontelegram-telegrams-next-step) |
| a name, a picture, the picture of a sale | [`useName`](#usename-an-agent-without-a-name-of-its-own), [`useAgentImage`](#useagentimage-a-picture-for-the-agent), [`usePnlCard`](#usepnlcard-the-picture-of-a-sale) |
| the tour | [`useTour`](#usetour-the-short-tour) |

---

### `confirmWith(chat)`: the Yes card

One component for every card. No React inside, so call it on each drawing. `chat` is the one `ChatController` out of `useShell`; there is never a second one.

| Returns | Type | What it is |
|---|---|---|
| `confirm` | `() => Promise<void>` | Does what `chat.proposal` asks, once. A second press while it runs does nothing, from whichever screen it comes |
| `placeOrder` | `(on: ConfirmScope, payload, words: (duplicate: boolean) => string) => Promise<void>` | The only way an order leaves. `confirm` uses it; a drawing never calls it |
| `orderLost` | `(on: ConfirmScope) => Promise<void>` | What is said when an order's answer never came. `placeOrder` uses it |

**The card, always in this order**

1. The question is `chat.proposal`: `{ id, args }` or null. The agent puts it there. A coin, a row or Sell may put its own: `chat.setProposal({ id: "buy", args: { symbol, usdgAmount } })`, or `"sell"`. Which ids exist and what each may carry is in `lib/chat-commands.ts`. The amount is always the person's own.
2. Draw the card only when `commandFor(chat.proposal.id)` knows the id and no recovery hold is on (`pausedRecovery(mine.recovery)` is null).
3. Its sentence is `commandFor(id)!.say(args)`, whole, above the buttons, before any press. It is ours, from the registry. Never draw the agent's own words as the question. `weighty` on the command asks for the heavier card.
4. Two buttons, both off while `chat.confirming`. Yes: "Take me there" when the command's `via` is `"navigate"`, else "Yes, do it", and "Doing it…" while it runs. No: "Not now", which is `chat.setProposal(null)`.
5. `confirm` runs from a person's press on that button and from nothing else: no effect, no timer, no end of an animation, no voice, no key held down.
6. Do not take the card away on the press. The controller clears it when there is an answer. It stays when nothing was sent or the order was refused, so that asking again is one tap. The next message clears it too.

**What is true when.** "Placed" is said when the order exists, not when it is filled. How it ended comes later as a line of its own with a receipt (`lineFacts` below). On the press no coin lands, no figure changes and nobody cheers. An answer that got lost is said as unknown, and the card goes. The controller belongs to the app and follows the order even when the talk is closed. "Take me there" is a full page load, on purpose.

---

### `useTalk(…)`: the talk

Call it only when there is an agent and their book was read. It takes one object:

| Takes | Type | Where today's app gets it |
|---|---|---|
| `mine` | `LiveMine` | `mine` of `useShell`, never null here |
| `tokens` | `LiveToken[]` | `live.tokens` |
| `perTrade`, `perDay` | `number \| null` | the two limits of their permission, `useShell` |
| `stopped` | `boolean` | `useShell` |
| `chat` | `ChatController` | `useShell` |
| `liveBlocker?` | `string \| null` | `account?.status.liveBlocker` |
| `staleBlocker?` | `boolean` | `blockerPredatesGrant` of `useShell` |
| `energy?` | `EnergyStatus \| null` | `recovery ? null : account?.status.energy` |
| `chainId?` | `number \| null` | `account?.status.grant?.chainId ?? null` |
| `followTradeLinks?` | `boolean` | true only for the talk that owns `/agent#trades`; a floating one leaves it out |
| `routePath?` | `string` | `pathname`, together with `followTradeLinks` |

**Returns: writing**

| Name | Type | What it is |
|---|---|---|
| `ask`, `setAsk` | `string`, setter | What stands in the writing line. The controller keeps it, so it outlives a closed talk |
| `input` | ref to a `textarea` | Goes on the writing line; it grows with the words up to 120 px |
| `onComposerSubmit`, `onComposerKeyDown` | handlers | For the form and the textarea. Enter sends, Shift+Enter is a new line, a word still being composed (Japanese, Chinese) is not sent |
| `send` | `(question: string) => Promise<void>` | Sends any sentence. Does nothing while a reply is on its way. The cursor comes back only where there is a mouse |
| `chips` | `() => { label, message }[]` | What to ask next: draw `label`, call `send(message)`. Only while `!chat.sending && !pending`. A chip is a message, never an order |
| `askForEnergy` | `() => void` | Writes "Get your $MERRYMEN" into the line and does no more: the person still sends it, and the buy still needs its card |
| `retryOf` | `(id: string) => (() => void) \| undefined` | Asks a failed line's question again. Draw it when `m.failed && m.retry` and it is not undefined |
| `context` | `ChatContext` | What the agent is told about itself. For `chat.send` and `chat.retry`, if you call those yourself |

**Returns: the thread** (the lines are `chat.messages`, the reply growing now is `chat.streaming`)

| Name | Type | What it is |
|---|---|---|
| `viewport` | ref to the scrolling element | Keeps the newest line in sight unless the reader scrolled away |
| `onConversationScroll` | `() => void` | Its `onScroll` |
| `away`, `scrollLatest` | `boolean`, `() => void` | The reader is up in the past: offer "Latest message" |
| `follow`, `setAway` | ref, setter | The hook's own marks; leave them alone |

**Returns: the card.** `pending`, `setPending`, `running`, `confirm`, `placeOrder`, `orderLost` are `chat.proposal`, `chat.setProposal`, `chat.confirming` and the three of `confirmWith`. Rules above.

**Returns: their book** (today a dialog over the talk)

| Name | Type | What it is |
|---|---|---|
| `expanded`, `setExpanded`, `togglePortfolio`, `closePortfolio` | `boolean`, setter, `() => void` twice | Is the book open. `closePortfolio` also takes `#trades` off the address |
| `view`, `setView`, `showTrades` | `"positions" \| "trades"`, setter, `() => void` | Which page; `showTrades` opens the book at the trades |
| `portfolio`, `portfolioSummary` | refs to a `<dialog>` and to the button that opens it | Only if you draw a `<dialog>`. Left empty, nothing breaks |
| `onPortfolioClose`, `onPortfolioCancel` | handlers | The dialog's `onClose` and `onCancel` |
| `linkedPortfolio`, `portfolioMounted`, `portfolioOpener` | refs | The hook's own marks; leave them alone |
| `positions` | rows of `positionsOf(mine)` | What they hold |
| `trades`, `latest`, `latestToken` | `Thesis[]`, its first, its coin or undefined | Buys and sells, newest first. `latest` is undefined when there are none, though its type does not say so. **Refused ones are among them:** say `badgeOf(latest).label`, never "bought" |
| `change` | `number \| null` | Today's change in percent; null is "not available" |

**Returns: what stands in the way.** One note at a time where it says so, in today's order:

| Draw it when | What it says |
|---|---|
| `renewal` | Their pass ran out: `renewal.headline`, button `renewal.action.label`, to the signing page |
| `blocked && !blockerIsStale && !recovery && !renewal` | `blocked.say`. Red only if `blocked.fault`. "Fix it, sign again" only if `blocked.resign`. "Start live trading" only if `liveBlocker === "live-not-enabled"` |
| `silence` | A quiet line since when nothing was heard. Nothing to press |
| `!recovery && displayedAutonomy.expiresSoon` | The pass ends soon: its `label`, and that renewing means revoking the old permission, which costs network fees |
| `recovery` | The recovery notice (`RecoveryNotice` today). No Yes card, no blocker, no proposals while it lasts; figures are "last recorded" |
| `circleLocked` | This strategy opens nothing new until enough $MERRYMEN is held. `tier.why === "unreadable"`: say we could not read it. `remedies` says which ways to top up are real |
| `!circleLocked` and `energyNow.kind !== "none"` | The energy note, from `energyNow` and `remedies` |
| `!recovery && !blocked && !circleLocked && notice` | `notice.message` |

| Name | Type |
|---|---|
| `recovery` | `FleetRecoveryView \| null` |
| `displayedAutonomy`, `renewal` | `Autonomy`, `Autonomy \| null` |
| `blocked`, `blockerIsStale` | the advice or null, `boolean` |
| `silence`, `notice` | `string \| null`, the feed's note or null |
| `tier`, `circleLocked` | `TierView \| null` (null until read), `boolean` |
| `energyNow`, `remedies` | `EnergyView`, `EnergyRemedies` |
| `notTrading` | `boolean`: not trading right now, whatever the reason. The one answer for the whole screen |

Also exported: `lineFacts(m)` gives `{ receipt, trade }` for a line, with the receipt's own figure on the trade; `eventFacts(m)` gives `{ parts, side }` for a line whose `role` is `"event"`.

**Keep to this**

1. `viewport` and `input` must be on elements in the very first drawing and stay the same elements: the hook looks for them once. Hide the thread if you must, do not take it out and put it back.
2. The body may be thinking or answering only from `chat.sending ? (chat.streaming ? "replying" : "thinking") : "idle"`.
3. The thread is a `role="log"`; the dots while waiting have a label ("… is typing").
4. The signing page is a full page load: `window.location.href = resignHref`, from `useShell`.

---

### `usePrivySignIn` and `useWalletSignIn`: signing in

Which one is decided when the app is built: `privyEnabled()` from `lib/privy-client`. True: `usePrivySignIn`, email and X. False: `useWalletSignIn`, a wallet in this browser. Write two components and pick between them, as `SignIn` in `HostedControls.tsx` does; `usePrivySignIn` breaks where Privy's provider is missing.

Both take `onDone: () => void`. Yours must call `announceSignedIn()` (`lib/resign-anchor`) first and then do its own work: pages opened signed out reload on it.

**`useWalletSignIn({ onDone })`** returns `busy: boolean`, `error: string`, `signIn: () => Promise<void>`. One button, off while `busy`. Say beside it that the wallet will be asked to sign a sentence, and that this is no payment.

**`usePrivySignIn({ onDone, directX = false })`**. `directX: true` skips Privy's own window for X and is for the Android app.

| Returns | Type | What it is |
|---|---|---|
| `start` | `"loading" \| "stuck" \| "ready"` | Privy's own start. Ask this first |
| `startError`, `slowStart` | `Error \| null`, `boolean` | Why it is stuck: a reason (say it with the exported `startReason(startError)`), or 15 seconds without an answer |
| `restarting`, `tryAgain`, `resetSignIn` | `boolean`, `() => void` twice | The two ways out of "stuck". Both reload the page |
| `phase` | `"idle" \| "authorising" \| "provisioning" \| "proving" \| "done" \| "error" \| "resetting"` | Where the sign-in stands |
| `choosing` | `boolean` | Signed out and free to choose: draw the two buttons |
| `signInWithEmail`, `signInWithX` | `() => void` | Those two |
| `label`, `waiting`, `continueSignIn` | `string`, `boolean`, `() => void` | Not choosing: one button, its words, off while `waiting`, its press |
| `error` | `string` | What went wrong |
| `canStartOver`, `startOver` | truthy or not, `() => Promise<void>` | "Start over": signs out of Privy so another account can be used. Off while `phase === "resetting"` |
| `ready`, `authenticated` | `boolean` | Privy's own two facts; `start` and `choosing` already use them |

**The order of drawing**

1. `start === "loading"`: a button that is off, "Loading…".
2. `start === "stuck"`: the reason, that an extension or a network filter may be in the way, "Try again" and "Reset sign-in" (both off while `restarting`), and before that second press: "Reset signs this browser out of the sign-in service only. Your agents and their saved keys stay." Never tell anybody to clear the site's data: saved keys live there.
3. `choosing`: "Continue with email", "Continue with X", and "Use the same email or X account when you return."
4. Otherwise the one button.
5. Under it, as a polite status: authorising, "Complete verification in the sign-in dialog to continue."; provisioning, "Connecting your account's wallet. If you're new, Merrymen creates it once."; proving, "Approve the sign-in signature if prompted. It proves you own this account and does not allow trading." This last sentence must be on the screen while `phase === "proving"`.
6. `error`, then "Start over" while `canStartOver`.

**Must stay mounted** from the first press until `onDone`: while Privy's window is open, and again when the browser comes back from X. Taking it away cancels the attempt. So no sheet that closes on a tap outside, and no fade that removes it.

---

### `useSignOut`: signing out

`useSignOut({ after, onStart, onError })` returns `busy: boolean` and `signOut: () => void`.

- It ends both sessions, Privy's first and then the server's. That order is the point; never call `/api/auth/logout` yourself.
- `after()` runs when it is over. `onStart?()` runs on the press.
- `onError?(message)`: pass it wherever somebody signs out **in order to use another account**. Then a sign-out that did not finish is told, and `after` does not run. Without it `after` runs either way.
- The button is off while `busy` ("Signing out…"). Show the signed-in address beside it. It stays mounted until `after` or `onError` was called.

`useSignOutWithPrivy` and `useSignOutServerOnly` are the two halves. `useSignOut` is the right one for this build, picked once; use that.

---

### `useCreate`: a first agent

The longest of them, and the one that signs. It takes one object:

| Takes | Type | What it is |
|---|---|---|
| `account` | `AccountState \| null` | `account` of `useShell`; the type is in `terminal/account-state` |
| `accountFailed?` | `boolean` | the account could not be read |
| `assistantProposalId?` | `string` | a setup an assistant prepared (`/connect/setup`). Left out: the address `?proposal=` is read |
| `onRefresh` | `() => void` | read the account again (`refreshAccount`) |
| `onBack` | `() => void` | back from the first step |
| `onDone` | `() => void` | to the agent |

**Phases.** Until `phase === "ready"` there are no steps.

| `phase` | Draw | Offer |
|---|---|---|
| `"loading"` | the account is being read | nothing |
| `"failed"` | "We couldn't load your account. It will retry on its own." | try again (`onRefresh`) |
| `"signed-out"` | dressing room first, then the sign-in; the look is kept in this browser | the sign-in |
| `"declined"` | "No wallet was created and no settings changed." | back to the assistant, `/connect/apps` |
| `"exists"` | "Your agent is already set up." Its permission is not in this browser. One made here comes back as `"ready"` with `grant` set, at `"fund"`, or at `"backup"` while its key was not confirmed as saved | open the agent, `/grant` |
| `"resume"` | "This account already has a wallet": finish there before anything new | `/grant#resign` |
| `"no-signer"` | "New mainnet agents require a Privy wallet so their owner key is not stored in this browser." | the sign-in again and try again where `privyEnabled()`; else say that it is not switched on here. `/grant` |
| `"checking"` | what is being read is in `reading`: `"saved-wallet"`, `"setup"`, `"assistant-setup"` | nothing |
| `"check-failed"` | "Couldn't check your saved wallet." Restore access to browser storage first | `/grant#resign`, try again |
| `"invalid"` | `reviewedSetup?.error`, or "This setup link is invalid." | a fresh link from the same chat, or `/create` |
| `"ready"` | the steps | |

`blockedReview` is an assistant's setup that waits for a yes or no while something else is in the way. Draw it under the picture of the phase whenever it is not null: `{ kind: "review", setup }` with "Decline setup" (`declineSetup`, off while `busy`), `{ kind: "error", message }`, or `{ kind: "loading" }`.

**Steps.** `step` (`CreateStep`) is one of `"quick"`, `"agent"`, `"market"`, `"limits"`, `"backup"`, `"fund"`. `steps: string[]` is the path of this agent (it changes with the strategy) and `index` the place on it; `"quick"` is not on it.

| Returns | Type | What it is |
|---|---|---|
| `step`, `setStep`, `steps`, `index` | see above | `setStep` only through the buttons below |
| `back` | `() => void` | One step back. Off while `busy` and in `"backup"`. Not drawn where `assistantProposalId` is given |
| `t` | the catalogue | For `t("mode.…")` below |
| `name`, `setName` | `string`, setter | At most 24 letters |
| `strategy`, `setStrategy` | `string`, setter | One of the exported `STRATEGIES` (`{ id, name, description, circle? }`; `EXAMPLES[id]` is a longer line). `circle` ones run only while $MERRYMEN is held: mark them |
| `circleShort`, `tokensStayBehind`, `energyShort` | truthy or not | See step "agent" |
| `tier` | `TierView \| null` | The figures for those three lines |
| `assetMode`, `setAssetMode` | `"all" \| "stocks" \| "crypto"`, setter | |
| `basket`, `setBasket`, `toggleBasket(symbol)` | `string[]`, setter, function | What they may buy |
| `newCoin`, `setNewCoin`, `addCoin`, `coinError`, `wizardTokens` | the three fields, setter, `() => void`, `string`, `CustomToken[]` | A coin by its address |
| `trade`, `setTrade`, `day`, `setDay` | `string`, setters | The two limits as typed: for one buy, which the account contract checks, and for a day, which Merrymen's software counts. Hand the text on as it is: comma and point are both understood |
| `paper`, `setPaper` | `boolean`, setter | Practice, or real money |
| `ack`, `setAck` | `boolean`, setter | "I understand" for real money |
| `privyOwner` | the signer or null | Null: nothing can be signed yet |
| `startPractising`, `goLive`, `createAsChosen` | `() => void` | The three buttons that create. Each asks for a signature |
| `createLabel` | `string` | The words of the last one |
| `customise`, `submitAgent(event)`, `toLimits` | functions | To the longer path, and on from "agent" and "market" |
| `grant`, `armed` | `Grant \| null`, `boolean` | The signed permission, and whether the service has it |
| `backupAck`, `setBackupAck`, `reveal`, `setReveal`, `confirmPrivyBackup(grant)`, `confirmKeyBackup(grant)` | | See step "backup" |
| `retryActivation` | `() => Promise<void>` | See step "fund" |
| `openAgent`, `copyStatusPrompt`, `copied` | `() => void` twice, `boolean` | To the agent; the sentence for the assistant, `STATUS_PROMPT` |
| `busy` | `boolean` | Something is being signed, saved or sent |
| `status`, `error`, `setError` | `string` twice, setter | What is happening, as a `role="status"`; what went wrong. If `isWallTooWide(error)` add a link to `/settings` |
| `phase`, `reading`, `blockedReview`, `reviewedSetup`, `declineSetup`, `declined`, `setupRequest`, `recovery` | | The table of phases. The last three are what it was worked out from; you will not need them |

**An assistant's setup** is `reviewedSetup?.setup`. While there is no `grant` yet, it stands above the steps and before any button that signs: who prepared it (`requestedBy`), `name`, the strategy with its sentence, markets and `basket`, each of `riskSettings` as `RISK_LABELS[key]` and `riskFigure(key, value)`, and when it expires (`expiresAt`, in seconds).

There is no `create` to call: a click would hand it the event as its first argument, and that argument decides between practice and real money.

**Before which press which words must stand**

1. *Quick step.* Before "Start practising" and before "Go live": what the agent does, and the limits in words, never typed by hand: for one buy and for a day out of `trade` and `day`, and out of `INITIAL_CAPS` the fall at which buying stops, how long the pass lasts, that renewing it takes a new signature and a small network fee in ETH. One tap away, all of them exactly: planned entries $2.50; the Trencher vault's $5 per buy and $25 in 24 hours; the trading limits; `INITIAL_RENEWAL`; Robinhood Chain. And "Approve the wallet prompts to finish. Your signing wallet keeps ownership; keep access to your sign-in account."
2. `goLive` **is** the consent to real money. Beside its button, before the press: that it gives permission for real-money trades, that money must be in the account and Merrymen must have opened real trading for them, that every entry needs an AI review and must pass the limits, and that memecoins can lose all their value. It is a second button, never the first and never the same one with a switch.
3. Both are off while `busy` and while the exported vault address is missing (`TRENCHER_FACTORY` is empty: say that this strategy is not set up on this installation and offer `customise`).
   Both sign whatever `name`, `strategy`, `basket`, `trade` and `day` hold. So make the words above them from those same values. Today's words are about Trencher, and today nobody can come back to this step with another strategy chosen.
4. *Agent.* Under the strategies, when truthy and before the step is left: `circleShort`, this one will not run yet, with `tier.holderTokens` and `tier.needTokens` (`tier.why === "unreadable"`: we could not read it); `tokensStayBehind`, the $MERRYMEN in the current agent's account stays there; `energyShort`, below full energy they run on about a tenth of a day's AI reviews and new trades, and exits and the owner's own orders are never limited.
5. *Market.* Continue (`toLimits`) is off while `basket` is empty; say why. A coin added here is covered by the first signature; one added later needs a second.
6. *Limits.* Both amounts, `INITIAL_RENEWAL`, the drawdown limit, the operations per day and the network stand above the button. Practice: `t("mode.paperNote")`. Real money: `t("mode.liveNote")` and a box to tick, `t("mode.ack")`, bound to `ack`. The button (`createAsChosen`, words `createLabel`) is off while `busy` or while `privyOwner` is null. An assistant's setup that still waits also has "Decline setup" here.
7. *Backup.* The hook goes there by itself only when this browser holds the key. It is shown only after a press (`reveal`); then a box to tick, "I saved my recovery key somewhere safe", then `confirmKeyBackup(grant)`. An account made with email or X (`isPrivyOwned(grant)`, `lib/session`) has no key to show and goes straight to `"fund"`. To ask it first all the same, call `setStep("backup")` there: the box says "if I lose access to my sign-in account, merrymen cannot recover these funds for me", then `confirmPrivyBackup(grant)`, which goes on to `"fund"`. Whether that was ticked before stands in `localStorage` as `merrymen.backup.<account in small letters>`, `"1"`. Both buttons are off until `backupAck`, and the tab asks before it closes on this step. Never write the key into a log, an address or a picture.
8. *Fund.* `armed` false: "One last connection." The wallet is saved; `retryActivation` confirms it with a fresh account signature; wallet, permission and limits stay the same. `armed` true: "Your wallet is connected." Never "running" or "trading": only the worker's own report says that. For real money the first button is "Add trading funds" (`onFund(grant)` in `terminal/App.tsx`: it notes that the agent is there and opens the address), then `openAgent`. For Trencher: AI reviews and pools that qualify are needed before it buys.

**The new first visit on this hook, step by step**

| Step | From here |
|---|---|
| Meet | `name`, `setName`. The hook forgets the name when X reloads the page: keep your own copy and hand it back with `setName` |
| Connect | `phase === "signed-out"`. After the sign-in: `invalidateOwnerView` from `useShell` |
| The account decides | the table of phases |
| One number | `setTrade("10")`, `setDay("50")`. They start out filled with just that, so "nothing chosen yet" is yours to know. Read what was typed with `parseAmount(text, CAP_FIELD)` from `lib/parse-amount`, as the hook does, and say its refusal here. Write the day with `(5 * value).toFixed(2)`: `String(5 * 2.01)` is "10.049999999999999", and that is refused |
| One yes | `goLive`, in a press of its own. It signs what the hook held when the screen was last drawn: a number, name or strategy set in that same press is **not** in it |
| Hoops | `status`, next table |
| Signed, not stored | `grant && !armed && !busy`: `retryActivation`. Same permission, same wallet, but it asks for one new signature that proves the account again |
| The key | 7 above |
| Money | `onFund(grant)`, 8 above |

What `status` says on the way, and so which hoop is really passed. Say it in your own words; other sentences in between (a contract is being checked) pass no hoop.

| `status` begins with | True from here on |
|---|---|
| "" while `busy` | nothing yet: account and saved wallets are read again |
| "deriving your smart account" | the answers are saved: name, strategy, markets, real money or practice. **Not the two limits:** they travel with the permission |
| "sealing the permission grant" | the permission is written, and its signature is asked for next |
| "linking this wallet to your account" | it is signed, and a second signature is asked for |
| "handing the grant to the worker" | both are signed, this browser has kept its copy, and it is on its way |
| (`grant` is set) `armed` true | stored. Only now has the arrow landed |
| (`grant` is set) `armed` false | signed and kept here, not stored |

When it goes wrong before that, `grant` stays null and `error` says why. Show that sentence and add nothing of your own, least of all "nothing was signed": that is true only where the sentence says it, and the answers may be saved already.

**Must stay mounted** from the first step to the last, in the place, never keyed by `step`, never inside a sheet that can leave. (`/connect/setup` keys it by the setup and the account. That is right.) While `busy`, and in `"backup"`, the place is not left without a question. The steps may animate; the component that holds the hook may not go with them.

---

### `fundingNotices(account)`: around the address

What has to be said around the address money goes to. No state: call it on each drawing. `account: AccountState`.

| Returns | Type | What it is |
|---|---|---|
| `first` | `{ kind: "recovery", recovery, funds } \| { kind: "blocker", say } \| null` | Stands **above** the address: money would not help, or not yet |
| `after` | `{ kind: "blocker", say } \| null` | Stands **right below** the address: exactly what is missing |
| `energy` | what `energyFunding` returns, or null | Below that |
| `held` | `FleetRecoveryView \| null` | A recovery hold is on. Then no "more ways to add money" (`GloamFunding`) |
| `advice` | the advice or null | What `first` and `after` were made from |

Order, top to bottom: `first`, the address with its copy button and the network warning (`DepositWays`), `after`, `energy`, more ways. The address itself is always there when `account.status.grant` is, whatever the notes say. Without a grant there is no address: offer `/grant`.

`energyFunding({ energy, chainId, liveHeld })` gives null (say nothing) or `{ view, remedies, full, standing, route }`. The line is: "Energy: {standing}. Full strength needs {full} $MERRYMEN between your wallet and this account." If `view.spent`, say that today's is spent and is back at 00:00 UTC. Say what is slower below full (about a tenth of a day's AI reviews and new trades) and what never is (stop-losses, take-profits, the owner's own orders). Then `route`, and that nothing has to change: it carries on at this pace. Never a price, a gain or a percentage beside it.

`ownerKeyHere(account): string` is the owner key this browser holds for this very account, or "". Read it once, as the panel for taking money out opens: `useState(() => ownerKeyHere(account))`. Hand it to the form that takes money out and to nothing else.

---

### `useRiskLevel`: how much risk

`useRiskLevel({ onDone: () => void })`.

| Returns | Type | What it is |
|---|---|---|
| `current` | `RiskLevel \| null` | The level the settings match. **Null claims nothing:** set by hand, not read yet, or not readable. Draw no level as chosen, never the nearest one |
| `choose` | `(level: RiskLevel) => Promise<void>` | Writes the six settings of `RISK_PROFILES[level]`. The press is the change; there is no Save |
| `busy` | `RiskLevel \| null` | The one being saved. All of them are off while it is not null |
| `saved`, `error` | `RiskLevel \| null`, `string` | Say "saved" only from `saved` |

Beside the choice, before the press: it changes how they trade, not the two limits of their permission. The account contract checks the size of each buy, Merrymen's software counts the day, and only a new signature changes either.

---

### `useTellHim`: change settings in your own words

Mount it only when the saved settings have been read. It takes one object, `SettingsProposalProps`:

| Takes | Type | What it is |
|---|---|---|
| `values`, `defaults` | records | From `GET /api/settings`, as they came |
| `owner` | `string \| null` | The account the page was loaded for. It goes along with the save, so the server refuses somebody else's |
| `symbols` | `readonly string[]` | Names a basket may hold |
| `hosted` | `boolean` | |
| `liveHold?` | `LiveHold` | What Merrymen itself holds back, for the first line |
| `fomo?` | `boolean \| null` | Null while not known: the link then waits |
| `onApplied` | `() => void` | Read the settings again |

| Returns | Type | What it is |
|---|---|---|
| `glance` | `string[]` | What they do today, in five lines. The exported `glanceLines(values, hold)` makes the same without the hook |
| `text`, `setText`, `submit`, `understand` | `string`, setter, the form's `onSubmit`, `() => void` | The writing line. The exported `EXAMPLES` are for chips: a chip fills the line, no more. Off while it is empty |
| `nothing` | `boolean` | Nothing was understood: say so |
| `proposed` | `boolean` | There is something to decide: draw the card |
| `rows` | proposal rows | Each change: `label`, `beforeText`, `afterText`, `risk`, `after` |
| `refused` | refused rows | What was left out: `phrase` and `reason`. Always drawn |
| `fromLink` | `boolean` | It came by a link, not from this line |
| `approve`, `dismiss` | `() => Promise<void>`, `() => void` | Yes to all rows, or no |
| `status` | `"idle" \| "applying" \| "applied"` | Approve is off while "applying" |
| `saved`, `applied` | `boolean`, `string[]` | Only `saved` may say "Saved", with `applied` |
| `error` | `string \| null` | Nothing was saved, and why |
| `current`, `proposal` | records | What the rest was made from |

**Before Approve:** every row with old and new value, its warning `riskWarning(row.risk, row.after)` (from `@merrymen/core`) in the same row whenever there is one, and `refused`. If `fromLink`: "Check each one before approving. Anyone can make a link like this, and nothing changes until you tap Approve." Approve is drawn only when `rows.length > 0`; it is one press for all rows, so all of them are on the screen, none folded away.

The hook reads `?propose=…` once, as it is mounted. So the page that link opens (`/settings`) must mount it at once, not behind a closed row.

---

### `useProposals`: coins the agent asks for

Takes nothing. Mount it once.

| Returns | Type | What it is |
|---|---|---|
| `phase` | `"nothing" \| "folded" \| "open"` | "nothing": draw nothing, also not an error |
| `proposals` | `Proposal[]` | Each coin: `token`, `symbol`, `reason`, `conviction` (1 to 5), `fdvUsd`, `volume24hUsd`, `buyers24h`, `onCurve`, `watched`. Null figures are a dash |
| `approve`, `addAll` | `(p: Proposal) => Promise<void>`, `() => Promise<void>` | Put one, or all that are left, on the list and in the basket |
| `adding` | `string \| null` | The coin being added, or `"all"`. Every add button is off while it is not null |
| `added` | `Set<string>` | Added in this view, by address |
| `left`, `canAddAll` | `Proposal[]`, `boolean` | What is left; whether "add all" is offered |
| `covered` | `number` | How many coins **today's** permission covers. 0: leave the figure out |
| `unfold`, `foldAway` | `() => void` | Folded, never closed for good: it comes back when they find another |
| `error` | `string` | |

- Adding signs nothing and makes nothing tradable. Beside every added coin: "not tradable yet, your permission still has to cover it."
- When `added.size > 0`, before the button that leads to signing: renewing revokes the old permission on the chain, costs network fees, and covers **every coin in the settings**, not only these (today it covers `covered`).
- That button leads to the one place that signs (`/grant#resign`, a full page load). Nothing here signs.
- `onCurve` coins say so with the coin: there is no pool yet, so holding is allowed but a normal swap has nowhere to go.
- Folded, one line stays: how many coins, and how many wait for a signature.
- Not drawn while a recovery hold is on.

---

### `useTelegramSetup` and `useTurnOnTelegram`: Telegram's next step

`useTelegramSetup({ hasAgent: boolean, recovery?: FleetRecoveryView | null, agentDown?: AgentDown | null })`. `recovery` is `mine.recovery`, `agentDown` comes out of `useShell`. One for the whole place; it asks the server again by itself while a step waits for somebody else (every 4 seconds, for 15 minutes at most, and when the tab is looked at again).

| Returns | Type | What it is |
|---|---|---|
| `phase` | `"nothing" \| "paused" \| "usual"` | No agent; a recovery hold; everything else |
| `row` | `TelegramRow` | Where Telegram stands: the table below |
| `held` | `string \| null` | Their trading is held, and why. Said first, whatever `row` says |
| `createFor`, `hasBot`, `creating`, `setCreating`, `reread` | `string \| null`, `boolean` twice, setter, `() => Promise<void>` | For the box that makes a bot: below |
| `owner`, `ownerRead`, `refreshTg` | `string \| null`, `boolean`, `() => Promise<boolean>` | For `useTurnOnTelegram` |
| `savedUnlinked`, `bot`, `recovering` | `string \| null`, `{ label, detail }`, `FleetRecoveryView \| null` | For "paused" |
| `trencher` | `TrencherRow` | How the Trencher strategy is set. A reading of the settings, not of what is happening |
| `tg`, `settings`, `waiting` | | What the rest was made from |

**"usual", by `row.kind`.** The words are in the catalogue as `strip.tg.…`.

| `row.kind` | Say | Offer |
|---|---|---|
| `"unread"` | "checking…". Never "not connected" | nothing |
| `createFor` is not null (whatever the kind) | not set up, or starting up | **the box that makes a bot** |
| `"no-token"` | not set up | `/settings#telegram` |
| `"off"` | saved, switched off | "Turn on Telegram", only when `ownerRead` |
| `"unverified"` | Telegram has not confirmed the bot | `/settings#telegram` |
| `"elsewhere"` | another agent has this bot. **No code** | `/settings#telegram` |
| `"unlinked"`, no `linkCode`, `agentDown` set | saved, and what it waits for: `t(downWhy(agentDown), { bot })`. Promise no next try | `/grant#resign` only when `"expired"` |
| `"unlinked"`, no `linkCode` | starting up; `row.linkPending` picks the sentence | nothing to press |
| `"unlinked"` with `linkCode` | ready | the code: below |
| `"held"` | trading is held, `row.reason` | the code if `!row.linked && row.linkCode` |
| `"not-listening"` | `row.why`: `"revoked"`, `"conflict"` or `"stale"`, with `row.lastOkAt` | a new token when revoked; the code if there is one, with "works when the bot is heard again" |
| `"linked"` | connected as @bot | `openBotHref(row.botUsername)`, a link without a code; null means no link |

**The code** is a key to this agent's chat. Draw together: the link `linkHref(row.botUsername, row.linkCode)` (null while the bot's name is not known: then only the text), the literal `/link CODE` as text that is never translated, and the warning `strip.tg.codeWarning`. Never the code without its warning, never in a picture to share, never spoken.

**The box that makes a bot** is `useTelegramCreate` (its own part of this page) with `owner={createFor}`, `hasBot`, `onActiveChange={setCreating}`, `onConnected={reread}`, `onIntentMissing={reread}`. `createFor` stays set until the box says it is done, even when the bot is already there. So: draw the box as long as `createFor` is not null, always the same one, and never let an animation or a change of `row` replace it.

**"paused":** the recovery notice first. Then the box if `createFor`; otherwise `bot.label`, with "Turn on Telegram" for `"off"` and `ownerRead`, or the sentence `strip.tg.recoveryWhy` with `savedUnlinked`, or `bot.detail`. And "Trading paused". Nothing else is offered.

**`useTurnOnTelegram({ owner, refresh })`** returns `busy: boolean`, `error: string | null`, `turnOn: () => Promise<void>`. Call it in the button's own component with `refresh={refreshTg}`. It writes that one setting. Not to be drawn before `ownerRead`.

---

### `useName`: an agent without a name of its own

`useName({ name: string, nameSource: "settings" | "ledger" | "fallback" | null, slug: string | null })`: `mine.name`, `mine.nameSource ?? null`, `mine.slug`.

| Returns | Type | What it is |
|---|---|---|
| `phase` | `"nothing" \| "saved" \| "offer"` | "nothing" is the usual answer: draw nothing at all |
| `suggestion` | `string \| null` | The name offered. Null: offer only "Choose my own" |
| `save` | `(name: string) => Promise<void>` | Press: `save(suggestion)` |
| `keepIt` | `() => void` | "Keep the name", remembered in this browser |
| `state` | `{ kind: "offer" } \| { kind: "saving" } \| { kind: "saved", name } \| { kind: "error", why }` | Off while "saving"; show `why` |
| `keep` | `boolean` | Already inside `phase` |

An offer, never something done for them. "Choose my own" goes to Settings.

---

### `useAgentImage`: a picture for the agent

`useAgentImage({ kind: "avatar" | "banner", slug: string | null })`.

| Returns | Type | What it is |
|---|---|---|
| `phase` | `"ready" \| "no-agent"` | No agent yet: say that the picture comes after |
| `input`, `pick` | ref, `onChange` | Both on one real `<input type="file">` that stays mounted; it is emptied after each upload |
| `upload`, `remove` | `(file: File) => Promise<void>`, `() => Promise<void>` | `upload` for a file dropped in |
| `shown` | `string \| null` | The picture to draw. Null: the empty place. While `busy` it is the file just chosen, not saved yet |
| `imageFailed` | `() => void` | The picture's `onError` |
| `busy`, `error` | `boolean`, `string \| null` | Input and remove are off while `busy`; `error` is the server's own sentence |
| `preview`, `failed`, `base` | | What `shown` was made from |

Say before the press that choosing a file **is** the change, and that everybody sees the picture. There is no Save, and removing is just as immediate. `accept` is PNG, JPEG and WebP.

---

### `usePnlCard`: the picture of a sale

`usePnlCard({ tradeId: number, symbol: string, onClose: () => void })`. Only for the owner's own sale that has a result.

| Returns | Type | What it is |
|---|---|---|
| `dialog` | ref to a `<dialog>` | The hook opens it itself, once, so a real `<dialog>` must be there in the very first drawing |
| `titleId`, `noteId`, `onCancel` | `string` twice, handler | Its `aria-labelledby`, `aria-describedby`, `onCancel` |
| `state` | `{ kind: "loading" } \| { kind: "error", message } \| { kind: "image", url, blob }` | |
| `onImageLoad`, `onImageError` | `() => void` | The picture's own two events |
| `loaded` | `boolean` | Nothing may be downloaded, shared, copied or printed before this |
| `filename` | `string` | For the download link: `href={state.url} download={filename}` |
| `shareable`, `share`, `copyable`, `copy`, `print` | `boolean`, `() => void`, … | Draw Share and Copy only where they work |
| `tryAgain` | `() => void` | With `error` |
| `outcome` | `string` | What the last press came to. Its `role="status"` is there from the start, empty |

The picture lives in memory only. Do not store it, do not send it anywhere. Say with it what it shows: the realized result of this sale, in USDG, and for a part of a holding only that part. Printing needs page rules of its own: today's are in `terminal/profile.css` and work because the window hangs directly under `body`.

---

### `useTour`: the short tour

The component that calls it is keyed by the account and by nothing else: `const owner = tenant?.toLowerCase() ?? null; <Tour key={owner ?? "anonymous"} tenant={owner} … />`. Otherwise one account's place becomes another's.

| Takes | Type | What it is |
|---|---|---|
| `tenant` | `string \| null` | The signed-in address in small letters |
| `autoStart?` | `boolean` | Always pass `false`: it opens only when somebody asks |
| `onScreen` | `(screen: Screen) => void` | Go where the stop is |
| `onQuestion` | `() => void` | Put an example question in the writing line, once, never over what is there |
| `onExplore?` | `(section) => void` | |
| `layoutKey?` | `string` | Changes when phone and desktop change places |

| Returns | Type | What it is |
|---|---|---|
| `phase` | `"nothing" \| "closed" \| "open"` | Closed: draw the way back in (`replay`) |
| `replay`, `finish` | `() => void` | Open from the first stop; close and remember |
| `stop` | `{ titleKey, copyKey, target, screen, explore? }` | `t(stop.titleKey)`, `t(stop.copyKey)` |
| `position`, `sequence`, `step`, `last`, `track` | `number`, `number[]`, `number`, `boolean`, `"essentials" \| "all"` | "3 / 8" is `position + 1` and `sequence.length`; `step` is the place in `STOPS` |
| `back`, `next` | `() => void` | `back` is off at `position === 0`; `next` closes at `last` |
| `topicsOpen`, `toggleTopics`, `chooseTopic` | `boolean`, `() => void`, `(i: number) => void` | All stops, to pick from; `i` is the place in `STOPS` |
| `rootRef`, `cardRef` | refs | The dialog and the card in it |
| `spot`, `style` | box or null, style | The thing pointed at; where the card goes. `spot` null: no light, the card in the middle |
| `syncFailed`, `retrySync` | `boolean`, `() => void` | Saved in this browser, not yet on the account: say so, offer to try again |
| `goto`, `gotoTopic` | functions | Inside `back`, `next` and `chooseTopic` |

- `rootRef` goes on an element with `tabIndex={-1}`, `role="dialog"` and `aria-modal="true"`. The hook keeps the focus inside, walks Tab through real `<button>`s that are not off, and closes on Escape.
- `cardRef` goes on the card, with `style` as it is. It is hidden until it was measured, so do not animate its `visibility`, and move it only with `transform`.
- Skip is always there. The language comes first on the card.
- A stop points at a `data-tour="…"` name. If the thing is not on the screen, the card stands in the middle.
- **When the new stops come:** change `STOPS` and `ESSENTIAL_STOP_INDICES` here, only after the old drawing is gone, and raise `TOUR_VERSION` in `lib/tour-version.ts`. What is saved is a place in that list, so an old place would point at the wrong stop. The stop that prepares the question is number 3 in the code, counted from 0.
