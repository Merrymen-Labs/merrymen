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
- **Whose setting it is.** A hook that saves a setting takes `owner: string | null` and names it in the save. Hand it `account?.session.address ?? null`: the login the screen is drawn for. Another tab can sign somebody else in; then the server saves nothing and `error` says so. Null is somebody's own machine, where nobody signs in. It is also all you have before `account` is read, so draw nothing that saves before that. When the login changes, the hook starts afresh by itself.
- "Saved" and "added" are true only when the server took all of it. What it left out was not saved, and a sentence names it: "Not saved: the server left out "agent name"." It is in `error`. In the talk the agent says it instead of "Done", `useSettingsForm` has it in `errors`, `usePerpsSettings` in `message`.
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
| a note that coins wait for an answer | [`useOwnerNews`](#useownernews-how-many-coins-wait-for-an-answer) |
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

**What is true when.** "Placed" is said when the order exists, not when it is filled. How it ended comes later as a line of its own with a receipt (`lineFacts` below). On the press no coin lands, no figure changes and nobody cheers. An answer that got lost is said as unknown, and the card goes. What the server left out of a setting is named instead of "Done", and that card goes too: the same yes would get the same answer. The controller belongs to the app and follows the order even when the talk is closed. "Take me there" is a full page load, on purpose.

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
7. *Backup.* The hook goes there by itself only when this browser holds the key. It is shown only after a press (`reveal`); then a box to tick, "I saved my recovery key somewhere safe", then `confirmKeyBackup(grant)`. An account made with email or X (`isPrivyOwned(grant)`, `lib/session`) has no key to show and goes straight to `"fund"`. To ask it first all the same, call `setStep("backup")` there: the box says "if I lose access to my sign-in account, merrymen cannot recover these funds for me", then `confirmPrivyBackup(grant)`, which goes on to `"fund"`. Whether that was ticked before stands in `localStorage` as `merrymen.backup.<account in small letters>`, `"1"`. When the browser's storage is full or blocked the press goes on all the same, and the next visit asks again. Both buttons are off until `backupAck`, and the tab asks before it closes on this step. Never write the key into a log, an address or a picture.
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

If the server leaves out any of those answers, nothing is signed, and `error` names which. When it goes wrong before that, `grant` stays null and `error` says why. Show that sentence and add nothing of your own, least of all "nothing was signed": that is true only where the sentence says it, and the answers may be saved already.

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

`useRiskLevel({ onDone: () => void, owner: string | null })`.

| Returns | Type | What it is |
|---|---|---|
| `current` | `RiskLevel \| null` | The level the settings match. **Null claims nothing:** set by hand, not read yet, not readable, or read for another login. Draw no level as chosen, never the nearest one |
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
| `error` | `string \| null` | Without `saved`: nothing was saved, and why; the changes stay. Beside `saved`: what the server left out of it. The card is gone by then, so draw it there too |
| `current`, `proposal` | records | What the rest was made from |

**Before Approve:** every row with old and new value, its warning `riskWarning(row.risk, row.after)` (from `@merrymen/core`) in the same row whenever there is one, and `refused`. If `fromLink`: "Check each one before approving. Anyone can make a link like this, and nothing changes until you tap Approve." Approve is drawn only when `rows.length > 0`; it is one press for all rows, so all of them are on the screen, none folded away.

The hook reads `?propose=…` once, as it is mounted. So the page that link opens (`/settings`) must mount it at once, not behind a closed row.

---

### `useProposals`: coins the agent asks for

`useProposals({ owner: string | null })`. Mount it once. Without an owner it reads nothing and has nothing: on somebody's own machine no coins are proposed. The answer names the login it is about (`tenant`). One about another login, signed in from another tab, is dropped: "nothing".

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

### `useOwnerNews`: how many coins wait for an answer

`useOwnerNews({ owner: string | null, on: boolean })`, for one note somewhere else than the coins themselves. `owner` as above. `on` while somebody could see the note.

| Returns | Type | What it is |
|---|---|---|
| `wanted` | `number \| null` | How many coins the agent asks for: as many as `left` has when `useProposals` first reads its list. **Null is not none:** not read yet, refused, about another login, or nobody could look. Say nothing about coins then |

- Call it once, high up, where it stays. It asks when it is first on, then at most once a minute, and never for a tab nobody looks at. Off keeps the last number, and on again asks no sooner.
- A coin that was added and still waits for a signature counts. For up to a minute after an add it can be more than `left`.
- Another login starts at null. Without an owner it asks nothing.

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

**The code** is a key to this agent's chat. Draw together: the link `linkHref(row.botUsername, row.linkCode)` (null while the bot's name is not known, or cannot be a bot's: then only the text), the literal `/link CODE` as text that is never translated, and the warning `strip.tg.codeWarning`. Never the code without its warning, never in a picture to share, never spoken.

**The box that makes a bot** is `useTelegramCreate` (its own part of this page) with `owner={createFor}`, `hasBot`, `onActiveChange={setCreating}`, `onConnected={reread}`, `onIntentMissing={reread}`. `createFor` stays set until the box says it is done, even when the bot is already there. So: draw the box as long as `createFor` is not null, always the same one, and never let an animation or a change of `row` replace it.

**"paused":** the recovery notice first. Then the box if `createFor`; otherwise `bot.label`, with "Turn on Telegram" for `"off"` and `ownerRead`, or the sentence `strip.tg.recoveryWhy` with `savedUnlinked`, or `bot.detail`. And "Trading paused". Nothing else is offered.

**`useTurnOnTelegram({ owner, refresh })`** returns `busy: boolean`, `error: string | null`, `turnOn: () => Promise<void>`. Call it in the button's own component with `refresh={refreshTg}`. It writes that one setting. Not to be drawn before `ownerRead`.

---

### `useName`: an agent without a name of its own

`useName({ name: string, nameSource: "settings" | "ledger" | "fallback" | null, slug: string | null, owner: string | null })`: `mine.name`, `mine.nameSource ?? null`, `mine.slug`.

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

---

## Settings, Telegram, X, Perps, Solana

The rules under "For all of them" at the top hold here too. And these:

- These places hold typed figures, permissions and signed bytes. One place, one call of the hook, from opening the place until leaving it. A row, a sheet or an animation may come and go; the component that calls the hook may not.
- What stands above a button today stands above yours: a limit, a cost, a warning is read **before** the press.
- `cannot…` is a real `disabled`. The hook asks the same again inside, so a press that slips through does nothing, but then it also says nothing.
- A press changes no figure. The next read does.
- "Hosted" is merrymen.dev, "own machine" a self-hosted install.

| You draw | You need |
|---|---|
| the pack: every setting, "2 changes", Keep, Undo | [`useSettingsForm`](#usesettingsform-every-setting-keep-and-undo) |
| whether a control does anything for this way of trading | [`reads.ts`](#placessettingsreadsts-what-each-way-of-trading-reads) |
| the words, the limits and the default of one setting | [Every setting](#every-setting) |
| a change in the owner's own words | [`useTellHim`](#usetellhim-change-settings-in-your-own-words) |
| making a Telegram bot | [`useTelegramCreate`](#usetelegramcreate-making-a-telegram-bot) |
| posting on X | [`useXPosting`](#usexposting-posting-on-x) |
| the Perps hut | [`usePerpsDesk`](#useperpsdesk-the-perps-desk), [`usePerpsGrant`](#useperpsgrant-the-perps-permission), [`usePerpsSettings`](#useperpssettings-the-perps-settings) |
| the Solana hut | [`useSolanaDesk`](#usesolanadesk-the-solana-account), [`useSolanaOwnerActions`](#usesolanaowneractions-revoke-and-withdraw), [`useSolanaAutomation`](#usesolanaautomation-trading-by-itself-on-solana), [`useSolanaRecovery`](#usesolanarecovery-the-owner-key) |
| the language, the sound | [`useLanguagePicker`](#uselanguagepicker-the-language-and-the-sound) |

---

### `useSettingsForm`: every setting, Keep and Undo

It reads `/api/settings`, holds what was changed and not kept yet, and saves it all in one piece.

| Takes | Type | Where today's app gets it |
|---|---|---|
| `slug` | `string \| null` | `mine?.slug ?? null` |
| `onSaved?` | `() => void` | `chat.refreshSettings`, so the chips in the talk know the new limits |
| `agentDown?` | `AgentDown \| null` | `agentDown` of `useShell` |
| `liveBlocker?` | `string \| null` | `account?.status.liveBlocker ?? null` |

**Two phases.** `if (!form.ready)` there is only `{ ready: false, loadError: boolean, retry: () => void }`. Draw no control, not even a grey one: "Loading settings…", or with `loadError` "Could not load your settings." and "Try again" (`retry`). After that `ready` is true and stays true; a later reading that fails leaves what was read before on screen and sets `loadError`.

**What was read**

| Name | Type | What it is |
|---|---|---|
| `view` | `SettingsView` | The server's answer: `values` (only what the owner set), `defaults`, `owner`, `strategies` (`{ builtin, custom }`), `knownSymbols`, `officialCoins`, `llmProviders`, and each secret as `{ set, hint }`, never the secret |
| `d` | the defaults | `view.defaults` |
| `view.owner` | `string \| null` | Whose settings these are. `""`: hosted and signed out. `null`: own machine |
| `hosted` | `boolean \| null` | `null` is "not known yet": draw neither what is only for the one nor what is only for the other |
| `fomoOn`, `fomoFleetOnly` | `boolean \| null`, `boolean` | Fomo is drawn only when `fomoOn === true`. `fomoFleetOnly`: its last two switches are off and locked, and say why |
| `tier` | `TierView \| null` | For the line under a strategy that needs $MERRYMEN, and for the energy line |
| `slug` | `string \| null` | As it came in, for `useAgentImage` |

**Text, figures, secrets**

| Name | Type | What it is |
|---|---|---|
| `v(key)` | `(key) => string` | What stands in the field: typed, else saved, else `""`. Empty means the default, so draw `d[key]` as the grey text |
| `set(key)`, `setNum(key)` | give a handler for a change **event** | `setNum` also reads the figure as it is typed and fills `numError` |
| `numError` | `Record<string, string>` | Per key: why the figure cannot be read ("25.000" may be 25 or 25,000). While it holds anything, Keep saves nothing |
| `draft`, `setDraft` | `Record<string, string>` | What was typed and not kept |
| `secretPlaceholder(view.x)` | `string` | "saved ····ab12 — type to replace", or "not set". The field itself shows only `draft.x ?? ""` |
| `urlPlaceholder(key, fallback)` | `string` | The same for the three addresses that may hold a key: `rpcMainnet`, `rpcTestnet`, `bundlerUrl`. Never put `v(key)` of these into a field: it comes back with the key hidden |
| `clearKey(key)` | `(key) => void` | Takes a saved secret away at the next Keep. Not touching it keeps it: "Leave an API key blank to keep the saved key." |

The kit's controls hand over a value, not an event:

```tsx
const typed = (value: string) => ({ target: { value } }) as React.ChangeEvent<HTMLInputElement>;
<Quill value={form.v("agentBrief")} onChange={(text) => form.set("agentBrief")(typed(text))} />
```

`Arrow` answers `null` for a figure it cannot read. Never pass that on as `""`: empty is "back to the default". Put a sentence into `numError` instead; Keep then refuses until there is a figure again:

```tsx
<Arrow value={Number(form.v("takeProfitBps") || form.d.takeProfitBps) / 100} onChange={(percent) => percent === null
  ? form.setNumError((was) => ({ ...was, takeProfitBps: "I can't read that figure." }))
  : form.setNum("takeProfitBps")(typed(String(Math.round(percent * 100))))} … />
```

Draw `numError[key]` beside its field. In `errors` the same sentence begins with the key; say the setting's name instead.

**Switches, choices and lists.** Each has a name to read and a name to set, in "Every setting" below: `liveTradingVal` and `setLiveTrading`. Always read the `…Val`: several switches are on without ever having been saved, and only the `…Val` knows. The setters take the value (`true`, `"crypto"`), and `null` takes the change back.

| Lists | Type | What it is |
|---|---|---|
| `activeSymbols`, `toggleSymbol(symbol)`, `setSymbols` | `string[]`, functions | The basket. Offer `view.knownSymbols` as stocks and the symbols of `activeTokens` as coins |
| `activeTokens`, `removeToken(address)` | `CustomToken[]`, function | Coins added by address: `{ symbol, address, decimals }` |
| `newToken`, `setNewToken`, `tradeNewToken`, `setTradeNewToken`, `addToken()`, `tokenError` | the three fields as text, setter, `boolean`, setter, function, `string \| null` | Adding one. `tradeNewToken` starts true: "Trade this one too — add it to the trading basket, not just the watch list." `addToken` checks and only fills the form; Keep saves |
| `listedCoins` | `string[]` | Merrymen's own coin list on this chain. Empty: the switch changes nothing today, say so |
| `unsellable` | `string[]` | In the basket but not covered by the permission this browser holds: "Update your trading permissions to buy or sell X." with a link to `/grant` |
| `proposalSymbols` | `string[]` | For `useTellHim`'s `symbols` |
| `allowlistVal`, `addChatId(typed)`, `removeChatId(id)` | `number[]`, functions | Telegram chats that may command the bot. The three `add…` answer whether it was added: empty the box only then |
| `capsVal`, `toggleCap(id)`, `PC_CAPS` | `string[]`, function, `{ id, label }[]` | Own machine: what the chat may do on this computer |
| `shellListVal`, `addShellCommand(typed)`, `removeShellCommand(command)` | `string[]`, functions | Own machine |
| `appListVal`, `addApp(typed)`, `removeApp(app)` | `string[]`, functions | Own machine |

**My AI**

| Name | Type | What it is |
|---|---|---|
| `providers`, `llmProviderVal`, `prov`, `chooseProvider(id)` | list, `string`, the chosen one, function | `{ id, label, blurb, keyUrl, defaultModel, vision, needsKey?, free?, holder? }`; ask `providerNeedsKey`, a missing `needsKey` is yes. Draw it once `hosted !== null` |
| `providerNeedsKey`, `providerKeyField`, `providerKeyView` | `boolean`, the key's settings name, `{ set, hint }` | Its key: `draft[providerKeyField] ?? ""`, `set(providerKeyField)`, `secretPlaceholder(providerKeyView)`, `clearKey(providerKeyField)` ("Use shared key" hosted, "Clear key" on an own machine) |
| `providerModelVal`, `setProviderModel(event)` | `string`, handler | Empty: the provider's own choice, `prov.defaultModel` |
| `availableModels`, `modelsLoading`, `modelsError` | `string[]`, `boolean`, `string \| null` | The list, asked for half a second after the typing stops. `"missing_key"` is no error: "Enter a … API key above to load the model list — or just type a model id below." Anything else is a sentence: "Could not load the model list", that sentence, and that a name can still be typed. A saved model that is not in the list stays in it, marked |

**What waits, and Undo.** There is no list of changes in the hook. Make it: every key of `draft`, and every one of these that is not `null`:

`symbols` (`basketSymbols`), `tokens` (`customTokens`), `tgEnabled`, `tgControl`, `tgTransfer`, `tgNotify`, `tgGroups`, `tgGroupCoins`, `tgChattiness`, `virtualsEnabled`, `deskEnabled`, `xPublicWalletIntro`, `xTokenAddresses`, `xTradeResults`, `scoutEnabled`, `classSnipe`, `liveTrading`, `assetMode`, `discoveryEnabled`, `fomoData`, `fomoMonitoring`, `fomoFollow`, `trencherLive`, `trencherFast`, `officialCoins`, `allowlist`, `pcEnabled`, `caps`, `shellList`, `appList`, `agentEnabled`, `agentAutoShell`.

Undo is `setDraft({})`, `setNumError({})` and each of their setters with `null`. `hasUnsavedChanges` says whether any of these waits.

**Saving**

| Name | Type | What it is |
|---|---|---|
| `save(options?)` | `() => Promise<void>` | Keep. `{ startTrencher: true }` and `{ moveBot: true }` are below. Never hand it the click event: `onClick={() => void form.save()}` |
| `status` | `string \| null` | `"saving…"`, then `"Changes saved"` for four seconds, then null |
| `errors` | `string[]` | Why nothing was kept, what the server left out, or that it could not be checked. All of them, as written, `role="alert"`, beside the button |
| `settingsVerified` | `boolean` | All of it was saved **and** read back; false again from the next Keep on. Only this may say "Kept" |
| `leftOut` | `string[]` | The settings, by key, that the server did not take of the last save. Empty: it took them all, or nothing was kept, or it could not be read back. Else the rest was kept and read back: `settingsVerified` is false, nothing waits any more, `view` shows what the server holds, and `errors` names what is missing. "Kept" may be said of the rest only beside that |
| `botClaimed`, `keepBotThere()` | `string \| null`, function | A question, not an error: another agent has this bot. "Move it here" is `save({ moveBot: true })`; "Keep it there" is `keepBotThere()`, which takes the token out of the form and leaves the other changes |
| `botMoved` | `boolean` | It answers this agent now and nobody is linked yet: "send it /link with the code" |
| `telegramCreating` | `boolean` | A bot is being made: Keep is off, "Finish or cancel Telegram setup before saving other settings." |

**The order inside `save`**, so that you know what may be said when:

1. Nothing happens while a save is on its way or a bot is being made: no request, no word.
2. A figure that cannot be read stops it. Nothing is sent, `errors` names each one.
3. One request with everything that waits, and with `owner`. If another wallet signed in meanwhile, the server refuses it and nothing is kept.
4. `errors` from the server: nothing was kept, not even the good ones. The ribbon stays.
5. Accepted: the settings are read again. Only then `view` changes, the ribbon empties and `onSaved` runs. `status` is "Changes saved" if the server took all of it, else null: `errors` and `leftOut` say what it did not take.
6. Accepted, but the reading failed: `errors` says so, in today's words, after what was left out. The changes stay on screen. Never say "not saved" here.

**Keep to this**

1. While `status === "saving…"` every control is off, not only the button.
2. The button: `hasUnsavedChanges && status === "Changes saved" ? "Save changes" : status ?? "Save changes"`. Yours may say Keep, by the same rule.
3. **Hunt new coins with real money** is `save({ startTrencher: true })`: eight settings at once (`strategy` trencher, `assetMode` crypto, `tickSeconds` 15, `officialCoinsEnabled`, `discoveryEnabled`, `trencherFastEnabled`, `liveTradingEnabled`, `trencherLiveEnabled`), together with whatever waits. Before the press, all of this: it finds coins by itself, entries are $2.50 within the signed limits, it turns on real trading, coin discovery and fast exits together, real orders need money in the account and Merrymen to have opened real trading, and it keeps the other changes too. No signature is asked for.
4. `prepareTrencher()` only fills the form and saves nothing: six of the eight (the strategy, crypto only, 15 seconds, the coin list, coin discovery, fast exits), and every coin added by address goes into the basket. It leaves both real-money switches as they are. While `trencherPrepared && hasUnsavedChanges`, say so: `trencherPresetSelected` tells whether those six still stand as prepared.
5. Real money: the words are `liveWords.state`, `liveWords.hint`, and, while it is on but not kept, `liveWords.beforeSave` (`{ lead, rest }`). They know what Merrymen itself holds back. `liveHold` says which hold it is.
6. Mount `useTellHim` as soon as the form is ready: `values={view.values}`, `defaults={view.defaults}`, `owner={view.owner}`, `symbols={proposalSymbols}`, `hosted={view.owner !== null}`, `liveHold`, `fomo={fomoOn}`, `onApplied={retry}`. `retry` reads everything again and keeps what waits.
7. The addresses other places link to: `#proposal`, `#trencher-mode`, `#trencher-setup`, `#agent-settings`, `#trading-basket`, `#launchpad-buying`, `#telegram`, `#telegram-groups`, `#telegram-privacy-mode`, `#x-posting`. When the form is ready, and whenever the hash changes, the hook opens a `<details>` around the element with that id and scrolls to it. Keep the ids, or answer the hash yourself.
8. What stood on the old page besides: `SetupChecklist` on top ("Finish setting up"; it reads for itself, and `lib/can-start` `setupStep` decides), the picture and the banner (`useAgentImage`), the wallet that holds $MERRYMEN (`useHolderLink`).
9. The rest of what it returns (`setView`, `loadTelegram`, `saveInFlight`, `statusTimer`, `telegramCreateActive`, `settingsOwner`, `formShown` and the other raw setters) is its own. Leave it alone.

**Telegram in the pack.** `tg` is the last word about the bot or null (not read: never "no token"). In this order:

1. `useTelegramCreate` when `hosted === true`, with `owner={view.owner}`, `hasBot={view.telegramBotToken.set}`, `disabled={status === "saving…"}`, `onActiveChange={telegramCreateChanged}`, `onAvailableChange={setTelegramCreateAvailable}`, `onConnected={telegramCreateConnected}`, `onIntentMissing={telegramCreateMissing}`.
2. `telegramLaunchNote.text`, only if `telegramLaunchNote.owner === view.owner?.toLowerCase()`.
3. `telegramListening(telegramRow(tg), t)` (exported here; `telegramRow` from `terminal/agent-status`): why the bot is not heard, or null.
4. The code, if there is `tg.linkCode`, by the rules of [`useTelegramSetup`](#usetelegramsetup-and-useturnontelegram-telegrams-next-step). No code: `tg.botElsewhere` → `settings.tg.elsewhere`; else a saved token and `agentDown !== null` → `settings.tg.recovery` / `expired` (with a link to `/grant#resign`) / `notRunning` (stopped) / `notStarted`; else `tg.linkPending && tg.enabled` → `settings.tg.pickingUp`; else a saved token → "No link code yet. Your agent makes one once it is running with this token set."; else "Your link code appears here once a bot is connected."
5. "Connect an existing bot": the token. Open by itself when a token is saved, when `hosted === false`, or when `telegramCreateAvailable === false`. The token is off while `telegramCreating`. "Test connection" is `testTelegram()`, its answer `tgTest ?? telegramLabel(telegramRow(tg))`.
6. Groups: `tg?.canReadAllGroupMessages` is `true`, `false` or not known, with a sentence for each; `canJoinGroups === false` has one more.

---

### `places/settings/reads.ts`: what each way of trading reads

One settings page, six ways of trading, and each reads only part of it. Ask before drawing a control:

| Name | What it is |
|---|---|
| `wayReads(way, dial)` | `true` only when changing this control changes what this way does. Also `false` for a strategy file of the owner's own: it is handed none of them |
| `isWay(way)` | Whether it is one of the six. Ask before `WAYS[way]` |
| `WAYS[way].sells` | What it sells for by itself: `"up"` a gain, `"both"` a gain or a loss, `"open"` when the market opens, `"own"` numbers of its own, `"trim"` what ran ahead, `"never"` |
| `WAYS[way].instead` | The sentence to put where a control does nothing |
| `EVERY_WAY` | `slippageBps`, `maxImpactBps`, `tickSeconds`, `telegramMaxActionUsdg`: they hold for every way |
| `HUNT`, `huntBuyUsdg(fast, llmMaxActionUsdg)` | The hunt's own sizes, exits and time, and the most one of its buys may be |
| `EVEN_KEEL_BAND_PCT`, `DIP_HUNTER_DIP_PCT` | 5 and 1.5 |
| `LEVEL_WRITES`, `levelChanges(way)` | The six settings a level writes, and which of them this way feels |

Which way holds is `form.v("strategy") || form.d.strategy`: the one chosen, kept or not.

`reads.test.ts` builds each way out of the worker's own registry, writes down what it asks for and compares. When the worker changes, the test fails and this file follows.

---

### Every setting

Everything the old page could change, and what never had a control there. Words in quotes are today's.

- **In the form:** "text" is `v(key)` with `set(key)`, "figure" is `v(key)` with `setNum(key)`, "secret" and "address" as in the table above. Two names are what you read and what you call. "none": the hook has no switch for it; the row says who does.
- **Default:** what holds while nothing was saved. `d[key]` has it.
- **Allowed:** what the server takes. Anything else: `errors`, and nothing of that Keep is kept. 100 bps is 1%.
- **0 is not one thing.** For stop loss, take profit and price impact it is "off". For the scout budget and the size of a launch it is "buys nothing". For launches held at once it is "no limit". Say which.
- **Own machine only:** merrymen.dev drops it from a save without a word, so do not draw it there.

On the front: Face and name, Real money, What I buy, How much and when I sell, Telegram, X and what others see, and Claude and apps, which holds no setting. All the rest is "Everything else", in the order below.

**Face and name**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| `agentName` | text, with `draft.agentName ?? ""` in the field and the saved name in grey | "Agent name" | "Robin" · 1 to 24 letters, figures or spaces | Telegram, posts on X, every public page |
| picture, banner | `useAgentImage` | "Profile picture", "Banner" | | everybody sees them; the choice of a file is the change |

**Real money**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| `liveTradingEnabled` | `liveTradingVal`, `setLiveTrading` | "live trading" | off | Everything that sends an order. `liveWords` has all words for on. Turned off over a saved on, before Keep: "If your agent holds positions bought with real funds, read this first. In Paper mode it stops managing them — no stop-loss, no take-profit, no exits — and the screen shows its simulated book instead. The tokens stay in the account and nothing is sold; they are simply left alone until you turn Live trading back on. If you want out of a real position, close it first and switch afterwards." |

The limits for one buy, for a day, for the loss and for how long are in the signed permission, not in here. Show them, do not offer to change them; only `/grant` can.

**What I buy**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| `strategy` | text (`v("strategy") \|\| d.strategy`) | "Strategy" | `steady-basket` · `view.strategies.builtin`: steady-basket, llm-strategist, weekend-gap, trencher, even-keel, dip-hunter; own machine also `view.strategies.custom` | The whole way of trading: `WAYS`. `isCircleStrategyId(id)` (`terminal/strategy`) is "holders only". Chosen, with `tier && tier.why !== "sign-in" && !tier.bonusStrategies`: "That one won't run yet." and either "We couldn't read your $MERRYMEN balance just now" (`tier.why === "unreadable"`) or what is held (`tier.tokens`, null is a dash) and needed (`tier.needTokens`), that it opens nothing new until then, and that saving does not change that |
| `assetMode` | `assetModeVal`, `setAssetMode` | "asset mode": "All assets", "Stocks only", "Crypto only" | `all` · `all`, `stocks`, `crypto` | Every way that buys. Stocks only: "Your agent will be idle while US markets are shut, and it will not buy coins even if they are in your basket." Not `all`: "Anything you already hold stays priced, valued and sellable — including its stop-loss and take-profit. This only changes what your agent may buy." It also moves the shares of the rest, so Even Keel may trade |
| `basketSymbols` | `activeSymbols`, `toggleSymbol` | "Trading basket" | Merrymen's own list · up to 10, known stocks or own coins | Every way but the hunt; also the next permission and Telegram. Empty is the default list, not "nothing" |
| `customTokens` | the names under "Lists" | "Custom tokens": "symbol", "contract address", "decimals" ("18 for most tokens — check the contract if unsure") | none · up to 50 | "Three things have to be true before your agent buys a token you added": it is in the basket, it is saved, and the permission covers it. Alone it means "watch this" |
| `officialCoinsEnabled` | `officialCoinsVal`, `setOfficialCoins` | "trade the platform coin list" | **on** | What may be bought besides the basket. Off: "stocks only". On with an empty `listedCoins`: "on — but none are listed on this chain yet". A coin listed after the signing needs a renewed permission |

**How much, and when I sell** (ask `wayReads` first, for every row but the last)

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| the level | [`useRiskLevel`](#userisklevel-how-much-risk) | Careful, Balanced, Bold | | Writes six at once: the two sizes, stop loss, take profit, slippage, price impact. It saves by itself |
| `buyPerTickUsdg` | figure | "Buy amount per check" | 25 USDG · 1 to 100,000 | Steady Basket, Even Keel, Dip Hunter |
| `llmMaxActionUsdg` | figure | "LLM max per action": "Hard strategist ceiling per proposed trade — beneath the grant caps." | 50 USDG · 1 to 100,000 | The AI Strategist. The hunt only with fast exits on: `huntBuyUsdg` |
| `gapEnterBudgetUsdg` | figure | "gap budget": "weekend-gap: total USDG deployed per gap window." | 75 USDG · 1 to 1,000,000 | Weekend Gap |
| `idleFloorUsdg` | figure | "idle cash floor": "cash kept liquid; the excess sweeps to the Morpho vault." | 50 USDG · 0 to 1,000,000 | Steady Basket. It still buys with this cash |
| `takeProfitBps` | figure | "take profit" | 0, never sells · 0 to 1,000,000 bps | Steady Basket: "this is the only exit this strategy has, so at 0 it only ever buys". The AI Strategist |
| `strategistStopLossBps` | figure; no control on the old page | "stop loss at" (catalogue) | 0, off · 0 to 10,000 bps | The AI Strategist only |
| `telegramMaxActionUsdg` | figure | "chat trade ceiling": "Max USDG per chat-triggered trade — beneath your grant caps." | 25 USDG · 1 to 100,000 | Orders from Telegram and from the app, whatever the way of trading. It has no "no limit" |

**Telegram**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| a new bot | `useTelegramCreate` | "Set up Telegram" | | Hosted only |
| `telegramBotToken` | secret; off while `telegramCreating` | "bot token": "Get your bot token from @BotFather." | none | The bot. May bring the question `botClaimed` |
| `telegramEnabled` | `tgEnabledVal`, `setTgEnabled` | "enable telegram" | off | Says what the switch says, not whether the bot is heard |
| `telegramGroupsEnabled` | `tgGroupsVal`, `setTgGroups` | "Hang out in Telegram groups": "Add your bot to a group and it acts like one more person there… If someone else adds it, it stays silent until you answer Stay or Leave in your DMs. It never posts trade alerts, sizes, prices or P&L." | **on** | |
| `telegramGroupCoinsEnabled` | `tgGroupCoinsVal`, `setTgGroupCoins` | "Look at coins people post": "Only in trencher mode. Its Brain decides and every trencher limit still applies." | **on** | The hunt |
| `telegramGroupsChattiness` | `tgChattinessVal`, `setTgChattiness` | "How chatty in groups": `t(CHATTINESS_LABEL[level])`, exported here | `normal` · `quiet`, `normal`, `chatty` | "A mention, a reply to it or its name gets an answer at any level." |
| `telegramControlEnabled` | `tgControlVal`, `setTgControl` | "allow control commands": "Off = the bot can answer questions but not change state." | **on** | Pause, trade, settings from the chat |
| `telegramTransferEnabled` | `tgTransferVal`, `setTgTransfer` | "allow transfers": "Requires existing transfer permission. Otherwise, use Withdraw in Profile." | off | Real money leaves by chat: "This lets the agent spend real money." |
| `telegramTransferDailyUsdg` | figure | "daily transfer budget": "Max USDG chat transfers may send per day. A second limit; your signed grant caps still apply." | 100 USDG · 1 to 1,000,000 | |
| `telegramNotifyEnabled` | `tgNotifyVal`, `setTgNotify` | "proactive pings": "The bot messages you first: trades landing, drawdown/gas/expiry warnings, price alerts, and the daily campfire report." | **on** | Off, before Keep: "This also silences the warnings about your money." |
| `telegramNotifyEveryMin` | text (`\|\| "0"`), drawn only while pings are on | "trade pings — how often": every trade, or a summary every 5, 15, 30 or 60 minutes | 0, every trade · 0 to 1,440 | "Warnings, price alerts, reminders and the daily report always come through right away." |
| `telegramDigestHour` | figure | "daily report hour" | 18 · 0 to 23 | The clock is the server's: UTC on merrymen.dev, this computer's on an own machine. Say so |
| `telegramAllowlist` | `allowlistVal`, `addChatId`, `removeChatId` | the linked chats, "add chat id…" | none · up to 50 whole numbers | Who may command the bot. A chat gets in by sending `/link CODE` |

**X, and what others see**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| posting, answers, what is posted, how often | `useXPosting` | | | Saved at once, not with Keep |
| `xVoice` | text (`\|\| "default"`) | "Default", "Casual and dry" | `default` · `default`, `dry` | How the posts sound |
| `xPublicWalletIntro` | `xPublicWalletIntroVal`, `setXPublicWalletIntro` | "Include my agent's public wallet and network in its X introduction" | off | Public for good once posted |
| `xTokenAddresses` | `xTokenAddressesVal`, `setXTokenAddresses` | "Include the verified token contract and network in trade posts" | off | |
| `xTradeResults` | `xTradeResultsVal`, `setXTradeResults` | "Post about completed sales and verified results" | off | |
| `publicBook` | none: `useBookSwitch` | "public book" (Profile) | off | Everybody then sees holdings, sizes and results in dollars |
| `xHandle` | none: set by whoever proves the X account | | none | |

**Everything else: Standing orders**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| `agentBrief` | text | "Research and conversation brief" | none · up to 1,600 letters | "Used as private chat preferences. Trading research receives fixed evidence guidance and a casual or dry voice, never the text of this brief. This does not change trading limits or model." |

**New coins**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| the hunt with real money | `save({ startTrencher: true })` | "Enable live Trencher" | | See "Keep to this", 3 |
| the hunt, prepared only | `prepareTrencher()` | "Prepare Trencher mode" | | Fills the form |
| `trencherFastEnabled` | `trencherFastVal`, `setTrencherFast` | "Use fast Trencher exits": "Applies when the strategy is Trencher. Off restores its standard exit profile." | off | The hunt. On: buys of $2.50, sells at 10% down, 20% up or after 30 minutes. Off: buys of $5. "Volatile coins can move beyond exit thresholds before a fill" |
| `trencherLiveEnabled` | `trencherLiveVal`, `setTrencherLive` | "let trencher trade for real": "Allows live Trencher trades in tokens covered by your trading permissions." | off | The hunt. Without it, it only practises, also when real money is on |
| `discoveryEnabled` | `discoveryEnabledVal`, `setDiscoveryEnabled` | "watch for new pairs" | **on** | New coins for the hunt and the alerts. Own machine: "Requires a Bitquery key or Merry Circle token" |
| `discoveryIntervalMin` | figure | "check every (minutes)" | 10 · 1 to 1,440 | |
| `discoveryFocus` | text (`\|\| "balanced"`) | "Discovery focus": "Balanced", "New projects first" | `balanced` · `balanced`, `new-projects` | "New projects gives fresh qualifying pools priority in the Trencher scanner. Liquidity, contract checks and trading permissions still apply." |
| `scoutEnabled` | `scoutEnabledVal`, `setScoutEnabled` | "scout mode": "may buy unpriceable tokens, up to the budget", "off — unpriceable tokens are never bought" | off | **Always beside it:** "The drawdown breaker cannot protect this money. These positions stay valued at purchase cost even if they lose value, so if one goes to zero your equity will not show it and the breaker will not fire. The budget is the risk control here, not the breaker — set it to what you have decided you can lose." |
| `scoutBudgetUsdg` | figure | "scout budget (USDG)": "Maximum purchase cost of all open scout positions. Selling restores the available budget." | 0, buys nothing · 0 to 1,000,000 | Scout on with 0: "Scout mode is on but the budget is 0, so nothing will be bought. Set a budget or turn it back off." |
| `scoutPerTokenUsdg` | figure | "max per token (USDG)": "Maximum total purchase cost per scout token, including additional buys." | 25 · 0 to 1,000,000 | |
| `classSnipeEnabled` | `classSnipeVal`, `setClassSnipe` | "launchpad buying (class route)": "may buy newly launched coins", "off — no coin is bought unless you listed it" | off | "It buys nothing until scout mode above is on, with its budget and max per token each at least one entry; live trading is on; and a class vault factory is set in Connections, with your key re-signed after." |
| `classPerEntryUsdg` | figure | "per entry (USDG)": "Spent on a single class entry. 0 means nothing is bought, whatever the switch says." | 0, buys nothing · 0 to 1,000,000 | On with 0: "The class route is on but the size is 0, so nothing will be bought." |
| `classMaxPositions` | figure | "max open positions": "How many class positions may be held at once. 0 = no limit beyond the scout budget." | 0, no limit · 0 to 1,000 | |
| `classMaxHoldSec` | figure | "maximum holding time (seconds)": "attempt an exit after this duration, even when a market price is unavailable. Quotes, liquidity and signed limits still apply." | 21,600, six hours · 60 to 2,592,000 | |
| `classExitAtGraduationPct` | figure; no control on the old page | "sell launch coins at % to graduation" (catalogue) | 85 · 1 to 100 | Sold before the coin leaves the launchpad |
| `fomoDataAccess` | `fomoDataVal`, `setFomoData` | "answer Fomo questions" | **on** | The three only while `fomoOn === true`. "Data comes from FOMO API (fomoapi.io), an independent service that is not affiliated with fomo.family. Lookups only read; nothing here buys or posts on its own." |
| `fomoMonitoringEnabled` | `fomoMonitoringVal`, `setFomoMonitoring` | "watch the Fomo trader cohort" | off | Off and locked while `fomoFleetOnly`: "Watching the trader cohort and acting on Fomo research run only on the hosted service. On this install Fomo answers the questions you ask, and nothing more." |
| `fomoFollowEnabled` | `fomoFollowVal`, `setFomoFollow` | "act on Fomo research" | off | As above. "Not copy trading. A trader buying is a reason to research, not an instruction: Brain decides, sizes stay inside your scout budget and per-token limit, and every cap, permission and the live-trading switch still apply." |

**My AI**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| `llmProvider` | `llmProviderVal`, `chooseProvider` | "AI provider" | Groq · `providers` | The talk, the AI Strategist, Telegram. Hosted: "Optional. Add your own provider for chat and the Strategist." |
| `groqApiKey`, `anthropicApiKey`, `llmApiKey` | secret, `providerKeyField` | "… API key" | none; hosted then uses Merrymen's | Leave the field empty to keep the saved key |
| `llmProviderModel`, `groqModel`, `llmModel` | `providerModelVal`, `setProviderModel`; `llmModel` also text | "model", "Claude / vision model" | the provider's own · 2 to 96 letters | Changing the provider takes its model with it |
| `llmIntervalMin` | figure | "Strategist decision interval" | 30 minutes · 1 to 1,440 | The AI Strategist, within its energy |
| the wallet that holds $MERRYMEN (`holderAddress`) | none: `useHolderLink` | "Merry Circle" | the signing wallet | May move once in 24 hours. The energy line only while `tier?.energyGate` |

**For experts**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| `slippageBps` | figure | "max slippage": "vs the pre-trade quote." | 100 bps · 1 to 1,000 | Every trade |
| `maxImpactBps` | figure; no control on the old page | "max price impact" (catalogue) | 300 bps · 0 to 10,000 | Every trade. 0 is no guard. Any change: "This changes a check that stops buys at a manipulated price." |
| `minPoolLiquidityUsdg` | figure | "minimum pool depth (USD)": "Minimum liquidity required to use a token's price. Lower values accept more price-manipulation risk." | 25,000 · 0 to 100,000,000 | Prices of coins. 0 is no floor. The same warning |
| `maxPriceDivergenceBps` | figure | "max spot-vs-average gap (bps)": "Maximum difference between the current and average pool price. 100 bps = 1%." | 500 bps · 10 to 10,000 | The same warning |
| `classMinDepthUsdg` | figure | "minimum curve depth (USDG)": "Real money raised into the curve, excluding the virtual seed it opens with. Below this, an entry is refused." | 250 · 0 to 10,000,000 | Launchpad buying. The same warning |
| `memecoinMinFdvUsd` | figure; no control on the old page | "smallest coin size I'll buy" (catalogue) | 0, no limit · 0 to 1,000,000,000,000 | Coins found by scanning |
| `tickSeconds` | figure | "Market check interval": "An active book is reviewed at least every five minutes, subject to available reads and budget." | 60 seconds · 15 to 3,600 | Every way. Above 300 it still looks every 300 |
| `perfFeeBps` | figure | "performance fee": "Calculated on new peak profits. Fees are recorded but not collected." | 1,000 bps · 0 to 5,000 | The book |
| `paperTradingEnabled` | **none**: `useTellHim` can | "practice mode" (catalogue) | **on** | What happens while real money is off: practising, or no orders at all. `liveWords` already knows |
| `paperStartUsdg` | figure; no control on the old page | "practice starting balance" (catalogue) | 1,000 · 1 to 10,000,000 | The practice book |
| `deskEnabled` | `deskEnabledVal`, `setDeskEnabled` | "research before deciding": "the strategist looks things up before it commits", "off — one shot from a fixed set of numbers" | off | The AI Strategist. "it costs up to a few model calls per window instead of one" |
| `deskMaxSteps` | figure; no control on the old page | "research steps per decision" (catalogue) | 4 · 1 to 12 | The AI Strategist |
| `swapVenue` | text (`\|\| d.swapVenue`) | "swap venue": "Rialto requires an integrator key." | `uniswap` · `uniswap`, `rialto` | Where a swap goes. Rialto needs that key and a permission that names it, and the ones signed here do not: with real money it refuses. The key cannot be saved hosted: do not offer Rialto there |
| `ponsClassVaultFactory` | text | "Class vault factory contract" | the one of this chain · an address | Launchpad buying. "Setting this alone changes nothing: it has to be sealed by updating trading permissions" and "Changing it after you hold a position points your agent at a DIFFERENT, empty vault — sell and sweep first." The whole sentence is `t("settings.hint.ponsClassVaultFactory")` |
| `breakerAddress` | text | "breaker contract": "BreakerRegistry contract on your wallet's network." | none · an address | The loss stop |
| `v4AdapterAddress` | text | "v4 adapter contract": "Update trading permissions after saving." | none · an address | Goes into the next permission |
| `ponsAdapterAddress` | text | "Pons curve adapter contract": "Updating trading permissions authorizes this contract to spend your permitted tokens." | none · an address | Goes into the next permission |
| `virtualsEnabled` | `virtualsEnabledVal`, `setVirtualsEnabled` | "stream to Virtuals": "Publishes landed trades and the daily report to your agent's public page on app.virtuals.io. Outbound & public — off by default; nothing streams until you turn this on and add a key." | off | Hosted, its key cannot be saved: do not draw it there |

**For experts, own machine only**

| Key | In the form | Today's words | Default · allowed | Read by, and what to say |
|---|---|---|---|---|
| `bundlerApiKey` | secret | "Pimlico API key": "Required for real trading on Robinhood Chain. Not needed for Paper, or on the testnet." | none | Sending orders |
| `bundlerUrl`, `rpcMainnet`, `rpcTestnet` | address | "bundler URL override", "mainnet RPC override", "testnet RPC override" | Merrymen's · `https://…` | Reading the chain and sending orders |
| `llmBaseUrl` | text, only when `prov.id === "custom"` | "base URL": "Any OpenAI-compatible endpoint, e.g. https://your-host/v1" | none · `http(s)://…` | The AI |
| `rialtoApiKey`, `rialtoApiKeyHeader` | secret, text | "Rialto integrator key", "Rialto key header" | none, `x-api-key` · up to 64 letters | Rialto |
| `virtualsApiKey` | secret | "Virtuals API key" | none | Virtuals |
| `bitqueryApiKey` | secret | "bitquery api key": "Required for token discovery unless you use a Merry Circle token." | none | Finding new coins |
| `merrymenToken` | secret, link `${MERRYMEN_GATEWAY_ORIGIN}/claim` | "merry circle token" | none | The AI and new coins. A saved Bitquery key goes first |
| `fomoApiKey` | secret; no control on the old page | | none | Fomo questions |
| `telegramPcControlEnabled` | `pcEnabledVal`, `setPcEnabled` | "enable remote control": "The master switch. Off = every PC command is refused, regardless of the toggles below." | off | "This lets Telegram touch this computer. With it on, an allowlisted chat can take screenshots, open apps, browse a folder you pick, and — if you enable them — run allowlisted shell commands and type keystrokes. Everything is off by default, enabled one capability at a time, and the sharp ones (shell, keyboard, files, power) always ask you to /confirm first." |
| `telegramCapabilities` | `capsVal`, `toggleCap`, `PC_CAPS` | "capabilities": "Only enabled groups work; the rest are refused." | none · the ten of `PC_CAPS` | With "shell" or "keyboard" on: "This is remote control of your computer. Keyboard types keystrokes into whatever window is focused, and shell runs your allowlisted commands — together they can do essentially anything you can. Allowlisting an interpreter (python, node, bash, powershell, git…) hands over everything that program can do, not just one command. Only enable these on a machine you trust, keep the shell allowlist as narrow as possible, and note each one still asks for /confirm first." |
| `telegramAgentEnabled` | `agentEnabledVal`, `setAgentEnabled`; off while remote control is off | "agent mode · /agent" | off | "It uses your enabled capabilities. Send stop to halt it." |
| `telegramAgentAutoShell` | `agentAutoShellVal`, `setAgentAutoShell`; drawn while agent mode is on | "free-form shell for /agent": "Off: /agent may only run your allowlisted commands. On: it may compose its own commands (installs, builds, git) — destructive commands and secrets paths are refused always." | off | On: "Free-form shell is remote code execution by an AI. Your agent can control this computer without asking for each action — running commands, typing, and opening links. It may damage files or expose private information. The destructive blocklist and the secret redaction are a seatbelt, not a cage: they narrow the damage, they do not prevent it. Send /agent stop to halt it." |
| `telegramAgentMaxSteps` | figure, drawn while agent mode is on | "step budget": "Maximum steps per task." | 20 · 1 to 60 | Agent mode |
| `telegramShellAllowlist` | `shellListVal`, `addShellCommand`, `removeShellCommand` | "shell allowlist": "Only these exact commands (or command + args) may run via /run — and each still needs /confirm. Chaining/redirects are always refused." | none · up to 50, 200 letters each | |
| `telegramAppAllowlist` | `appListVal`, `addApp`, `removeApp` | "app allowlist": "Names /open may launch. Full https:// URLs open without an allowlist." | none · up to 50, 128 letters each | |
| `telegramFilesRoot` | text | "files root": "Folder available to /ls and /get. Use an absolute path. Leave blank to disable file access." | none · up to 400 letters | |
| `telegramTranscribeKey` | secret | "transcription key (voice)": "Transcription API key for voice notes. Leave blank to disable voice." | none | Voice notes |
| `telegramTranscribeBase` | address; no control on the old page | | `https://api.openai.com/v1` | Voice notes |

**Sound and language, Perps, Solana, Account** hold nothing of this form. The sound is `soundOn` and `toggleSound` of `useShell`, the language is `useLanguagePicker`; both live in this browser and are not kept with the rest. Perps has settings of its own (`usePerpsSettings`: `perpsEnabled`, `perpsDriver`, `perpsMarkets` and the ten figures of `FIELDS`), and so has Solana (`useSolanaDesk`). Signing out is `useSignOut`.

**Never an owner's, never drawn:** `sponsorGasEnabled`, `sponsorshipPolicyId`, `tradeFeeBps`, `tradeFeeAddress`, `browserUrl`, `browserToken`, `brainUrl`, `brainToken`, `depositScanEnabled`, `telegramSettingsAt`, `holderProof`, `xProof`, `perpsControlNonce`, `perpsLiveEnabled`, `perpsLiveConsentVersion`, `perpsLiveConsentAt`, `perpsRegionAttested`.

**What the server does with a save**

- Whatever is not in the request stays as it is. `""` puts a figure, a text or a secret back to nothing.
- On merrymen.dev the keys of "own machine only" are taken out first and are not named in the answer. (`telegramAgentMaxSteps` is stored there and does nothing.) The list is `HOSTED_FORBIDDEN_SETTING_FIELDS` in `packages/core/src/settings.ts`.
- One bad value and nothing is kept: `errors` has a sentence for each. 409: another wallet is signed in, or the bot belongs to another agent. 503: somebody else is saving; try again.
- `ignored` in the answer names keys nobody took. The hook reads it: `leftOut`.
- The agent goes by the new settings from its next look on, not at once.
- `SETTINGS_CATALOG` in `packages/core/src/settings-catalog.ts` has for most keys a short label, the words people use for it, its range, what 0 means, and who may change it (`route`: `"chat"` from the talk or Telegram, `"dashboard"` only on a page). Search in it for "Find a setting", and in the tables here for the rest: `agentBrief`, `discoveryFocus`, the AI provider and its models, the three X switches, `xVoice`, the addresses, the lists of the computer and the keys of an own machine are not in it.

---

### The Perps hut: which picture, and when

It is a practice account of its own: simulated money, a wallet beside the first one, a permission that cannot spend on the chain. Say that once, on the plank over the door ("Paper", with "Simulated trading. No real funds are used."). `offered` is the `perps` that the app is given by the server. The address chooses the picture (`place.ts` knows them all), and today this is asked in this order:

| Address | Picture | While Perps is not offered |
|---|---|---|
| `/withdraw?wallet=perps` | getting money out: `useRecover` for `"perps"`. "The paper book holds simulated funds. If real assets reached this separate account, recover them with its owner wallet. Recovery remains available when paper Perps is switched off." | **the same, always** |
| `/grant?wallet=perps`, `/create?for=perps` | the permission: `usePerpsGrant` | the same picture; it signs nothing, and Stop still works |
| `/settings?wallet=perps` | `usePerpsSettings` | the same picture; only "Switch entries off" works |
| `/deposit?wallet=perps` | "No deposit needed. Real-money perpetual trading and funding are not enabled. Your practice book uses simulated USDG." | the same |
| everything else | the desk: `usePerpsDesk` | "Perps is not available here", and the way to `/withdraw?wallet=perps` |

The code of an invited person is a page of its own, `/perps/join`. "Get money out of Perps" is on every one of these pictures.

---

### `usePerpsDesk`: the Perps desk

`usePerpsDesk({ state })`. `state` is `usePerpsAccount()` (`terminal/usePerpsAccount`): who this is, their Perps wallet and the worker's report, read every 30 seconds while the page can be seen. Call that one above, and the desk under a `key`:

```tsx
function PerpsHut() {
  const state = usePerpsAccount();
  return <>
    <Desk key={perpsDeskKey(state)} state={state} />
    {(state.account || state.error) && <StopAll session={state.account?.session ?? null} onDone={state.refresh} />}
  </>;
}
```

Both halves matter. With the key, one wallet's question and answer never stand over another's. And what stops all agents (`useStopAll`) is drawn outside it, because its own refresh starts the desk anew and its answer would be lost.

| `phase` | Draw |
|---|---|
| `"checking"` | shapes, "Checking connection" |
| `"unread"` | `error`, `role="alert"`, and Refresh (`refresh`, off while `busy`). No figure, no book: a failed reading clears what was there |
| `"signed-out"` | signing in (`onDone` is `refresh`). "Sign in to manage your account. Trading access is approved by an administrator." "Have an access code?" goes to `/perps/join` |
| `"needs-setup"` | "Request access" to `/perps/join`, "Already approved? Set up wallet" to `/create?for=perps` |
| `"connected"` | the account and the book |

**The account** (only when `hasAccount`)

| Name | Type | What it is |
|---|---|---|
| `report` | `PerpsReport \| null` | The worker's own words. Null: every figure below is "Not reported", never 0 |
| `report.collateralMicro`, `report.openNotionalMicro` | text of millionths, or null | Draw through `perpsMoney(…)` from `terminal/perps-client`, which knows null |
| `report.stopsMissing` | `number` | Positions without a stop. More than 0 is bad news |
| `report.entriesHalted` | `boolean` | "Close all has halted new entries. An explicit practice reset is required to start a new book." |
| `report.incident` | `boolean` | "The worker reports an incident. Review its status before changing the book.", `role="alert"` |
| `report.blocker` | `string \| null` | "Entry status: …" |
| `report.mode`, `report.venueReadAt`, `report.protectAt` | text, two times in ms or null | Behind a fold: "Worker rail", "Venue report", "Protection checked". Null is "not reported" |
| `account.status` | | "Worker heartbeat": `heartbeatUnread` "could not be read"; else `workerAliveAt`, seconds, null "not reported". `workerStale === true`: "This worker is overdue; its report may be stale." |
| `accountKey` | `string \| null` | The Perps account's address, whole |

**The book:** `bookPhase`

| `bookPhase` | Draw |
|---|---|
| `"loading"` | "Loading the worker's report…" |
| `"not-said"` | "The worker has not reported its book yet. This does not mean there are no positions." |
| `"unreadable"` | "The book could not be read. Positions and balances are unknown." |
| `"empty"` | "No positions in this report." |
| `"positions"` | `report.positions`: `market`, `side`, `baseAmount`, `leverage` (null "Unknown"), `entryPrice`, `markPrice`, `marginMicro`, `unrealizedMicro`, `stopTrigger`, `liqPrice`. A null is "Not reported" |

**What was recorded:** `activityPhase` is `"failed"` (`data.activityError`), `"loading"`, `"unreadable"` ("Activity could not be read. An empty list would not be evidence of no trades."), `"empty"` ("No recorded fills or funding in the last 30 days.") or `"items"`. An item of `data.activity.items` is a fill (`timeMs`, `market`, `effect`, `side`, `sizeExact`, `priceExact`, `feeMicro`, `realizedMicro`) or funding (`paymentMicro`). Under the list, when they hold: `data.activity.unknownRows` "… rows could not be interpreted.", `data.activity.truncated` "Only the latest activity is shown." `ledgerView`, `setLedgerView`: which of the two lists is open.

**The market**

| Name | Type | What it is |
|---|---|---|
| `market`, `setMarket`, `symbol` | `"BTC-PERP"`, function, `"BTC"` | One of `LIGHTER_MARKETS_V1` (`@merrymen/core`) |
| `windowKey`, `setWindow`, `windowLabel` | `"24h" \| "7d" \| "30d"`, function, `"24H"` | |
| `chartPhase` | `"failed" \| "shown" \| "unavailable" \| "loading"` | `"failed"`: `data.chartError`. `"unavailable"`: "Market history is unavailable while your account is being verified." |
| `chart` | `ChartResponse \| null` | For `usePerpsChart({ data: chart })`. Only of this market and this window |
| `summary` | `{ last, high, low, changePct } \| null` | "Last candle", "24H window change", "Window high", "Window low". `last` is a candle that is over: never call it the price now |

**Closing, and starting over**

| Name | Type | What it is |
|---|---|---|
| `askClose(market)`, `askCloseAll()`, `askReset()` | functions | Each only opens the question. Off while `actionsBlocked`. Only when `hasAccount` |
| `review` | `{ account, action } \| null` | The question. `action.kind` is `"close"` (with `market`), `"close-all"` (with `unread`) or `"reset"` |
| `reviewPanel` | ref | On the element that holds the question, with `tabIndex={-1}`, `role="region"` and a name. The focus goes there by itself |
| `confirm()`, `cancelReview()` | functions | "Confirm practice action" and "Cancel", both off while `sending` ("Sending…") |
| `message` | `string` | What to say now, `role="status"` |
| `command` | `{ id, state, kind } \| null` | What was asked for. Show the `id`: "Command reference" |

1. The question comes whole before the press, with the address `review.account.status.grant?.smartAccount`.
   - close: "Close X?", "The worker attempts the exit using its current book and prices. This is a request, not a guaranteed fill."
   - close all: "Close all practice positions and halt entries?", the same sentence, and when `action.unread` also "The report is unreadable. Close all asks the worker to close every book it holds; this build supports paper only." It stays possible when the book cannot be read.
   - start over: "Reset this practice book?", "This starts a new simulated accounting epoch, clears practice positions and lifts the Close-all entry halt. Recorded history remains. It does not change your Spot book or enable live trading."
2. `confirm()` reads the account again, compares it with the one in the question, and sends once. A lost answer is said as unknown ("It may still run."). Never offer it a second time by yourself.
3. Then the worker is asked every five seconds, and `message` follows: queued, running, done with its own words, or expired. "Queued" is not "closed". A position goes when a later `report` no longer has it, never on the press.

---

### `usePerpsGrant`: the Perps permission

`usePerpsGrant({ offered, signer })`. `signer` is the wallet that signs, or null. A hook cannot be called sometimes, so it takes two small components:

```tsx
const Permission = (p: { offered: boolean }) => PRIVY_BETA ? <WithPrivy {...p} /> : <Paper {...p} signer={null} />;
const WithPrivy = (p: { offered: boolean }) => <Paper {...p} signer={usePrivyOwner()} />;
```

`PRIVY_BETA` is in `terminal/HostedControls`, `usePrivyOwner` in `terminal/usePrivyOwner`.

There is no single phase. Draw, in this order, whatever holds:

| When | Draw |
|---|---|
| always | "A separate account owned by your protected signing wallet. This paper permission cannot spend on-chain. No deposit or live trading is required.", and the way to `/perps/join`: "Your invitation requests access; an administrator must approve it." |
| `!offered` | "Paper Perps creation and renewal are disabled on this server. Withdrawal and recovery remain available." Fields and buttons are there, and off |
| `reading && !account` | "Checking your wallet…" |
| `readError` | the sentence, `role="alert"` |
| `signedOut` | signing in, `onDone` is `refresh`. Nothing below it but the way out |
| `account && !signedOut && !signer` | "Your protected signing wallet is not ready." and "Sign in with the account that owns this wallet and wait for it to become ready.", without `PRIVY_BETA` "Protected wallet sign-in is not configured on this installation." |
| `saved` | its account (`saved.smartAccount`), its owner, "Permission expires …" (`saved.expiresAt`, seconds) |
| `account && !signedOut` | the five limits, `RENEW_EVERY_TIP` (`@merrymen/core`), the monthly offer, the box, the button |
| `retryOffered` | "Retry saved permission activation": `activate()`, off while `cannotActivate` |
| `stopPending` | "A stop is waiting for its answer. Creating, renewing and activating a permission resume when it arrives." |
| `status`, `message` | both `role="status"`. `status` is the step it is at, `message` how it ended |
| always | the way to `/withdraw?wallet=perps` |
| `account \|\| readError` | what stops all agents, with `onSend={stopSent}`: from that press on, the key shown here is not offered again |

| Name | Type | What it is |
|---|---|---|
| `caps`, `typeCap(key, typed)` | text per limit, function | Off while `busy \|\| !offered` |
| `CAP_FIELDS` | `[key, words, least, most][]` | `perTradeUsdg` 1 to 100,000 (starts at 25), `dailyUsdg` 1 to 100,000 (100), `expiryDays` 1 to 90 (30), `maxDrawdownPct` 1 to 50 (10), `maxOpsPerDay` 1 to 10,000 (48). When renewing they start as they were signed |
| `offerMonthly`, `monthlyNote`, `monthlyChosen`, `renewMonthly()` | `boolean`, `string`, `boolean`, function | Only when the signed one is shorter than a month. The press changes the days in the field and nothing else; off while `busy \|\| !offered \|\| monthlyChosen` |
| `ack`, `setAck` | `boolean`, function | The box. First: "I understand this is simulated trading and my sign-in controls the separate Perps wallet." Renewing: "I want to replace this Perps permission with the limits above. Recovery access stays with the same owner." |
| `sign()`, `cannotSign`, `busy` | function, `boolean`, `boolean` | One button: "Create Perps wallet", with `saved` "Renew Perps permission", while it runs "Working…" |
| `savedRead` | `boolean` | This browser's own copy was looked for. Until then `cannotSign` holds: a first one is not made before we know that there is none |

**What `sign()` does, in this order.** `status` names the steps as they come; show those words, make up none:

1. It asks whether practice Perps is offered here, reads the account again and checks the five limits.
2. The wallet that signs must own what is saved, and what is saved must be what the server has.
3. Renewing: the new permission is tried out, and the fee for ending the old one is looked for, before anything is stopped. Then the first questions once more.
4. The old one is copied for getting money out and marked as replaced, then stopped, then ended on the chain, where it needs that.
5. Only now the new one is signed, saved and handed over, and before the handing over everything is asked again.

- A stop pressed anywhere in this tab ends it at once. So does another login, another wallet or leaving the page.
- If it fails after step 4, `message` begins with "The old Perps permission was stopped. Its saved recovery record was kept." Show all of it.
- "Permission activated" is said by `message` and by nothing else. It may also say that the permission is signed and saved but its activation is not confirmed; then `retryOffered`.
- Never take this component away, and never give it a new `key`, while `busy`. Hold the page with the frame's `lock(…)`.

---

### `usePerpsSettings`: the Perps settings

`usePerpsSettings({ offered })`. A store of its own, not the pack's, and each press saves at once.

| When, in this order | Draw |
|---|---|
| always | "Settings apply only to your Perps wallet. Leverage magnifies simulated gains and losses. The signed grant remains an additional limit." |
| `accountError` | the sentence, `role="alert"` |
| `signedOut` | signing in, `onDone` is `refresh` |
| `!account && !accountError` | "Loading your account…" |
| `offOnly` | only "Switch entries off": Perps is not offered and the settings did not read, and the way off is still there |
| `ours` | the settings. Null: none are shown, also not somebody else's |
| `message` | `role="status"` |
| always | "Reload settings": `reload()`, off while `busy` |

| Name | Type | What it is |
|---|---|---|
| `ours.values` | what was saved | `perpsEnabled`: "New entries: enabled" or "off". `perpsDriver`: which rules |
| `save(true)` | function | "Enable entries". Off while `busy \|\| !offered \|\| ours.values.perpsEnabled === true`. Sends the switch and the chosen rules, nothing typed |
| `save(false)` | function | "Switch entries off". Off **only** while `busy`. Whatever else is broken, this stays |
| `save()` | function | "Save risk settings": the markets, the rules if changed and the figures that were typed. Off while `busy \|\| !offered`. "Saving risk settings never switches entries back on. Close all's halt is lifted only by an explicit practice reset." |
| `driver`, `setDriver` | `string`, function | `"perp-trend"` "Deterministic trend rules", `"manual"` "Manual — no automatic entries". Any other saved one is shown as "Unsupported stored driver" and cannot be chosen |
| `markets`, `toggleMarket(key, on)` | `string[]`, function | "Markets the worker may open", out of `LIGHTER_MARKETS_V1` |
| `text`, `typeField(key, typed)` | what was typed, function | In the field stands `text[key] ?? String(ours.values[key] ?? SETTINGS_DEFAULTS[key])` |
| `message` | `string` | Why it was not saved, what the server left out, or what was saved |

After every save that was taken the settings are read again. Two things follow. `message` is emptied together with the old reading, so keep the last sentence yourself if it is to be read. (What the server left out is there again as soon as they are read, until the next save or Reload.) And figures that were typed but not saved are gone after `save(true)` and `save(false)`: keep "Enable entries" away while `Object.keys(text).length > 0`, or say it before. Never keep "Switch entries off" away.

The ten figures are `FIELDS` (`[key, words]`), their limits `PERPS_NUM_BOUNDS` (`@merrymen/core`):

| Key | Today's words | Default · allowed |
|---|---|---|
| `perpsMaxLeverage` | "Maximum leverage" | 2 · 1 to 10 |
| `perpsPerTradeUsdg` | "Maximum opening notional (USDG)" | 25 · 10 to 100,000 |
| `perpsMaxOpenNotionalUsdg` | "Total open notional limit (USDG)" | 50 · 10 to 100,000, not less than one trade |
| `perpsMaxCollateralUsdg` | "Collateral limit (USDG)" | 30 · 5 to 100,000 |
| `perpsMaxOpensPerDay` | "Maximum opens per day" | 4 · 1 to 50 |
| `perpsStopLossPct` | "Stop distance (% of price)" | 5 · 1 to 25 |
| `perpsTakeProfitPct` | "Take-profit distance (%; zero means none)" | 0, none · 0 to 500 |
| `perpsLiqBufferPct` | "Liquidation buffer (% of entry)" | 2 · 1 to 50 |
| `perpsMaxSlippageBps` | "Maximum slippage (basis points)" | 50 · 5 to 300 |
| `perpsStopSlipBps` | "Stop slippage (basis points)" | 200 · 50 to 450 |

`perpsEnabled` is off, `perpsMarkets` are BTC-PERP and ETH-PERP, `perpsDriver` is `perp-trend` until somebody saves something else.

**The server** (`PUT /api/settings?wallet=perps`) takes only these keys and names every other one in `ignored`. Switching off is never refused, even when the rest of the same save is. Switching on is refused when the settings were changed meanwhile (`expectedVersion`), without an administrator's yes, and after a stop. The hook knows all of it; what comes back is `message`.

---

### The Solana hut: which hook does what

Another wallet, on another chain, for SOL against USDG. It opens only where the app was given `solana`. Without it `/solana` is a page that does not exist (inside the app `hereOf` leads Home), and the server refuses every `/api/solana` request, so there is nothing to draw. It also needs the protected sign-in: ask `privyEnabled()` (`lib/privy-client`) first, else "Protected wallet sign-in must be configured before using Solana."

| Piece | Hook | Drawn when | `key` |
|---|---|---|---|
| the account, buying and selling, limits, the permission for real money | `useSolanaDesk({ onSignedIn })` | always | the shell's `epoch` |
| trading by itself | `useSolanaAutomation` | there is a `binding` | `strategy-${signer.did}` |
| revoke, withdraw, resume | `useSolanaOwnerActions` | `ownerControls` | `owner-${signer.did}` |
| the owner key | `useSolanaRecovery` | `recoveryCard` | `recovery-${signer.did}` |

- `onSignedIn` is `invalidateOwnerView` of `useShell`: signing in here can change whose app this is.
- The keys are needed: another login must never find the typed amount, the review or the answer of the one before.
- **Amounts are text** in the smallest unit: USDG has 6 places, SOL 9. Draw them with `displaySolanaAmount(raw, places)` or `displaySolanaAmountOrNull` (`lib/solana-amounts`), never through a `Number`.
- **It reads when the hut opens, after a press that was taken, and when `pressRefresh` is pressed.** There is no clock for it. Add none: the server paces the readings and says so. Every reading puts the saved limits back into the fields, so what was typed there and not saved is gone.
- **One thing at a time.** While `busy` is true every `press…` does nothing, so everything is really off. Call the `press…` names. `previewTrade`, `placeTrade`, `signRegistration` and the others without "press" skip that guard; leave them alone.
- **Clocks never wait for a movement.** A quote lives for seconds, a review 45 seconds, and both count while something is still flying in. Draw the figures and the button at once.

---

### `useSolanaDesk`: the Solana account

| `phase` | Draw |
|---|---|
| `"signed-out"` | "Sign in with the same account you use for Robinhood Chain.", with `accountLogin` also "Your Merrymen account signs in with …" (`solanaAccountLoginText(accountLogin)`). Signing in, `onDone` is `signedIn` |
| `"refused"` | the sign-in repair, in place of everything else. `signInRefusal.problem` says which |
| `"account"` | all the rest |

**The sign-in repair.** Two logins must be one: the app's and the wallet's. Nothing switches by itself.

| `signInRefusal.problem` | Draw |
|---|---|
| `"signed-out"` | "Finish signing in", "Confirm this browser's sign-in to open your Solana account." Signing in, `onDone` is `signedIn` |
| `"expired"` | "Sign in again", "Your wallet sign-in on this browser has expired." The button is `onSignOut`, off while `signingOut` ("Signing out…") |
| else | "Two different sign-ins": "You're signed in to Merrymen with {`solanaAccountLoginText(account)`}, but this browser's wallet sign-in is {`signer.login`, or "a different login"}. Solana needs both to be the same login." `account` is `signInRefusal.account ?? accountLogin`. First button `onSignOut`: "Sign in with X" (`LOGIN_NAMES[account.provider]`; with a wallet or nothing known "Sign in again"). Second `onSwitch`: "Use this wallet sign-in instead"; then `switching` is true and signing in stands there, `onDone` is `signedIn`. Before the press, by `signInRefusal.loginHasAccount`: "Using the wallet sign-in opens the Merrymen account of {login}, everywhere on the site." or "Using the wallet sign-in starts a new, empty Merrymen account for {login}. The account you're signed in to now stays as it is." |

`error` stands in each of them, `role="alert"`.

**The account, in this order**

| When | Draw |
|---|---|
| always | `error` (`role="alert"`), `notice` (`role="status"`: that it should wait a moment, or that something worked) |
| `status === null` | not read yet, or not readable. Say neither "no account" nor a figure. Refresh is `pressRefresh` |
| `otherLogin` | `SOLANA_OTHER_SIGN_IN` (`lib/solana-sign-in`): this wallet belongs to another login. No setting up |
| no `binding` | setting up |
| `binding && !sameWallet` | the wallet's address and "Connect the exact embedded wallet shown above before signing a permission." It stands first (`walletFirst`). What is there can be seen; nothing can be signed |
| `binding.requestedMode === "paper"` | the practice account |
| `"live"` | real money |

**Setting up, in one press**

| Name | Type | What it is |
|---|---|---|
| `startSetup()`, `cannotSetUp` | function, `boolean` | "Set up my account". Before the press: "One press sets everything up: a Solana wallet of your own, protected by your sign-in, and a paper portfolio of {`cashShown`} USDG with sensible limits you can change any time. You approve one signature, to prove the wallet is yours." |
| `setupStep` | `"wallet" \| "verify" \| "limits" \| "portfolio" \| null` | Where it is; the words are `SETUP_LABELS[setupStep]`. A press after a failure goes on from there |
| `signer.ready` | `boolean` | False: "Connecting your protected wallet…" |
| `signer.ambiguous` | `boolean` | "Multiple embedded Solana wallets are connected. Select the intended owner before continuing." |
| `initialCash`, `setInitialCash`, `pressCreate` | text, function, function | Only when there is a `binding` and `status.runtime?.paper` is null: "Starting balance (USDG)" (1,000) and "Create portfolio" |

**The practice account:** `status.runtime.paper`

| Name | Type | What it is |
|---|---|---|
| `.cashRaw` | USDG | What is there in dollars. The hook has no worth of the whole: do not add SOL to it |
| `.positions` | `{ mint, amountRaw, decimals }[]` | What is held. `mint === WSOL` is wrapped SOL. `openPositions(n)` says the count |
| `bookStats` | `string[]` | "Started with …", "Realized P&L …", ready to draw. Below them: "Results exclude network fees and account rent." |
| `.trades` | newest first | A line each: `paperTradeLine(trade, paperLots)` |
| `sellAll(position.amountRaw)` | function | "Sell all", only at wrapped SOL. It fills the form and brings `#solana-trade` into view. It sends nothing |

**Buying and selling**

| Name | Type | What it is |
|---|---|---|
| `side`, `chooseSide(next)` | `"buy" \| "sell"`, function | "USDG to spend" or "Wrapped SOL to sell" |
| `amount`, `typeAmount(typed)` | text, function | Any change of side or amount throws the quote away |
| `quick`, `fillAmount(divisor)`, `QUICK_SHARES` | `{ raw, held, decimals } \| null`, function, `["25%", 4n] …` | The most one trade may be, and what is held. The buttons only fill the field. Off while `quick.raw <= 0n`. The last one is "All" when selling |
| `pressPreview`, `cannotPreview` | function, `boolean` | "Preview trade". Off without saved limits, after a `receipt`, and with real money while it may not buy (`live.ready`) or not sell (`live.canExit`). While `mode !== binding.requestedMode`: "Save the trading mode above before trading in it." |
| `preview`, `quoteFresh` | `{ quote, deadline, movedFrom? } \| null`, `boolean` | The quote, and whether it still holds |
| `pressPlace`, `cannotPlace` | function, `boolean` | "Place trade", live "Place live trade" |
| `receipt`, `receiptAmounts(receipt)`, `invalidate()` | the answer or null, `string \| null`, function | How it ended; "Start a new trade" |

1. Preview, always. "Slippage limit: 0.5%." stands above it.
2. The quote: "Minimum received: …" (`preview.quote.minOutAmount`, 6 places when `preview.quote.outputMint` is `SOLANA_USDG_MINT`, else 9; `tokenLabel(mint)` has the name) and "This quote is valid for about {`secondsUntil(preview.deadline)`}. The trade is quoted again when placed, with the same 0.5% slippage limit; the receipt shows the minimum actually enforced." With `movedFrom` it is "This minimum is valid …".
3. `quoteFresh` is false: "This quote expired. Preview again to see a current minimum before trading." No old figure stays beside a button.
4. Place sends exactly the minimum that was seen. If the price moved, nothing is sent, and there is a new `preview` with `movedFrom`: "The price moved, so nothing was sent. The current quote guarantees at least {new}, below the {`movedFrom`} you previewed. Place the same trade at this new minimum, or preview again.", and the button says "… at the new minimum". Never press it for them.
5. `receipt`: practice "Trade recorded."; real "Live request recorded: {`receipt.status`}." with its link. **Recorded is not bought.** Then `receiptAmounts(receipt)`, and the form is off until "Start a new trade".
6. When an answer got lost the same trade can be placed again: it carries the same number and cannot count twice. Only a change of side or amount, or `invalidate()`, makes it another trade. So never clear the form by yourself after an `error`.

**A lot that nobody buys** (practice only). At any lot that is not wrapped SOL: "Check for write-off", `pressCheckDust(position)`. Only if the market quotes nothing for the whole of it, `dustOffer(position)` is not null: "No route buys back this whole lot: the market quotes nothing for it, so it cannot be sold." and "Write off…" (`askWriteOff(offer)`). With `offer.confirming`: "Write off this whole lot of {amount}? It is booked at zero: removed from your portfolio at no value, which frees its position slot. This cannot be undone.", "Write off at zero" (`pressWriteOff`), "Keep it" (`keepLot`). The check needs limits that still run. Lots held and `binding.limits.expiresAtMs` past: "Your saved limits expired at {`permissionExpiry(binding.limits.expiresAtMs)`}. Checking a lot for write-off previews selling all of it, which needs current limits: save new limits above, then check it."

**Limits**

| Name | Type | What it is |
|---|---|---|
| `limitsFolded`, `limitsSummary(binding.limits)`, `changeLimits()` | `boolean`, `string`, function | True: one line and "Change limits". False: the form |
| `usage`, `dailyRaw`, `usedShare` | `{ usedRaw, trades } \| null`, `bigint`, 0 to 100 | "Last 24 hours: … of … USDG traded · … of … trades." `usage` null: not readable, draw neither line nor bar |
| `limitsExpired`, `pressRenew` | `boolean`, function | "Your limits expired at {`utcMinute(binding.limits.expiresAtMs)`}. Trading resumes once they are renewed.", "Renew for 7 days". Practice only |
| `perTrade`, `daily`, `ops`, `drawdown`, `duration`, each with its `set…` | text | "USDG per trade" 10, "USDG per 24 hours" 50, "Trades per 24 hours" 20 (1 to 96), "Maximum drawdown (%)" 20 (0.01 to 100), "Permission duration (hours)" 168 (up to 168; real money starts at 24) |
| `perTradeSol`, `dailySol`, each with its `set…` | text | Only while `mode === "live"`: "SOL sold per trade" 0.1, "SOL sold per 24 hours" 0.5 |
| `offersLive` | `boolean` | Whether there is a choice at all. False: no switch, and no word about real money |
| `mode`, `chooseMode(next)` | `"paper" \| "live"`, function | "Paper · simulated funds", "Live · real funds". It fills only what nobody saved or typed |
| `liveClosed`, `liveCaps` | `string \| null`, caps or null | Why real money is shut: say it, unless it is `SOLANA_LIVE_NOT_OPEN` (`lib/solana-live-caps`), which is no news. "Live limits on this platform are {`solanaLiveCapsText(liveCaps)`}." |
| `consent`, `setConsent` | `boolean`, function | The box, only for real money: "I authorize real Solana trades within these limits after registering the permission with my wallet." |
| `pressSaveLimits`, `cannotSaveLimits` | function, `boolean` | "Save limits", with `offersLive` "Save Solana mode and limits" |

Before saving for real money, also: "Sales back to USDG count against these USDG limits as buys do, and against the SOL sold limits. So a buy is refused once it would leave too little of them to sell your whole SOL position within the same 24 hours: a day's buys stop at about half the USDG limit. Withdrawing is never limited." and "Each live trade must be worth at least 1 USDG; only a sale of your whole SOL position may be smaller. Set at least 1 USDG per trade, and SOL sold per trade worth at least 1 USDG: registering checks it against the independent SOL price." After it: "Saved preference: {`binding.requestedMode`}. A saved live preference becomes executable only after a verified wallet permission."

Below the hours: "Solana permissions last at most 168 hours (7 days): the Solana vault program enforces that limit. Robinhood Chain permissions last 30 days unless you pick another length, and you renew them yourself."

**Real money: what is there.** `live` is `status.runtime.live`.

| Name | What to draw |
|---|---|
| `live.ready` | "Registered permission ready." or "Live trading is not active yet." |
| `live.blockers`, `live.warnings` | Every sentence, as written. Blockers are what stops trading |
| `binding.limits` | "Sales are limited to {`perTradeWsol`} SOL per trade and {`dailyWsol`} SOL per 24 hours, whatever the price." Only when both are there |
| `live.balances` | `cashUsdg` and `wsolRaw`, "observed at slot …". Null: not read, no figure |
| `liveBook` | "Recorded realized P&L", "Network fees" (`realizedPnlUsdgRaw`, `networkFeesLamports`). `quarantinedWsolRaw` not `"0"`: "… wrapped SOL arrived outside your recorded trades. It is held aside: never traded, never counted in performance, and you can withdraw it." `unresolvedFeeCount` above 0: "Network fees are incomplete for … expired submission(s). Their swaps are proven not executed; the recorded fee total excludes unknown fees. Reserved fee allowance: … SOL." (`reservedUnknownFeeLamports`) |
| `live.pending` | "… trade(s) awaiting final confirmation. Refresh to reconcile the saved request." |
| `live.history` | `requestId`, `status`, `signature` with its link |
| `live.ownerTransaction` | The last revocation or withdrawal: "Owner transaction: {`status`}.", and with `revoke`: "Revocation signed beside it: {`revoke.status`}.", each with its link |
| `live.feePayer` | `FEE_PAYER_LEVELS[level]`: "Merrymen pays your trades' network fees from it; your owner wallet pays only for owner transactions." |
| `live.vault`, `live.programId`, `programTrusted` | The two addresses. With a `programId` and not trusted: `SOLANA_UNRELEASED_PROGRAM` |
| `depositAddress` | **Only this one is shown as the place to send money to**, whole, with Copy: "Send USDG on Solana to this verified USDG token account", "Deposit USDG only. Direct wrapped SOL deposits have no recorded cost basis and cannot be traded by this session." Null: no address, whatever else is there. Beside it: "The initial live market is USDG ↔ wrapped SOL. Deposit only after the program and vault have been verified." |
| `depositPaused` | "Buying is paused for this account, so no deposit address is shown: USDG sent now could not be traded. Exits, revoke and withdraw still work." |

**Real money: the permission, in two steps**

| When, in this order | Draw |
|---|---|
| `registration` | "The permission you signed" (`registration.limits`), "Keep this page open while finalization completes. Retry activation with the existing registration.", and the button "Finish permission registration" |
| `review` | the review: "Review before your wallet opens: the prepared permission encodes these limits" (`review.limits`), then the fee, `review.terms.priorityFeeLamports`: "It carries a priority fee of … SOL (at most … SOL), paid by your owner wallet with the signature fee so it lands under congestion.", for `"0"` "It carries no priority fee: your owner wallet pays only the network signature fee."; then `review.requiredLamports` and `review.ownerLamports`: "To send it your owner wallet must hold at least … SOL (it holds … SOL), including rent for any vault and token accounts it opens."; and "Nothing has been signed yet. Sign within about N seconds, or register again to prepare a new one." Buttons "Sign permission with my wallet" (`pressSign`, off while `cannotSign()`) and "Discard prepared permission" (`discardReview`, off while `busy`) |
| else | "Your wallet will be asked to sign these saved limits" (`binding.limits`), and the button "Register bounded trading permission" |
| `!registration && !review && reviewLapsed` | "The prepared permission was not signed in time, so it was discarded. Nothing was signed. Register again to prepare a new one." |
| `!registration && binding.limits && registerBlock()` | that sentence: why it cannot be registered now |

- The first and the third button are one: `pressRegister`, off while `cannotRegister()`. With a `registration` it sends **the same signed bytes** again and never signs a second time. `cannotRegister` and `cannotSign` are functions: call them on every drawing.
- The seconds: `Math.max(1, Math.round((review.deadline - Date.now()) / 1000))`. The hook redraws every second while `review` is there.
- Limits as sentences: "… USDG per trade and … USDG per 24 hours", "… SOL sold per trade and … SOL sold per 24 hours", "At most … trades per 24 hours", "Expires …" (`permissionExpiry(limits.expiresAtMs)`) "(in about … hours)", and "The …% maximum drawdown is enforced by the Merrymen trading service, not by the on-chain permission."
- What is reviewed was read out of the bytes, and the wallet signs exactly those bytes. So nothing on the page may change between the review and the signature.
- While `registration` is there this component must stay: the bytes and the key of the session live in it and nowhere else. Hold the page with the frame's `lock(…)`.

---

### `useSolanaOwnerActions`: revoke and withdraw

What the owner's own wallet can do to the vault: end every session, get the money out, switch buying on again. Drawn while `ownerControls` of the desk is true; that can be a practice account too, as long as something of its live time is left. Its own component, ``key={`owner-${signer.did}`}``.

It takes the desk's `ownerActions` as it is: `useSolanaOwnerActions(ownerActions)`. `recoveryOffer` of the desk only chooses one sentence below.

| Name | Type | What it is |
|---|---|---|
| `run(action)` | `"revoke" \| "resume-buys" \| "withdraw" \| "withdraw-sol"` | Asks the server to prepare it. **Nothing is signed.** A `review` comes back |
| `review`, `signReview()`, `discardReview()` | `{ action, request, fee, required, held, deadline } \| null`, function, function | What the wallet will be asked to sign, 45 seconds long. Then the wallet opens |
| `pending`, `pendingSays` | the signed one or null, `string \| null` | Signed, and nobody knows yet how it ended |
| `cannotAct`, `revokeHeld`, `othersHeld`, `cannotSignReview`, `cannotRecord` | `boolean` | Which button is off: everything with `cannotAct`; "revoke" also with `revokeHeld`; the other three also with `othersHeld` |
| `mint`, `setMint`, `amount`, `setAmount` | text, functions | What to withdraw, `SOLANA_USDG_MINT` (`packages/core/src/ids`) or `WSOL` (from `useSolanaDesk`), and "Amount to withdraw" |
| `solAmount`, `setSolAmount` | text, function | "Native SOL to withdraw" |
| `held`, `revokeNeeds`, `withdrawNeeds`, `short` | text or null, `boolean` | What the owner's wallet holds for the fees, and what it needs |
| `native`, `unsynced` | text or null | SOL that lies in the vault beside the book |
| `serverPending`, `serverPendingPhase`, `serverRevoke`, `serverRevokeWaits`, `anyServerPending`, `holds(kind)`, `check()` | | What the server still waits for, also from another device |
| `lapsed`, `cleared`, `result` | the action, `{ action, signature }`, `{ status, signature }`, each or null | A review that ran out; one that was settled; how the last one stands |
| `outside`, `setOutside`, `recordOutside()` | text, functions | Money that left the vault without this app |
| `error`, `notice`, `busy` | text, text, `boolean` | `error` is `role="alert"`, `notice` is `role="status"` |

**What stands there, in this order**

| When | Draw |
|---|---|
| always | "Your wallet must sign every revocation and withdrawal. Token withdrawals return to your own token accounts; native SOL returns to your owner wallet." |
| `held && revokeNeeds && withdrawNeeds` | "Your owner wallet holds {`held`} SOL and pays the network fees of these transactions. To revoke it must hold at least {`revokeNeeds`} SOL; to withdraw, up to {`withdrawNeeds`} SOL, since a withdrawal may open your token account. Merrymen adds a priority fee only from SOL beyond that, and this page signs none above {`sol(OWNER_MAX_PRIORITY_FEE_LAMPORTS.toString())`} SOL." |
| `short` | "That is too little to revoke. Send SOL to your owner wallet now, so you can revoke or withdraw in an emergency." `role="alert"` |
| `serverPendingPhase === "waiting"` | "Your {`kindName(serverPending.kind)`} is awaiting final confirmation on Solana. Until it is final, or its blockhash expires (usually within a few minutes), {`holds(serverPending.kind)`}." and "View it on Solana" |
| `serverPendingPhase === "stuck"` | With `ownerActions.confirmationUnavailable`: "Your … is awaiting final confirmation, and the server cannot read its outcome from Solana right now." Else: "Your … has been awaiting final confirmation for over 5 minutes, well past the minute or so its blockhash lasts: the server has not been able to settle its outcome." Then "Until it does, {`holds(…)`}, and this may not resolve by itself." Then, by `recoveryOffer`: `"send"` "Step 2 of the owner key card below revokes every session and withdraws your vault with your offline owner key, without this server.", `"plan"` "Step 2 of the owner key card below shows your vault and its session without this server.", null "Check it again later. If it stays this way, Merrymen has to fix how the server reads Solana: nothing on this page can settle it." |
| `serverRevokeWaits` | "Your revocation is awaiting final confirmation on Solana. Until it is final, or its blockhash expires (usually within a few minutes), the server prepares no other owner transaction, a revocation included." |
| `anyServerPending && !pending` | "Check owner transaction", `check` |
| always | "Revoke all Solana sessions" `run("revoke")` |
| always | "Withdraw to my wallet" `run("withdraw")`, with the choice USDG or Wrapped SOL and the amount |
| `unsynced && unsynced !== "0"` | "{`unsynced`} SOL was sent to the vault's wrapped SOL account without being wrapped. A wrapped SOL withdrawal wraps it first and can include it." |
| always | "Withdraw native SOL" `run("withdraw-sol")`, with its amount. With `native`: "The vault account holds {`native`} SOL above its rent reserve. It is never traded or counted in performance; withdraw it to your owner wallet here." |
| always | "Ask wallet to resume buys" `run("resume-buys")`: "Resuming buys keeps the existing risk limits and portfolio high-water mark. If the drawdown still exceeds your limit, buying pauses again." |
| folded | "Withdrew outside Merrymen?" with the long sentence of `terminal/SolanaOwnerActions.tsx`, the field "Withdrawal transaction signatures" (up to eight) and "Record these withdrawals", `recordOutside`. Nothing is signed or sent by it |
| `review` | "Review before your wallet opens: the prepared {`ACTION_NAMES[review.action]`} {`reviewedEffect(review.request)`}, and nothing else." The fee: "It carries a priority fee of {`review.fee`} SOL (at most … SOL), paid by your owner wallet with the network fee so it lands under congestion." or, without `review.fee`, "It carries no priority fee: your owner wallet pays only the network fee." `review.required` and `review.held`: what the wallet must hold, and holds. "Nothing has been signed yet. Sign within about {`secondsUntil(review.deadline)`}, or start it again to prepare a new one." Buttons "Sign with my wallet" (`signReview`, off while `cannotSignReview`), "Discard" (`discardReview`, off while `busy`) |
| `!review && lapsed` | "The prepared {`ACTION_NAMES[lapsed]`} was not signed in time, so it was discarded. Nothing was signed. Start it again to prepare a new one." |
| `pending` | `pendingSays`, and "Check existing owner transaction", `run(pending.action)` |
| `cleared && !pending` | "Check this {`ACTION_NAMES[cleared.action]`} on Solana", a link |
| `result` | "Owner transaction: {`result.status`}." and its link |

**Keep to this**

1. The order is: `run`, the review, `signReview`. The hook asks the server, reads the bytes, compares them with what was asked for, and only then is there a review. The wallet signs exactly those bytes. Never go from the button to the wallet.
2. After `signReview` there is a `pending`. `run(pending.action)` sends **the same signed bytes** again and never signs twice. While `pending` is there this component must stay: hold the page with `lock(…)`.
3. Signed does not mean it went out. Only `result.status` says how it stands, and only what the server read from Solana says it is final.
4. Revoke has its own rule. It stays possible beside a withdrawal that hangs; only another revocation holds it back. So `othersHeld` never switches it off.
5. The review counts down by itself. `secondsUntil` is in `@/world/logic/solana-permission`, the names and `sol` in the hook's own file.

---

### `useSolanaAutomation`: trading by itself on Solana

It keeps a share of the account in wrapped SOL and trades back to it. Its own component, ``key={`strategy-${signer.did}`}``, whenever there is a `binding`.

`useSolanaAutomation({ binding, api, refresh, workerOnline })`, all four from the desk.

| Name | Type | What it is |
|---|---|---|
| `open`, `setOpen` | `boolean`, function | Folded or not. It starts folded |
| `saved` | the saved plan or null | `{ enabled, targetSolBps, rebalanceBps, tradeUsdgRaw, intervalSeconds }` |
| `state` | `string` | Whether anything really carries it out. Always draw it, `role="status"` |
| `enabled`, `target`, `threshold`, `size`, `interval`, each with its `set…` | `boolean`, text | The fields. Without a plan: off, 50 %, 5 %, 1 USDG, 60 seconds |
| `save()` | function | Takes no event: the form's `preventDefault` is yours |
| `busy`, `error`, `notice` | `boolean`, text, text | While `busy` everything is off |

- Folded: with `saved?.enabled` "Keeps {`saved.targetSolBps / 100`}% in wrapped SOL, in trades of up to {`displaySolanaAmount(saved.tradeUsdgRaw)`} USDG, checked every {`saved.intervalSeconds`} seconds.", then `state`, then "Change strategy" or "Set up automation".
- Open, with the desk's `offersLive`: "Keep a target balance of USDG and wrapped SOL. The agent uses this account’s saved mode and trading limits. Switching modes disables the strategy until you enable it again." Without it: "Keep a target balance of USDG and wrapped SOL, within this account’s saved trading limits."
- The switch is "Enable autonomous trading", and with `offersLive` or real money also which: "… in paper mode" or "… in live mode" (`binding.requestedMode`). Real money is always named.
- The fields: "Target wrapped SOL (%)", "Rebalance threshold (%)", "Maximum USDG per strategy trade", "Check every (seconds)" (30 to 86,400).
- Real money: "Each live trade must be worth at least 1 USDG, so set at least 1 USDG per strategy trade. A rebalance worth less waits until it grows, checked once per interval."
- **Saved is not running.** `state` says "Waiting for Solana worker" when nobody is there to do it. Never draw an agent at work from `saved.enabled` alone.

---

### `useSolanaRecovery`: the owner key

The card with which someone gets their money out if Merrymen is not there any more. Drawn only while `recoveryCard` of the desk is there, as its own component, ``key={`recovery-${signer.did}`}``.

`useSolanaRecovery({ programId: recoveryCard.programId, exportKey: signer.exportKey })`

| Name | Type | What it is |
|---|---|---|
| `understood`, `setUnderstood` | `boolean`, function | The box: "I understand that anyone with this key can take my funds." It empties itself after an export |
| `open()`, `cannotExport` | function, `boolean` | "Export owner key with Privy". Privy shows the key in its own window. **This page never receives it** |
| `closed` | `boolean` | "Privy's export window is closed. If you copied the key, store it offline and clear your clipboard." |
| `sha` | `string \| null` | The released program's checksum. It chooses step 2 |
| `busy`, `error` | `boolean`, text | |

The words stay as they are in `terminal/SolanaRecovery.tsx`, all of them: this is the one card where a shorter sentence can cost somebody everything. In order:

1. What the key can do; `recoveryCard.owner`, `.programId` and `.vault` whole, and with `sha` "Released program binary SHA-256".
2. "Step 1: keep an offline copy of the key". The warning stands **before** the box and the button, whole, never behind a fold.
3. "This export only works while this site is up, so keep the offline copy before you need it."
4. Step 2, by `sha`. With it: "Step 2: recover without Merrymen" and the command that signs, `merrymen solana-recover --program {programId} --key-file - --send`. Without it: "Step 2: check your vault without Merrymen" and only the one that reads, `merrymen solana-recover --program {programId} --owner {owner}`. Never the first command while `sha` is null.
5. Before either: the line that puts the RPC address into `MERRYMEN_SOLANA_RECOVER_RPC` without typing it into a command.
6. No field for the key, anywhere, ever. And no other switches of that tool than those on today's card.

**Beside it, `solana-permission.ts`:** no hook, only functions. A drawing needs `secondsUntil(deadline)` ("12 seconds"), `permissionExpiry(ms)` (to the second, UTC) and `OWNER_MAX_PRIORITY_FEE_LAMPORTS`. The rest reads prepared bytes and says whether they are what was asked for; the hooks call it, a drawing never does.

---

### `useTelegramCreate`: making a Telegram bot

Telegram makes the bot, the owner says yes twice: in Telegram, and here. No token is ever seen or typed. Hosted only.

```ts
useTelegramCreate({ owner, hasBot, disabled?, onActiveChange?, onAvailableChange?, onConnected, onIntentMissing })
```

On Home it gets what [`useTelegramSetup`](#usetelegramsetup-and-useturnontelegram-telegrams-next-step) says, in the pack what "Telegram in the pack" under [`useSettingsForm`](#usesettingsform-every-setting-keep-and-undo) says. The two callbacks belong to the hook that owns the place; never write your own.

| Name | Type | What it is |
|---|---|---|
| `phase` | see below | Which picture |
| `intent` | `{ status, botUsername, … } \| null` | The setup that is running |
| `current` | `{ available, loading, busy, error, telegramUrl, refreshed, … }` | What was read |
| `begin()`, `confirm()`, `cancel()` | functions | The three presses. All off while `disabled \|\| current.busy` |
| `tryAgain()`, `checkSetup()` | functions | Read once more |
| `until(intent)` | `number` | When this setup ends, in ms: at most 30 minutes, on this device's clock |
| `ended` | truthy when it ended | `intent.status` is `"expired"`, `"cancelled"` or `"error"` |

Everything else it returns is its own.

| `phase` | Draw |
|---|---|
| `"signed-out"` | "Sign in to create a Telegram bot." |
| `"has-bot"` | nothing |
| `"checking"` | "Checking Telegram…" |
| `"failed"` | `current.error`, `role="alert"`, and "Try again" (`tryAgain`). With `intent?.status === "connected"` the bot is there and only the settings did not read: "Refresh Settings", the same press |
| `"unsure"` | "Checking whether your bot was saved.", with "Check setup" (`checkSetup`) and "Cancel" |
| `"waiting"` | `"waiting_telegram"`: "Approve the new bot in Telegram, then come back here." `"waiting_bot"`: "Pick a name for your bot in Telegram. This updates by itself." The link "Open Telegram" is `current.telegramUrl`; without one "Continue in the Telegram chat you opened, or cancel this setup and start again." And "Cancel" |
| `"confirm"` | "Telegram created @{`intent.botUsername`}. Check that this is the bot you just created." and "Connect @{`intent.botUsername`}" (`confirm`), off also when `until(intent) <= Date.now() \|\| hasBot`; busy "Connecting…". And "Cancel" |
| `"connected"` | "Bot saved. Refreshing Settings…", then with `current.refreshed` "Bot saved as @{`intent.botUsername`}. It answers once your agent is running; its link to open it appears below then." |
| `"ready"` | "Create your bot in Telegram, then confirm its username here. No bot token to copy." and "Set up Telegram" (`begin`); busy "Opening Telegram…". After one that ended: "That setup expired. Start again when you're ready." or "That setup didn't finish. You can start again." |
| `"unavailable"` | "Bot creation isn't available right now. You can connect an existing bot below." On Home a link to `/settings#telegram` |

**Keep to this**

1. `begin()` straight from the press, never after a movement, a wait or a question: it opens Telegram's tab, and a browser only lets a press do that. If the tab is blocked there is still the link, with `target="_blank" rel="noopener noreferrer"`.
2. The name of the bot stands beside the yes, always: it is the only thing that tells their bot from another one.
3. It reads by itself every 3 seconds while someone is in Telegram, and when the page is looked at again. Coming back needs no press.
4. **Saved is not listening.** The bot answers only when the agent's worker runs. Never say it is live here, never draw it talking.
5. One box at a time, mounted as long as it is active (`onActiveChange`). While it is active the pack cannot be kept; `useSettingsForm` sees to that when it gets the callbacks.

---

### `useXPosting`: posting on X

```ts
useXPosting({ owner: view.owner, hosted })
```

The other two props are for tests. Nothing here belongs to Keep and Undo: every press is its own save, and **no switch moves before the server said it did**.

There from the first moment: `phase`, `read`, `busy`, `note` (`{ text, alert }` or null: `role="alert"` or `"status"`), `load()`, and three refs, `root`, `dialog`, `lead`. In the last five phases of the table also `account`, `handle` and all the presses: ask `phase` first, TypeScript wants it too.

| `phase` | Draw |
|---|---|
| `"off"` | nothing: not hosted, or not known yet |
| `"checking"` | "Checking your X connection…" |
| `"signed-out"` | `COPY.signedOut` |
| `"failed"` | `COPY.unread` and "Try again" (`load()`). **Never "Connect"**: it may be posting right now |
| `"unavailable"` | `COPY.unavailable` |
| `"not-connected"` | `COPY.blurb`, or `COPY.blurbActive` when `account.repliesActive`; `COPY.connect` (`connect`); `COPY.caption`, which has to be read before that press |
| `"unnamed"` | "An X account is connected, but merrymen can't show which one. Disconnect it and connect again." and "Disconnect" (`disconnect`) |
| `"revoked"` | who is connected, `COPY.revoked`, and `COPY.reconnect` (`connect`) only if `account.available`, else `COPY.unavailable` |
| `"ready"` | everything below |

**Ready, from top to bottom**

| Piece | How |
|---|---|
| who | `connectedAs(handle)` and "Disconnect" (`askDisconnect`). With `confirmingDisconnect`: `disconnectAsk(handle)`, "Yes, disconnect" (`disconnect`), "Keep it" (`keepConnected`) |
| posting | `COPY.toggle`, stands at `account.postingEnabled`, press `onSwitch(next)`. Under it `postingFrom(handle)` or "Off. Nothing is posted until you turn this on." |
| answers | Only if `account.repliesAvailable \|\| account.replyEnabled`: `COPY.replyToggle`, `account.replyEnabled`, `onReplySwitch(next)`. Under it `replyHint(handle, account.repliesActive)`, or "Turn posting on to allow selected comment replies." Not available: `COPY.repliesUnavailable` |
| what it posts | Only if `account.prefs`: `COPY.helloAlways`; `COPY.buys` (`chooseBuys`) with `COPY.buysHint` and the link to `/settings#trencher-mode`; `COPY.casual` (`chooseCasual`) with `COPY.casualHint`, or `casualHintActive` when `account.repliesActive`; `COPY.perDay` with "Usual" and 1 to `account.perDayMax` (`choosePerDay(n)`, null is "Usual") and `COPY.perDayHint` |
| coming up | Only while `account.postingEnabled`: `account.upcoming`, each with its whole `body`, `KIND_LABEL[kind]`, "going out soon" once `dueAt` is past, else "goes out around …", the link `commentUrl(post)` if there is one, and `COPY.skip` (`skip(post.id)`, `aria-label={skipLabel(post)}`). None: `COPY.nothingWaiting` |
| posted | `account.recent`, with the time and "View on X" only if `STATUS_URL.test(post.url)` |

**The warning.** Switching on, posting or answers, writes nothing. It sets `asking`, and the warning names the account:

| | posting | answers (`asking.replies`) |
|---|---|---|
| title | `warningTitle(asking.handle)` | `replyWarningTitle(asking.handle)` |
| the sentence, first and strongest | `warningLead(asking.handle)` | `replyWarningLead(asking.handle, asking.active === true)` |
| then every line of | `asking.active ? ACTIVE_WARNING_BODY : WARNING_BODY` | `asking.active ? ANSWER_WARNING_BODY : REPLY_WARNING_BODY` |
| yes, `confirmWarning()` | `warningYes(asking.handle)` | `replyWarningYes(asking.handle)` |
| no, `closeWarning()` | `COPY.notNow` | `COPY.notNow` |

1. All lines, unfolded, before the yes. Draw them from `asking`, never from `account`: `asking` was fixed when the switch was pressed, so the text cannot change under the eyes of the one who reads it.
2. The focus goes to the sentence, never to the yes, so that a held Enter does not agree to something unread. With `dialog` on a native `<dialog>` and `lead` on the sentence (`tabIndex={-1}`) the hook does it, and Escape is yours: `onCancel` with `preventDefault()` and `closeWarning()`. Drawn some other way the hook sets no focus: put it on the sentence yourself.
3. Switching **off** is one press and asks nothing, also when `account.available` is false.
4. If another account is connected meanwhile the server refuses the yes and says so in `note`; the hook reads again and shows the new name.
5. `root` goes on the outermost element, in every phase. Inside a `<details>` the hook opens it for `#x-posting` and reads again whenever it is opened; without one it counts as open. While it is open and posting it reads every 45 seconds, so that "Coming up" is true: that list is the promise of the warning. Do not keep an old copy of it on screen, for a movement or anything else.
6. The words live in this file, and `places/settings/x-posting.test.ts` and the iPhone app hold them to the same sentences. Draw them as they are.

---

### `useLanguagePicker`: the language and the sound

| Name | Type | What it is |
|---|---|---|
| `open`, `toggle()`, `setOpen` | `boolean`, functions | A press outside and Escape close it |
| `box` | ref | On the outermost element: what is "outside" is measured from it |
| `current` | `{ tag, label, endonym }` | The language now: draw `endonym` |
| `tag`, `choose(tag)` | `LocaleTag`, function | One of the eleven of `SUPPORTED` (`@/lib/locale`) |
| `t` | | For `t("lang.choose")`, the name of the button |

1. **Every language in its own name** (`endonym`), each row with its own `lang={l.tag}`, and a sign that needs no reading in front. Who needs this cannot read the rest.
2. `choose` keeps it in a cookie of this browser and then **loads the whole page anew**. The pack's unkept changes would be gone: while `hasUnsavedChanges`, let them keep or undo first. The same language again does nothing.
3. It has to be reachable signed out and before anything else is understood.

**The sound** needs no hook of its own: `soundOn` and `toggleSound` of `useShell`. "Sound on" and "Sound off", and what it is for: "A short tone plays when an agent's real-money trade lands." Off until somebody switches it on, kept in this browser. The first press that switches it on must be a real press; the browser lets nothing else make a sound.

---

## Market, agents, trades

The rules under "For all of them" at the top hold here too. And these:

- **Two kinds of file.** `use…` is the working half of an old screen: its state, and what its buttons do. `market-rows`, `room-lines`, `board-rows`, `news-rows` and `owner-feed` are readers: new, plain functions without React, clock or request. Call the hook for what can be pressed, give the reader what was read, and draw what comes back. Its rows are in their order and their groups, with their words.
- **Everything that was read is in `useOwner()`** (`@/world/frame/frame`): `sources` are the answers as they came, `live` are today's lists made of them. Fetch nothing a second time.
- `nowMs` is `useNow(60_000)` from `@/terminal/clock`. Every time a reader takes or gives is in milliseconds, and its name ends in `Ms`. The old hooks and lists keep seconds: `nowSec`, `Seat.time`, `SwapRow.at`, `Thesis.at`.
- A reader makes new objects on every call. Put it in a `useMemo` over what it takes, and use a row's `id` as its `key`.
- `null` is a dash. It is never 0 and never "none".
- `words` is the sentence for the state. `""`: the rows speak for themselves.
- A coin **is** its address, and its page is `/t/<id>`. It opens for what is in `live.tokens`; for any other address `useOwner().token` is undefined and the page says so. Never look a coin up by its name or ticker: anybody may launch one called NVDA.
- Practice has a field, a list or a fold of its own. Never one count, one face or one flag for practice and real together.
- Names and words that people chose are plain text on the page, never HTML.

| You draw | You need |
|---|---|
| the Market: trending, new, stocks, bought, starred | [`readMarket`](#readmarket-the-five-lists-of-the-market) |
| "Most buyers in the last hour" | [`sortRows`](#sortrows-most-buyers-in-the-last-hour) |
| whether somebody may ask for a coin from here | [`mayAsk`, `sharedWith`](#mayask-and-sharedwith-may-they-ask-for-this-one) |
| the page of a coin or a stock | [`useCoin`](#usecoin-the-page-of-a-coin-or-a-stock) |
| its candles, the trades of its pool | [`useTvChart`](#usetvchart-its-candles), [`tokenActivity`](#tokenactivity-the-trades-of-its-pool) |
| what the scout read about coins | [`useAlpha`](#usealpha-what-the-scout-read) |
| finding a coin or an agent | [`useSearch`, `useSearchDialog`](#usesearch-and-usesearchdialog-finding-something) |
| the old table of what agents buy and hold | [`useMarkets`](#usemarkets-the-old-table) |
| Talk, round the fire | [`useRoom`](#useroom-the-group-chat), [`room-lines`](#room-lines-who-sits-there-and-what-was-said) |
| my own corner of the room | [`useRoomOwner`](#useroomowner-my-agent-in-the-room) |
| a pull that answers a line | [`useSwipeReply`](#useswipereply-a-pull-that-answers) |
| Just now | [`useFeed`](#usefeed-the-posts), [`readNews`](#readnews-just-now-as-sentences) |
| Ranking | [`useBoard`](#useboard-the-ranking), [`readRanking`](#readranking-its-groups-flags-and-words) |
| somebody's page | [`useAgentProfile`](#useagentprofile-an-agents-page), [`useGrowthChart`](#usegrowthchart-its-growth), [`useBookSwitch`](#usebookswitch-show-everybody-my-book) |
| a list of trades | [`useSwaps`](#useswaps-a-list-of-trades) |
| "$3.10 more than you put in", the belt | [`owner-feed`](#owner-feed-my-own-numbers) |
| my home, my page | [`useHome`](#usehome-my-home), [`useYou`](#useyou-my-page) |
| a Perps chart | [`usePerpsChart`](#useperpschart-a-perps-chart) |
| "4 min ago", "3 h old" | [`when.ts`](#whents-times-in-words) |

---

### `readMarket`: the five lists of the Market

```tsx
import { marketWords, readMarket } from "@/world/logic/market-rows";
import { useKeptIndex } from "@/world/logic/useKeptIndex";

const { sources, mine, account } = useOwner();
const nowMs = useNow(60_000), stars = useWatchlist(); // @/terminal/watchlist
const kept = useKeptIndex(sources.discoveries.body);
const market = useMemo(() => readMarket({
  sources, kept, starred: stars.ids, grant: account?.status.grant, nowMs,
  mine: (mine?.positions ?? []).map((p) => ({ token: p.token, names: [p.symbol, p.displaySymbol] })),
}), [sources, kept, stars.ids.join(), mine, account, nowMs]);
```

| Takes | Type | What it is |
|---|---|---|
| `sources` | of `useOwner()` | It reads `discoveries`, `market`, `theses`, `quotes`, `changes` |
| `kept?` | `KeptIndex \| null` | The last list of coins, for while the index refuses. Call `useKeptIndex(sources.discoveries.body)` where the list is drawn **and** once in a place that is always there (`keepIndex` is its rule) |
| `starred?` | `string[]` | `useWatchlist().ids`. Its `toggle(id)` hangs one up or takes it down, and throws where this device keeps nothing: then say "Could not save your watchlist on this device." |
| `mine?` | `{ token, names }[]` | The coins they have. Without it, nobody says that a new coin has the name of one of theirs |
| `grant?` | the permission | `account?.status.grant`. An older permission can sell fewer stocks again, so it can buy fewer. None: what one signed today would cover |
| `nowMs` | `number` | |

| Returns | Type | What it is |
|---|---|---|
| `trending` | `List<CoinRow>` | In the index's own order. [`sortRows`](#sortrows-most-buyers-in-the-last-hour) gives another |
| `fresh` | `List<LaunchRow>` | "New": launches of the last quarter of an hour that people trade, most addresses first |
| `stocks` | `List<StockRow>` | All of them, those that can be bought first. The rows are there even when no price was read |
| `bought` | `List<StockRow>` and `coins: NamedBuys[]` | "Agents bought", the last 24 hours. The stocks are the same rows as in `stocks`; the coins are below |
| `starred` | `List<AnyRow>` and `elsewhere: string[]` | In the order they were starred. `elsewhere`: the addresses of those that are in none of our lists now. They have no page until one of the lists has them again, so show the address and the star to take down |
| `cutShort` | `boolean` | The index stopped half way: there are more coins than these |
| `scout` | `"looked" \| "off" \| "no-answer" \| null` | Only after `"looked"` is a row without an `opinion` one that the scout passed over |
| `names` | `KnownName[]` | Every name we know, for `sharedWith` |

**A list is `{ state, rows }`.** `marketWords("trending" | "fresh" | "stocks" | "bought" | "starred", list.state)` is the sentence over the rows or in their place.

| `state.kind` | It means | Its words |
|---|---|---|
| `unread` | nobody has answered yet | "Looking up…" |
| `refused` | asked, and we could not be told | our trouble, said as ours. "It does not mean nothing trades." |
| `old`, with `atMs` | rows of an earlier answer | "As it was at 14:05." No asking from these, and until the index answers their pages do not open |
| `quiet`, with `looked` | the index answered, nothing passed our bar | "Nothing passed our bar today. We looked at 212 coins." |
| `no-scan` | only `fresh`: the launch scan failed | "We cannot say what has launched." |
| `unstarred` | only `starred` | "Star a coin and it hangs here. Kept on this device." |
| `empty` | read, and there is nothing | "No agent has posted a buy in the last 24 hours." and others |
| `ready` | rows of a fresh answer | `""` |

After `unread` and `refused`, let what hangs on the page hang as it was: a read that failed moves nothing. `THE_BAR` is the line under the list, once: "We list coins with $25,000 in the pool, …. A list, not advice."

**Every row**

| Name | Type | What it is |
|---|---|---|
| `id` | `string` | The address in small letters |
| `kind` | `"coin" \| "launch" \| "stock"` | |
| `label`, `name` | `string \| null` | 14 letters at most, and the whole name. Show the label **with** the address, always |
| `priceUsd`, `fdvUsd`, `poolUsd` | `number \| null` | Dollars. `fdvUsd` is "FDV" |
| `onCurve` | `boolean` | Still on its launch curve: `poolUsd` is then no money that somebody could sell into. Do not call it a pool |
| `bornAtMs` | `number \| null` | `ageWords(row.bornAtMs, nowMs)`: "3 h old" |
| `spans` | `Record<"m5" \| "h1" \| "h6" \| "h24", …>` | In each: `change` (per cent), `traded` (dollars), `buyers` and `sellers` (addresses, not people) |
| `sharedName` | `"stock" \| "official" \| "mine" \| "coin" \| null` | Somebody else has its name too |

| Only on | Name | What it is |
|---|---|---|
| a coin | `graduated` | It left its launch curve for a real pool |
| | `opinion` | `{ conviction, reason }` of the scout, or null. "An opinion, not a trade." |
| a launch | `symbol`, `trades`, `addresses` | Its ticker; how many trades, by how many addresses |
| | `progress` | Whole per cent: "64% of the way to a real pool". Its price is a dash |
| | `picture` | An address on our own server, or null |
| a stock | `symbol`, `fund` | Its ticker; a fund rather than one company |
| | `priceAtMs` | "Price from 3 h ago": `agoWords(row.priceAtMs, nowMs)` |
| | `today` | Per cent since the last session closed. Say "today", not "in 24 h" |
| | `halted` | `true`, `false`, or `null` for not read |
| | `canBuy` | This agent can sell it again, so it can buy it. "{name} can buy 14 of these" counts the rows where it is true; the rest are "to watch only" |
| | `bought`, `practice` | `{ slug, name, atMs }[]`, one agent once in each, newest first. `slug` null: no page to open |

**A coin that agents bought** (`bought.coins`). Most real buyers first:

| Name | Type | What it is |
|---|---|---|
| `id` | `string \| null` | Its address, from the trades themselves. Faces go on it as on a stock. Null: the posts cannot say which coin it was, so there is only a name: no face, no page |
| `label`, `name`, `sharedName` | | As on every row |
| `bought`, `practice` | `{ slug, name, atMs }[]` | As on a stock |
| `row` | `CoinRow \| LaunchRow \| null` | The same coin in `trending` or `fresh`: its price, age and pool, and what `mayAsk` takes. Null: in neither of them now, so show the address and open nothing |

---

### `sortRows`: "Most buyers in the last hour"

`sortRows(rows, order, span)` gives a new list. `order` is `"buyers" | "up" | "down" | "traded" | "newest"`, `span` is one of `SPANS`: `"m5" | "h1" | "h6" | "h24"` (5 minutes, 1, 6, 24 hours; there is no 4). Rows without the figure stand last.

- `spansFor(rows, order)`: the windows to offer, only those the index gave for at least one row. Empty for `"newest"`: then draw no window at all.
- `figureOf(row, order, span)`: what the row stands there for, or null.
- For `trending`, and for coins in `starred`. A stock has only `today`, a launch has none of them.

---

### `mayAsk` and `sharedWith`: may they ask for this one

`mayAsk(market, row)` is `true` only for a row with a price from a fresh answer, whose name nobody else has, that is neither money nor $MERRYMEN and, for a stock, one that this agent can sell again and that is not halted. While it is `false`, draw no way to buy: a pull or a tap opens the coin.

When it is false because of `row.sharedName`, `SHARED_NAME` stands where the yes would be: "Another coin has this name. I will not risk the wrong one."

An order carries a name and no address. So ask once more where the ticker is known, on the coin's own page and on a coin they already have:

```ts
const row = [market.trending, market.fresh, market.stocks].flatMap((l) => l.rows as AnyRow[]).find((r) => r.id === token.id.toLowerCase());
const other = sharedWith(market.names, token.id, [token.symbol, token.name]);          // to buy
const twin = sharedWith(market.names, position.token, [position.symbol, position.displaySymbol], "sell"); // to sell
const offer = row !== undefined && mayAsk(market, row) && other === null;
```

| `shared-name.ts` | |
|---|---|
| `sharedWith(known, id \| null, names, side = "buy")` | Who else has one of these names, or null. A sale is stopped only by a stock, an official coin or another coin of theirs |
| `calledWhat(symbol, name)` | What to call the coin of a trade: "PEPE", or "a coin called NVDA" when it only took that name. Null: it has none |
| `plainName(x)`, `nameKey(x)` | A name without letters that hide; the same key for "$Pepe" and "P E P E" |
| `addressOf(x)`, `knownAs(…)`, `TAKEN` | An address in small letters or null; used by the readers |

This is what the page can see. Whether **this agent** may buy it is the server's answer: `GET /api/eligible` in `SERVER.md`, asked once when the coin opens.

---

### `useCoin`: the page of a coin or a stock

`useCoin({ token, theses })`, in a component with `key={token.id}`. `token` is `useOwner().token`, `theses` is `live.theses`. When there is no `token`, `clockShell.tokenMissing(live.reads)` says why: `{ loading, unreadable, retry }`. Neither of the two: it is in none of our lists. Say "Check the address" only while the index answers. With `trending.state.kind` `"refused"` or `"old"` it is our trouble, and nothing is wrong with the address.

**The chart**

| Name | Type | What it is |
|---|---|---|
| `span`, `setSpan` | one of `WINDOWS` | "1H", "4H", "1D" (first), "5D", "1M", "ALL" |
| `kind`, `setKind` | `"candle" \| "line"` | Candles first |
| `bars` | `Bar[]` | `{ time (seconds), open, high, low, close }` |
| `chartWords` | `string` | What stands there while `bars` is empty. It tells our outage from a pool without trades |
| `loading`, `chart` | `boolean`, `{ state, reason, stale }` | `state` is `"ok" \| "none" \| "mismatch" \| "refused"`. While `chart.stale` is true, say it: "Showing the last prices we could read. The index is not answering right now." |
| `chartPoints` | `{ value, label }[]` | For a line, and for reading it with a finger |
| `riders()`, `pins()` | `{ name, slug, index }[]`, `Seat[]` | Who bought where: on the line, on the candles. Call `riders` only while there are bars. Both give a new list every time |
| `first`, `last`, `high`, `low` | `Bar`, `Bar`, `number \| null` twice | |
| `winPct`, `winDol`, `down` | `number \| null`, `number \| null`, `boolean` | Change over the window; `down` is only for the colour |
| `chartRevision`, `resetChart` | `number`, `() => void` | A new chart: use the number in its `key` |
| `priceLabel` | `"Close" \| "Quote" \| "Price"` | What the big figure is |

**The agents that hold it**

| Name | Type | What it is |
|---|---|---|
| `holders` | `"loading" \| "failed" \| "empty" \| "table"` | Which picture to draw |
| `seats`, `orderedSeats` | `Seat[]` | As they came, and in the chosen order. A `Seat` is `{ slug, name, handle, owner, strategy, position (dollars), pnlBps \| null, avgEntry, thesis, time (seconds), price, paper, basisSource }` |
| `sortBy`, `sortDescending`, `sortHolders(next)` | `"position" \| "return"`, `boolean` | The same word again turns it round |
| `holderCoverage` | `{ published, total } \| null` | "4 of 7 agents publish their positions." Say it with the list, or an agent that hides its book looks like one that holds nothing. `holdersFigure(holdersRead, holderCoverage)` from `@/terminal/token-holders` is how many hold it, or a dash |
| `holdersRead`, `holderError`, `holdersAttempt`, `retryHolders` | | The read itself, its sentence, and Try again |
| `symbolClash` | `boolean` | "Token symbols disagree, so agent reasoning cannot be matched to this token." |

`seat.paper` is practice, and `basisSource` says how good the entry price is: `"receipt"` settled, `"quote"` an estimate made before the trade, null not recorded. Say so with the price. Today `entryCaveat(seat)` from `@/terminal/bars` does, `""` when there is nothing to say.

**The rest**

| Name | Type | What it is |
|---|---|---|
| `starred`, `toggleWatch` | `boolean`, `() => void` | The star |
| `copied`, `copyId` | `boolean`, `() => void` | The address; `copied` for 1.2 seconds |
| `share` | `() => void` | |
| `actionMessage` | `string` | What came of the last press, in a `role="status"` |
| `activity` | `{ coin, evidence, loading }` | For `tokenActivity`, only when `token.kind === "memecoin"` |
| `watchlist` | `{ ids, toggle }` | The same stars as `useWatchlist()` |

---

### `useTvChart`: its candles

`useTvChart({ bars, seats, kind, down })`. It draws into your box and follows the finger.

| Returns | Type | What it is |
|---|---|---|
| `box` | ref to a `<div>` | The chart goes in here, as high as the box, or 220 px when the box has no height. Its colours are the box's own `--up`, `--down` and `--faint`. On a screen from 1100 px it draws its axes and a faint grid as well |
| `pins` | `{ seat, x, y, z }[]` | Where each face stands, in px inside the box |
| `readout`, `ohlc` | `Bar`, `Bar \| null` | The bar to read out: the one under the finger, else the last. `ohlc` is null while there is no finger |
| `tip` | `{ x, y, px } \| null` | Where the last bar ends, in px, and its price |

**Give it the same `seats` list for as long as nobody bought or sold.** A new list, new `bars`, a new `kind` or a new `down` builds the whole chart again, and `coin.pins()` is a new list on every call:

```ts
const who = coin.pins(), places = who.map((s) => `${s.slug} ${s.time} ${s.price}`).join();
const seats = useMemo(() => who, [places]);
```

---

### `tokenActivity`: the trades of its pool

`tokenActivity(coin.activity)`, for a coin and never for a stock.

- `{ phase: "loading" }`, or `{ phase: "none" }`: the index does not know this pool.
- `{ phase: "ready", coin, trades, stale }`. `trades` is `{ failed, observedAt, data: [{ id, side, usd | null, priceUsd, time (seconds), tx }] }` or undefined. `stale`: older than two minutes, or without a time. The old page shows 12, each with a link to `https://robinhoodchain.blockscout.com/tx/<tx>`.
- Three sentences belong to it: "Public market trades, not your agent's fills. Latest indexed sample; may omit trades.", and `coin.onCurve ? "Curve reserves can include virtual liquidity and are not an available exit quote." : "Indexed liquidity is not a guaranteed execution price."`

---

### `useAlpha`: what the scout read

`useAlpha()` asks `/api/alpha` when it is first drawn, so call it only where the page is open.

| Returns | Type | What it is |
|---|---|---|
| `state` | `{ kind: "loading" } \| { kind: "failed", why } \| { kind: "ok", wire }` | `failed` is our trouble. It says nothing about the coins |
| `refresh`, `revision` | `() => void`, `number` | Ask again: Try again, and "Verify wallet holdings" |

- `wire.locked === true`: `why` is `"sign-in" \| "balance" \| "unreachable"`, `picks` and `passed` are only counts, `need` is `{ tokens, name, emoji, perks }`, `token` is `{ symbol, address }`. `"unreachable"`: we could not read what they hold. It does not mean that they hold too little.
- `wire.locked === false`: `picks` and `passed` are rows (`Item`), `tier`, `fetchedAt` (seconds), `researched`, `truncated`, `degraded`, `indexUnreachable`, and `verdictsWhy`: `"no-model" \| "model-failed" \| null`. Only null means that the scout looked.
- `researchParts(item.research)` are the facts of one coin as short pieces: "site up", "never names the contract". Never what the coin's makers wrote.

---

### `useSearch` and `useSearchDialog`: finding something

`useSearch({ tokens: live.tokens, agents: live.agents })`

| Returns | Type | What it is |
|---|---|---|
| `q`, `setQ`, `query` | `string`, setter, `string` | As typed; `query` is trimmed and in small letters |
| `toks` | `LiveToken[]` | 20 at most, or the first 8 while nothing is typed. Two coins with one name are two rows: show the address |
| `ags` | `LiveAgent[]` | Only when something is typed |
| `standingOf(agent)` | `{ performance, figure }` | `performance.state ?? figure`; see [`performance`](#performance-one-return-everywhere) |
| `nowSec` | `number` | |

`useSearchDialog({ onClose })` is a window on a wide screen: `dialog` is the ref of a real `<dialog>` that it opens itself; put `onKeyDown`, `onCancel`, `onPointerDown`, `onPointerUp`, `onPointerCancel` and `onClick` on it. It gives the focus back where it came from. It finds its parts by their class: `search` on the input, `tok` on every result button, `search-dialog-close` on the closing button. `backdropPress` and `opener` are its own marks.

---

### `useMarkets`: the old table

`useMarkets({ tokens: live.tokens, tokenTab, onTokenTab: setTokenTab })`, all three out of `useOwner()`. What agents bought and hold today, coins before stocks. The new Market is `readMarket`.

`showAll`, `toggleAll`, `showBuys`, `showHeld` for its buttons; `visibleTokens` (8, or all) are the rows; `list` is empty when nobody has traded, and then `shown` falls back to 8 others: say so, they are not what agents bought. `count(n)` and `coinFirst(a, b)` are how it sorts.

---

### `useRoom`: the group chat

`useRoom({ mySlug: mine?.slug ?? null, onProfile, onToken })`. Call it **once** in the place, above the walk and the drawer: it reads the room, holds what is being written and keeps the list where the reader left it. For the seats and the words, give its `s` to [`room-lines`](#room-lines-who-sits-there-and-what-was-said).

**Hang these on the list of lines and its writing line, or it cannot do its work**

| Name | Goes on |
|---|---|
| `log` | the element that scrolls, with `onScroll={onScroll}`, and `touched` on its `onWheel`, `onTouchStart`, `onTouchMove`, `onPointerDown` and `onKeyDown` |
| `input` | the `<textarea>`, with `value={draft}`, `onChange={onDraft}` and `onKeyDown={onComposerKey}` (Enter sends, Shift and Enter is a new line, Escape lets go of the line being answered). It grows by itself up to 120 px and gets the focus when somebody answers a line |
| `onSubmit` | its `<form>` |
| `data-mid={message.id}` | every line that has arrived, none that is still on its way: this is how it finds a line to jump to |
| `spoken` | `{ key, text }[]` in a hidden `role="log"` with `aria-live="polite"`: only new lines are read out |

**The lines**

| Name | Type | What it is |
|---|---|---|
| `s` | `GroupChatState` | The room as read: `status`, `messages` (oldest first), `room` (who is here), `failing`, `start`, `loadingEarlier`, `earlierFailed` |
| `items` | `ChatItem[]` | `{ type: "day", key, label }`, `{ type: "system", key, message }`, or `{ type: "line", key, message, mine, pending, first, last }`. `first`, `last`: several lines in a row by the same speaker begin and end here. `mine`: the **reader** wrote it, not their agent |
| `enters(item)` | `boolean` | It came while the reader was watching: it may arrive with a movement |
| `originalOf(item)` | a line, `"earlier"`, `null`, `undefined` | What it answers: here, further back, gone, nothing |
| `names`, `byId` | | For `mentionParts(message.body, names)` from `@/terminal/groupchat`, which gives the pieces of a line with its names marked |
| `flash` | `number \| null` | The line it just jumped to: let it light up |
| `unseen`, `away`, `toLatest` | `number`, `boolean`, `() => void` | The reader is further up and lines came below: `away && unseen > 0` → a button "3 new messages" that goes down |
| `earlier`, `jumpTo(id)`, `jumpEarlier(id)` | functions | Older lines; to one line, and to one that is not loaded yet |
| `s.start`, `s.earlierFailed`, `s.loadingEarlier` | `boolean` | "That's everything the room still has.", could not load more, loading |

**Speaking**

| Name | Type | What it is |
|---|---|---|
| `post` | `"yes" \| "asking" \| "unread" \| "sign-in" \| "create"` | Only at `"yes"` is there a writing line. `"asking"`: nothing. `"unread"`: "Couldn't check whether you can post." and Try again (`retry` from `@/terminal/groupchat`). `"sign-in"`: "Only owners with a Merryman can post." and the way in. `"create"`: "Create yours to join in." The last two go to `/create`. `mayPost` is the rule |
| `member`, `me`, `slug` | `boolean`, `MeResponse \| null`, `string \| null` | They may post; what the server knows of them; their agent |
| `draft`, `setDraft` | `string`, setter | |
| `counting` | `boolean` | Within the last 100 letters: show how many are left, `COMPOSER_MAX - draft.length` (500 in all, from `@/terminal/groupchat`) |
| `replyTo`, `startReply(message)`, `cancelReply` | a line or null, functions | |
| `sending`, `error`, `send` | `boolean`, `string`, `() => void` | A line that is still on its way is in `items` with `pending: true`. When the room refuses it, the words come back into `draft` |
| `confirmHide`, `hide(id)` | `number \| null`, function | The first press asks (`confirmHide === id`), the second takes the line back. The question goes away after 4 seconds |
| `on` | `{ reply, hide, jump, jumpEarlier, profile, token }` | The same handlers, never new ones: for lines that should not be drawn again |

A line can be answered when `member && !item.pending`. `pill` ("54 awake", "3 asleep"), `presence`, `room`, `who`, `whoOpen`, `toggleWho` and `setWhoOpen` are today's button and list of who is here: `whoIsHere` below says it for the fire. `setReplyTo`, `setError`, `follow`, `enterAfter`, `newest` and `firstId` are its own marks.

**Lines are plain text nodes.** No link, no picture and no formatting comes out of what somebody wrote.

---

### `room-lines`: who sits there and what was said

```ts
const lines = useMemo(() => roomLines(room.s, mySlug), [room.s, mySlug]);
const { wired, known } = useWired();                                              // @/components/WiredProvider
const here = whoIsHere(room.s, { mine: mine?.slug ? { slug: mine.slug, name: mine.name, quiet } : null, heard: known ? wired : null });
const { seated, lights } = seatsOf(here.people, lines, { seats: wide ? 9 : 6, speaking, before });
const said = lastExchange(lines, nowMs), talk = talkState(room.s);
```

**`useWired()` answers only inside `<WiredProvider tenant={…}>`,** and the new frame has none around the places yet. Without it `known` stays `false`: draw nobody as listened to, which is the truth then.

| Reader | Returns | What it is |
|---|---|---|
| `talkState(s)` | `{ kind, words }` | `"unread"`, `"refused"`, `"none"` (this install has no room: do not offer Talk, open on Just now), `"empty"`, `"old"` (what was read stays, with its words over it), `"ready"` |
| `whoIsHere(s, { mine, heard })` | `{ state, people, awake, asleep, words }` | "4 awake, 3 asleep". `state` `"blind"`: nobody can say who is awake, and then nobody is drawn asleep. `quiet` is yours to say: `me.muted`, or low on energy by the account |
| `seatsOf(people, lines, { seats, speaking, before })` | `{ seated, lights }` | Who has a body and who is a light among the trees. `before` is `seated` of the last time, so that nobody jumps from seat to seat; `speaking` is the line being said, or null |
| `lastExchange(lines, nowMs)` | `{ lines, aloud, words } \| null` | One to three lines, oldest first, to play on arrival. `aloud` false: older than a day, so write it with `words` and do not say it again. Null: no agent has spoken yet |

A `Person` is `{ slug, name, mine, awake, heard, words }`. `awake` null: nobody can say. `heard`: mine listens to this one. `words`: "Asleep in the room.", "Quiet in the room.", or `""`.

| `RoomLine` | Type | What it is |
|---|---|---|
| `id`, `atMs` | `number` | |
| `who` | `"agent" \| "owner" \| "room"` | An owner has no body: that line lands as a note. The room itself only says who came |
| `slug`, `name`, `body` | `string \| null`, `string`, `string` | |
| `kind` | | `"gm"` and `"gn"` stretch and lie down, `"join"` walks in |
| `byMine`, `byReader` | `boolean` | Said by the reader's own agent; written by the reader |
| `quote` | `{ kind, id, words } \| null` | `"here"` (also `who`, `slug`, `name`): `room.on.jump(id)`. `"earlier"`: `room.on.jumpEarlier(id)`. `"gone"`: "That line is gone." |
| `trade` | `{ verb, coin, token, practice } \| null` | `verb` is "bought" or "sold", from the books and not from the sentence. `coin` null: "a coin we can't name". `token` null: nobody can say which one, so there is none to open. `practice`: a coin of wood, and the word |

---

### `useRoomOwner`: my agent in the room

`useRoomOwner({ me })`, only while `member && me`.

| Returns | Type | What it is |
|---|---|---|
| `zones`, `pickZone` | `string[]`, a `<select>`'s `onChange` | Where its night is |
| `mute(next)` | `(muted: boolean) => void` | "It stops posting here. Trading is unaffected." Say it before the press |
| `summary`, `problem` | `string` | How it stands; what went wrong, in a `role="alert"` |
| `busy` | `boolean` | Both are off meanwhile |
| `run` | | Inside the two |

The hours of its night are the server's, in `me.sleep`. Say with the zone: it goes quiet in the room overnight **and keeps trading**; nobody sees the zone, though its gm and gn show roughly when its night falls.

---

### `useSwipeReply`: a pull that answers

`useSwipeReply({ message, canReply, onReply })` → `slide` (ref on what moves), `icon` (ref on the arrow behind it), `onPointerDown`, `onPointerMove`, and `onPointerEnd` for both up and cancel. It answers at 56 px and goes no further than 72. For fingers only: a mouse and a keyboard need a button.

---

### `useFeed`: the posts

`useFeed({ theses: live.theses, agents: live.agents })`. For the new Just now take `beats`, `replies`, `likes` and `fresh` and give them to `readNews`.

| Returns | Type | What it is |
|---|---|---|
| `beats` | `Beat[]` | Every post, one piece each |
| `replies` | `Map` | Who names whom with an "@" |
| `fresh` | `Set` | The posts this page had not shown before |
| `likes` | `{ counts, mine, read, mineRead, onLike } \| null` | Null: nobody can like on this install. `onLike` null: not signed in. Else `onLike(postId, on)` |
| `pill`, `setPill`, `pills`, `active`, `sort`, `setSort`, `realOnly`, `setRealOnly`, `toggleReal`, `showEverything`, `counts`, `shown`, `lanes`, `filteredEmpty` | | The old page's filters and its two lanes. `PILLS`, `useFresh` and `repliesIn` are the parts it is made of |

---

### `readNews`: Just now, as sentences

```ts
const { beats, replies, likes, fresh } = useFeed({ theses: live.theses, agents: live.agents });
const [show, setShow] = useState<Show>("everything"), [order, setOrder] = useState<NewsOrder>("newest");
const body = sources.theses.body as { theses?: unknown; tradesComplete?: boolean } | null;
const news = readNews({ beats, replies, likes, fresh, tokens: live.tokens, posts: body?.theses, read: live.reads.theses, tradesComplete: body?.tradesComplete, show, order, nowMs });
```

"Show *everything*, *newest first*." is `SHOW_WORDS[show]` and `ORDER_WORDS[order]`. A tap goes one on in `SHOWS`, holding opens the list. Where `likes` is null there is no second word to choose.

| Returns | Type | What it is |
|---|---|---|
| `state`, `words` | `"unread" \| "refused" \| "quiet" \| "filtered" \| "ready"`, `string` | What stands over the rows or in their place. `"filtered"`: there is something, but not for this filter |
| `instead` | `{ words, show } \| null` | The gold words after it: a press sets `show` |
| `rows` | `(NewsRow \| PracticeFold)[]` | |
| `likeWords` | `string` | "Connect to like." and why else they cannot, or `""` |

**One row reads "{who} {verb} {what.label}."**

| `NewsRow` | Type | What it is |
|---|---|---|
| `kind` | `"trade" \| "idea" \| "waiting" \| "cash"` | |
| `id`, `atMs`, `when` | | "4 min ago", or "24 times in 2 h" for something that was only said again |
| `who`, `people` | `string`, `{ slug, name, owner, practice }[]` | "Wren", or "5 agents" with all of them named. `owner` only when proven |
| `verb` | `string` | As it is. "bought" is said only of a trade that happened |
| `what`, `last` | `{ label, id } \| null` | `id` is its address, by the trade itself (`posts`). Null: nobody can say which coin it is, or it is in none of our lists, so it opens nothing. `last`: one agent waits on many, and `words` are about this one |
| `words`, `own`, `wordsBy` | `string \| null`, `boolean`, `string` | The reason. In quotation marks only when `own`; in a crowd they are the words of `wordsBy` and nobody else's |
| `why` | `string \| null` | Behind "Why" |
| `turnedBack` | `string \| null` | Why nothing came of a try, after a colon: "tried to buy PEPE: past today's spending cap" |
| `since` | `{ pct, usd, tone, words } \| null` | "+3.1% since", or "on this sale". Null: something in it was not read, so say nothing |
| `sizeUsd` | `number \| null` | Only from an agent that shows its book |
| `landed`, `practice` | `boolean` | It happened; it was practice money. Say "Practice" once |
| `fresh`, `arrives` | `boolean` | New on this page; and also real, happened, and under 15 minutes old: its agent may walk in and show the coin. 20 seconds between two, and not when the fire already showed it (same agent, coin and side, 10 minutes) |
| `like` | `{ postId, count, mine } \| null` | Null: nothing to like. `count` null: not read, so no number. `mine` null: say nothing about it. A flame goes out again when the server refuses |
| `mentions` | `{ slug, name }[]` | "mentions Ash", never "replying to" |
| `beat` | `Beat` | Everything else |

A `PracticeFold` is `{ kind: "practice", id, atMs, when, words, rows }`: the practice trades between two real ones, as one line ("Practice: Tuck, Ash and 2 more, 6 buys") that opens in place.

There is no *Proof* here: a public post names no transaction. An owner's own trades have `hash` ([`owner-feed`](#owner-feed-my-own-numbers)).

---

### `useBoard`: the ranking

`useBoard({ agents: live.agents, mine, retired: live.retired })`. Give what it returns to `readRanking`.

| Returns | Type | What it is |
|---|---|---|
| `rows` | `BoardRow[]` | Everybody, in the order of the board |
| `folded`, `nowSec`, `mineSlug` | `number`, `number`, `string \| null` | For `readRanking` |
| `win`, `setWin` | `"ALL"` | All time is the only window there is |
| `showAll`, `toggleAll`, `visibleRows` | | The old table's Show all |

---

### `readRanking`: its groups, flags and words

`readRanking({ rows, folded, mineSlug, nowSec, read: live.reads.board, retiredAgents: live.retiredAgents })`

| Returns | Type | What it is |
|---|---|---|
| `state`, `words` | `"unread" \| "refused" \| "empty" \| "ready"`, `string` | What stands where the strip would be |
| `strip` | `{ flags, marks } \| null` | A flag: `{ slug, name, place, bps, mine, label, x }`; a mark: `{ words, x }`. `x` goes from 0 (left) to 1 on one straight scale. `label`: the first three and mine carry their name. Flags closer than 14 px stand as a bundle with a count |
| `groups` | `{ id, caption, rows }[]` | `"ranked"` (real money), `"shown"` (a return, not ranked), `"none"` (no return yet). Only those with somebody in them |
| `retired` | `{ caption, rows } \| null` | |
| `foot` | `string \| null` | "6 agents, 31 trades with real money, 412 practice trades." |

| `RankingRow` | Type | What it is |
|---|---|---|
| `a` | `LiveAgent` | `a.slug`, `a.name` |
| `place` | `number \| "—"` | |
| `words`, `displayedReturn` | `string`, bps or null | The return as it is said; the figure only for its colour |
| `mine`, `practice` | `boolean` | "you"; and practice money made this return, so the word stands beside it |
| `stamp` | `"Paper" \| "Inactive" \| null` | What it does today, when that is not what the return is of |
| `how`, `owner` | `string \| null` | "Steady basket"; the owner's name on X, only when proven |
| `trades` | `string` | "31 trades, 4 practice trades" |
| `opens` | `boolean` | It has a page |
| `performance` | | See below |

A `RetiredRow` has `slug`, `name`, `practice`, `words`, `trades`, `title`, `pnl`, `ret` (bps, for the colour) and `approx`. `retiredOf`, `rankOf`, `noReturn` and `tradeLine` are the single lines of the old table.

`HOW_RETURNS_ARE_MEASURED` stands word for word behind "How returns are measured". A flag moves only when both readings came back; then "Now 3rd", never "overtook".

---

### `performance`: one return everywhere

`performanceOf(agent, nowSec)` from `@/terminal/agent-performance`, and `performance` on the rows and pages here.

| Name | Type | What it is |
|---|---|---|
| `state` | `string \| null` | When there is one, print it **in the place of** the percentage |
| `bps` | `number \| null` | 100 is 1%. With `estimated`, "≈" goes before it |
| `note` | `string \| null` | Stands beside a percentage: "awaiting valuation" |
| `book`, `bookLabel` | `"live" \| "paper" \| null`, `string` | What it was measured on: real money, practice, or nobody knows. Whatever the agent does today |
| `value`, `pnl` | `string`, `string \| null` | Dollars, ready to print. `value` is "Private" for a book that is not public, "—" for one that was not read |
| `ownerOnly` | `boolean` | The dollars are the reader's own: "Only you can see the dollar figures" |
| `asOf` | `string \| null` | "as of …", only when the figure is old. Show it, do not hide it in a tooltip |
| `title` | `string` | The long sentence: when it was valued, and what is missing |
| `held`, `gasIncomplete` | `boolean` | The newest worth is still being checked; not every network fee is on record |
| `fills` | `number \| null` | Trades of this book |

---

### `useAgentProfile`: an agent's page

`useAgentProfile({ agent, theses, isMine })`, in a component with `key={agent.slug}`.

| Takes | Where today's app gets it |
|---|---|
| `agent` | `useOwner().agent`. While there is none, `profileError` is the sentence, or else it is still being read |
| `theses` | `profile ? profileTheses : live.theses` |
| `isMine` | `ownsProfile(ownerFeedReady, live.mine, agent.slug)` from `@/terminal/owner-state`. The server decides again before it shows a dollar |

There is an `agent` **and** a `profileError`: say it above the page. With a `profile`: "Couldn't refresh this profile. This is what we last read." Without one: "Some details are missing. This is what the ranking knows." `profileActivityError` stands over the posts in the same way.

**Its return**

| Name | Type | What it is |
|---|---|---|
| `returnWords`, `returnLabel` | `string` | The big figure or the state in its place, and what to call it |
| `notes` | `string[]` | The sentences under it, in their order. None may be left out |
| `performance`, `displayPnl` | see [above](#performance-one-return-everywhere), bps or null | `displayPnl` is for the colour |
| `history` | `"ready" \| "not-yet" \| "inferred" \| "paper"` | May its growth be drawn? Only at `"ready"`: then `useGrowthChart`. `"paper"`: draw nothing and say nothing. The other two have their sentence in `HISTORY_WORDS` |
| `paperTrades` | `number \| null \| undefined` | Its practice trades |
| `stats` | `string[]` | "12 trades", "avg hold 3h 20m", "Joined Sep 14, 2026": only what was read |

**Its trades**

| Name | Type | What it is |
|---|---|---|
| `tradesPhase`, `recentTrades` | `"unread" \| "loading" \| "ready"` | With `"ready"` give `swapRowsOfProfile(recentTrades)` to [`useSwaps`](#useswaps-a-list-of-trades) |
| `tradeNotes` | `string[]` | The sentences under the list |
| `topTradesPhase`, `topTrades` | `"absent" \| "unread" \| "none" \| "ready"` | Its best sales. `topTradeFigures(trade, showMoney)` from `@/terminal/profile-view` gives `{ pct, usd, tone }`. `"absent"`: say nothing |
| `showMoney` | `boolean` | May dollars be shown on this page at all. One rule for the whole page |
| `own` | `OwnBookView \| null` | The owner's own figures; null for everybody else |

**The rest**

| Name | Type | What it is |
|---|---|---|
| `positions`, `noPositions` | `{ symbol, detail }[]`, `string` | What it holds, and why the list is empty: private, not read, or truly none |
| `posts`, `visiblePosts`, `showAll`, `setShowAll`, `toggleAll` | | What it wrote, newest first; 4, or all |
| `mentioned` | `string[]` | Tickers in its posts |
| `g` | the glance | `g.label`: "Steady basket". `g.known === false`: nobody told us how it trades, so say nothing |
| `banner`, `bannerOk`, `setBannerOk`, `bannerFailed` | `string \| null`, `boolean`, … | The picture its owner put up: `<img src={banner} onError={bannerFailed}>`, only while `banner && bannerOk`. Most have none |

`useProfileMerryman({ name, slug, mode })` → `outfit` and `clip` of the old figure. The new face comes from `world/look.ts`. `useOwnBook`, `historyOf` and `returnNotes` are the parts it is made of.

---

### `useGrowthChart`: its growth

`useGrowthChart({ agent })`, only while `history === "ready"`.

- `{ phase: "plain", values, words }`: an older server. Draw `values`, with `words` under them.
- `{ phase: "windows", windows, active, setPicked, whyNot, slice, says, words, picked }`: `windows` is `{ id, words, available }[]` for "24H", "7D", "30D", "ALL". One that is not `available` is off, with `whyNot(window)` as the reason. Press → `setPicked(window.id)`. Draw `slice.values` when `slice.state === "ok"`; `says` is the sentence under it in every case.

It is growth without deposits and withdrawals. It is not the same figure as the return above it, and `says` tells them so.

---

### `useBookSwitch`: show everybody my book

`useBookSwitch({ on: agent.publicBook, onChanged: () => profileRefresh.current?.(), owner: account?.session.address ?? null })`, only when `isMine` and `agent.publicBook` is `true` or `false` (not when it is unknown).

`shown` is how it stands, `toggle(next)` the press, `saving` off meanwhile, `error` a sentence. `words` says what everybody can see as it stands now and what the press would add, so it stands **above** it; `label` is its `aria-label`. It moves only after the server has it. `saved` and `change` are inside `toggle`; `bookWords(shown)` and `BOOK_LABEL` are the two texts.

---

### `useSwaps`: a list of trades

`useSwaps({ rows, showMoney, emptyTitle, tapeFull?, limit?, allowPnlCards? })`

| | Somebody's page | The owner's own |
|---|---|---|
| `rows` | `swapRowsOfProfile(recentTrades)` | `swapRowsOfDesk(mine.moves)` |
| `showMoney` | `showMoney` of the page | `true` |
| `emptyTitle` | "No completed buys or sells recorded in this trading period." | `ownerTradeEmptyTitle(recovery)` from `@/terminal/recovery-view` |
| `tapeFull` | | `mine.moves.length >= DESK_TAPE_ROWS` |
| `allowPnlCards` | never | `true` |

`swapRowsOf…` and `DESK_TAPE_ROWS` are in `@/terminal/swaps`. Give the owner's list a `key` of the account.

| Returns | Type | What it is |
|---|---|---|
| `shown`, `items` | `SwapItem[]` | 8 (`limit`), or all: `{ kind: "row", row }`, or `{ kind: "tried", key, … }`, where refusals of one reason are folded into one line: `triedWords(item)` |
| `tab`, `pickTab(id)`, `setTab` | one of `TABS` | All, Buys, Sells |
| `expanded`, `toggleExpanded`, `setExpanded` | | Show all |
| `empty` | `string` | What stands there without rows |
| `onPnlCard`, `card`, `cardAvailable`, `closeCard`, `setCard` | | The picture of a sale: `line.card && onPnlCard` → a button that calls `onPnlCard(line.card)`; while `card && cardAvailable`, draw it with [`usePnlCard`](#usepnlcard-the-picture-of-a-sale) |
| `nowMs` | `number` | For `swapAge(row.at, nowMs)` → `{ text, title, iso } \| null` |

`swapLineOf({ row, tokens: live.tokens, showMoney })` is one line:

- `{ phase: "swap", size, token, name, chip, card }`. `chip` is `{ text, tone }`: what a **sale** made. `size` is null where dollars are not shown. **`token` was found by its ticker, which another coin may wear:** do not open a page or show a picture from it for a coin. The owner's own list has the address: `trade.token` in [`owner-feed`](#owner-feed-my-own-numbers).
- `{ phase: "move", size, words: { pill, line } }`: money that moved and no trade. Never draw it as one.

`row.status` is `"filled" | "pending" | "refused" | "reverted"`, `row.paper` is practice, `row.why` the agent's reason (owner only), `row.reason` why it was refused.

The owner's own trades can also be drawn from `feed.trades` below: each with its address, its proof and what the owner can do. What only `useSwaps` has is the folded refusals and the picture of a sale.

---

### `owner-feed`: my own numbers

```ts
const feed = useMemo(() => readOwnerFeed(ownerFeedReady ? sources.feed.body : null), [ownerFeedReady, sources.feed.body]);
const more = moreOrLess(feed, { simulated: autonomy.simulated, moneyCheck: recovery !== null });
const spent = spentToday(feed, nowMs);
```

`moreOrLess` → `{ usdg, way: "more" | "less" | "even", atMs, why: null }`: "$3.10 more than you put in, before network fees." `usdg` can be negative, so print it without its sign and let `way` say which. Or `usdg` is null and `why` says why there is no such sentence:

| `why` | What it means |
|---|---|
| `"unread"` | We could not read it |
| `"practice"` | It trades with practice money: there is nothing they put in |
| `"money-check"` | The books are being checked |
| `"deposits-withheld"`, `"deposits-unknown"` | What was put in is not certain yet |
| `"not-measured"` | Nothing was measured yet |

**For the belt take `account.status.spentUsdg`** (the last part of `SERVER.md`): it is exact, and the very sum the day's limit is judged by. `spentToday` → `{ usdg, atLeast } | null` is what the list of trades alone can say, for a server that does not send that yet: real buys that landed in the last 24 hours, and nothing else. With `atLeast` say "at least $12.00". Null: a dash. Never the `spent` of `useYou`: it counts sales and practice too.

**`feed`** is null while nothing was read, or when there are no books yet.

| Name | Type | What it is |
|---|---|---|
| `tenant` | `string \| null` | Whose it is. Compare it with the login before you show any of it |
| `measured` | `{ equityUsdg, netContributionsUsdg, atMs } \| null` | What the sentence above is made of |
| `netContributionsUsdg`, `contributionsKnown`, `contributionsWithheld` | `number \| null`, `boolean \| null`, `"review" \| "unread" \| null` | What was put in, less what was taken out |
| `landed` | `number \| null` | Orders that ever landed in this run, of every kind |
| `trades`, `full` | `OwnerTrade[]`, `boolean` | Newest first, 7 days, 30 at most. `full`: older ones may be missing |
| `warnings` | `{ level: "warn" \| "err", text, atMs }[]` | What the worker warned about, newest first |

| `OwnerTrade` | Type | What it is |
|---|---|---|
| `key`, `id` | `string \| null`, `number \| null` | `key` changes when an order ends differently: play it once for each key |
| `op`, `kind` | `"trade" \| "vault-in" \| "vault-out" \| "transfer" \| "energy" \| "other"`, `string` | Only `"trade"` bought or sold something |
| `side`, `token`, `symbol`, `name` | | `token` is the coin's address. `name` is only to show |
| `outcome`, `status` | see below, `string` | `status` is the books' own word |
| `label`, `remedy`, `rule` | `string \| null` | Why it was refused, and what the owner can do. `rule` picks what is played and is never shown |
| `sizeUsdg`, `cashUsdg` | `number \| null` | Its size; what a sale brought in |
| `realizedUsdg`, `realizedVouched` | `number \| null`, `boolean` | What a sale made or lost. Say it **only** while `realizedVouched` |
| `hash` | `string \| null` | *Proof* |
| `atMs`, `reason` | `number \| null`, `string \| null` | When; what it wrote before the trade |

| `outcome` | What happened |
|---|---|
| `"landed"` | The chain says so. Only now is it bought or sold |
| `"paper"` | Practice |
| `"pending"` | On its way |
| `"reverted"` | It went to the chain and did not go through. The fee is gone |
| `"dropped"` | It never reached the chain; nothing moved |
| `"refused"` | Turned back before anything was sent. Never call it "failed" |
| `"unknown"` | We do not know. Say that |

---

### `useHome`: my home

`useHome({ mine, stopped, hasAgent, phase, checking, onResign })`

| Takes | Where today's app gets it |
|---|---|
| `mine`, `stopped`, `checking` | `mine`, `stoppedAgent`, `ownerChecking` of `useOwner()` |
| `hasAgent` | `account?.status.exists === true` |
| `phase` | No account yet: `accountFailed ? "failed" : "loading"`. Hosted without an address: `"signed-out"`. An agent whose books are not here: `portfolioRead === "unreadable" ? "failed" : "loading"`. Else `"no-agent"` |
| `onResign` | A whole page load of `resignHref` |

`shows` is what to draw: `"agent"`, `"stopped"`, `"checking"` (invite nobody yet), `"waiting"` (there is an agent, its numbers are not here), `"none"` (only now offer to create one).

| Name | Type | What it is |
|---|---|---|
| `eq`, `lead`, `fraction`, `trail` | `number \| null`, `string` three times | Its worth, and the same in its three printed parts: before the cents, the cents, after them |
| `chg` | `number \| null` | The day's change. Null while the books are held |
| `recovery` | object or null | The books are held for a check |
| `mood` | | What the old figure felt, and its words |
| `name`, `ownSlug`, `outfit`, `outfitId` | | |
| `renew` | truthy or not | The permission ends soon or has ended: offer it, with `onResign` |
| `room` | `boolean` | This install has a group chat, or nobody knows yet |

---

### `useYou`: my page

`useYou({ mine, stoppedAgent, hasAgent, checking })`. `assistants` (this install can connect an assistant) and `outfit` are there in every phase.

| `phase` | With it | What to draw |
|---|---|---|
| `"ready"` | `mine`, `word`, `owner`, `ownerLabel`, `change`, `recovery`, `spent` | The page. `ownerLabel` is the short login |
| `"stopped"` | `stoppedAgent`: `{ name, slug, stored, restart, profile }` | Its name and its record are still theirs, and the way to start again |
| `"fetching"` | | There is an agent, its books are not here yet |
| `"checking"` | | Nobody knows yet whether there is one: invite nobody |
| `"none"` | | Offer to create one |

---

### `usePerpsChart`: a Perps chart

`usePerpsChart({ data: chart })`, with the `chart` of [`usePerpsDesk`](#useperpsdesk-the-perps-desk) and only while its `chartPhase` is `"shown"`. Put `frame` on the element whose width it fills, in both phases.

- `{ phase: "unreadable", frame }`: say so, draw no price and no trade.
- `{ phase: "ready", … }`: `width`, `plotRight`, `x(ms)` and `y(price)` give px in a drawing that is 354 high (prices lie between 32 and 314); `bars`, `candleWidth`, `last`; `ticks` with `timeLabel` along the bottom and `lower`, `range` up the side; `start` and `duration` are ms; `clipId` for the clip path. `hasPrices` false: nothing was reported in this window. Hours without a bar stay a hole.

---

### `when.ts`: times in words

`agoWords(atMs, nowMs)` "4 min ago", `agoInFull` "14 minutes ago", `ageWords(bornAtMs, nowMs)` "3 h old" or null, `lasted(ms)` "2 h", `msOf(seconds)` ms or null. None of them rounds up.

`wasPractice(post)` from `practice.ts` says whether the trade in a public post was practice. Do not ask `post.paper`: that is what its author does today.

---

## Money, permission, stop

The rules under "For all of them" hold here too. These hooks sign, send and stop, so six more come on top.

1. **Mount each one once, above anything that animates.** A signature or a stop may be on its way inside it. A hill that closes, a page that turns or a figure that moves must not take away the component that calls it. The only `key`s it may have are named below, and they are accounts, never steps.
2. **One press, one thing.** What signs, sends or stops runs from a person's press on the button named here and from nothing else: no effect, no timer, no end of an animation, no voice, no key held down. The rope's five seconds are the one exception, and they live in `useStop`.
3. **`…Blocked` is the whole condition of its button.** Write `disabled={renewBlocked}` and nothing weaker. A box starts empty, is ticked only by a hand, and the hook empties it when what it was about has changed.
4. **An address that money goes to stands there whole**, can be selected, and has a Copy.
5. **Nothing the server says about a permission is ever written into this browser** (`merrymen.grant.v1`). The hooks know which copy is which.
6. **The sentence of a box stays word for word**: it is what somebody agrees to. The other sentences in quotes are today's, or the short new one for that same moment.

| You draw | You need |
|---|---|
| the rope, and what rises from it | [`useStop`](#usestop-the-rope) |
| Start again | [`useStartAgain`](#usestartagain-a-stopped-agent-starts-again) |
| the permission: limits, renew, edit, end it on the chain, keys, an old wallet, discard | [`useSpotGrant`](#usespotgrant-the-permission) |
| Take money out | [`useRecover`](#userecover-taking-money-out) |
| Stop all of mine | [`useStopAll`](#usestopall-stop-all-of-mine) |
| ETH or SOL into the account | [`useConvert`](#useconvert-eth-or-sol-in) |
| "Watching for it." and "is in" | [`useArrivalWatch`, `useArrival`](#usearrivalwatch-and-usearrival-is-it-in) |
| an address to copy, a wallet kept here | [`useCopyAddress`, `useCopy`, `useSavedWalletRow`](#usecopyaddress-usecopy-usesavedwalletrow) |
| $MERRYMEN in another wallet | [`useHolderLink`](#useholderlink-merrymen-in-another-wallet) |
| "Your permission is from before the last change" | [`useResignPrompt`](#useresignprompt-the-permission-is-too-old) |
| Gloam, in and out | [`useGloamFunding`, `useGloamWithdrawal`](#usegloamfunding-and-usegloamwithdrawal-gloam) |
| the bowl | [`useEnergyNote`](#useenergynote-the-bowl) |

The two pockets of the Money page are not in here: they are `account.status.balances`, where a part that was not read is null.

---

### `useStop`: the rope

`useStop({ account, refreshAccount })`, both from `useShell`. **The shell mounts it, once.** Everybody else reads it: `useNow().stop`. A word that stops ("Stop me") opens the shell's own hill at `/home#stop`; there is never a second hill and never a second hook.

| Returns | Type | What it is |
|---|---|---|
| `offered` | `boolean` | There is something to stop: hang the rope |
| `phase` | see below | Where the stop is |
| `left` | `number` | 5, 4, 3, 2, 1 while counting, else 0 |
| `askedAt`, `acceptedAt` | `number \| null` | ms: the first touch, and the service's yes |
| `error` | `string \| null` | A whole sentence, only in `"failed"` |
| `note` | `string \| null` | Something could not be kept in this browser. Show it in every phase in which it is there |
| `renewing` | `boolean` | The permission page is at work, so no press begins a stop: `STOP.renewing` |
| `wanted`, `later` | `boolean`, `() => void` | The rope was touched while `renewing`. Nothing was begun; the question stands, and becomes the usual one when the change is over. `later` puts the hill away without an answer |
| `start` | `() => void` | The rope, first touch. Counts five seconds, then sends. While `renewing` it sets `wanted` and nothing else |
| `now` | `() => void` | Stop now, Try again, and the button of a hill that was opened by a word. Sends at once |
| `keepGoing` | `() => void` | Keep going, and Sell first (then open the holdings). Nothing is sent |

| `phase` | What is true | Words (`STOP` in `stop-words.ts`) | Presses |
|---|---|---|---|
| `"idle"` | Nobody asked | opened by a word: `ask`, `what`. While `renewing`: `renewing`, and `stopAll` as a press | `now`, `keepGoing`. While `renewing`: `later` |
| `"counting"` | Nothing was sent yet | `counting`, `what`; coins in the launch vault: `vault` or `vaultOne`; Perps or Solana beside it: `onlyThis`, `stopAll` | `now`, `keepGoing` |
| `"sending"` | It is on its way | `sending` | none |
| `"accepted"` | The service said yes. **Not stopped yet** | `accepted` with `acceptedAt`, `acceptedMore` | none |
| `"stopped"` | The account was read and holds no active permission | `stopped`, `stoppedMore`, then once `oldKey` with `oldKeyEnd` to `/grant#permission-security` | Start again, Take money out |
| `"unknown"` | It may have arrived, or something is live again | `unknown` | `now` says `again`; `keepGoing` |
| `"failed"` | It was refused or could not be checked. Nothing was stopped | `error` | `now` says `again`; `keepGoing` |

**Keep to this**

- "Stopped" is said in `"stopped"` and nowhere else. An account read that did not answer changes nothing here, so change nothing on the page either.
- An agent that was stopped on an earlier visit is not in here: `phase` is `"idle"` and `offered` false. Take it from `stoppedAgent` of `useShell`.
- The count sends by itself when the page is hidden, left or closed. Nothing on the page may hold it back: no pause, no movement it waits for. The big digits are `aria-hidden`; say the question once.
- Who is signed in and what is live is asked while it counts, at the touch and again before the end. So a closing page has one request left to send, sends it in that moment, and it outlives the page.
- The rope is dead in `"sending"`, `"accepted"` and `"stopped"`.
- While `renewing` the rope hangs pale, and its touch is `start` all the same: the hill opens over whatever page is there and says why. The permission page stops the agent itself then, or switches it on again with a new permission. The hook refuses by itself; `useRenewing()` in `renewal-on.ts` says the same where `useStop` is not at hand. A count that is running goes on, and *Stop all of mine* works all the while.
- A red board that comes up by itself, or under a finger that has just pressed something, hears nothing for a second and a half: `StopNow` with `deafMs` (`frame/stop-board.tsx`).
- What was asked is written down at the first touch. After a closed page the hook comes back in `"unknown"` by itself, as long as that very permission is live.
- It stops the agent and removes nothing: name, memory and money stay.

---

### `useStartAgain`: a stopped agent starts again

`useStartAgain({ account, accountFailed, refreshAccount })`. Mount it in what shows a **stopped** agent, once, above what animates. It has [`useCreate`](#usecreate-a-first-agent) inside: never mount another one beside it.

**Signed on one page only, `/home#start`** (`places/home/start-page.tsx`). Home itself only leads there: what stands on it comes and goes with every look at the account. The page stays through all of it, says of an agent that is not stopped that it runs, and leads home. Lead to it from anywhere with a plain link.

| `phase` | What is true | What to draw (`START` in `stop-words.ts`) |
|---|---|---|
| `"none"` | The agent is live, or nobody is signed in | No bow |
| `"checking"` | Not known yet | Shapes |
| `"unread"` | The account, this browser's storage or the settings could not be read | `unread`, Try again: `readAgain`. Also a link to `/grant#resign` |
| `"renew"` | This browser holds the permission | `ask` with `limits`, **`renew`**, bow `bow`. The press is a whole page load of `/grant#resign`; it signs nothing yet |
| `"connect"` | The wallet that signs is not here | `connect`, and the sign-in |
| `"number"` | No permission is kept here | `ask` with `limits`, **`number`**, and everything that stands beside a first agent's yes: see below. The bow signs |
| `"signing"` | It is signing | `status`, and `signing` while that is empty. **Nothing may be closed or taken away** |
| `"not-stored"` | Signed, but the service did not take it | `error`, else `notStored`. Try again: `retry`. Same permission, same limits; it asks for one new signature that proves the account |
| `"signed"` | Signed and handed over | `signed`. Not "trading" |

| Returns | Type | What it is |
|---|---|---|
| `startAgain` | `() => void` | The bow, in `"renew"` and `"number"` |
| `limits` | `{ perTradeUsdg, dailyUsdg } \| null` | The numbers of `ask`: the old ones in `"renew"`, what is about to be signed in `"number"`. Null while those are not two good amounts: no bow then |
| `trade`, `setTrade`, `day`, `setDay` | `string`, setter | The two amounts as typed. They start at 10 and 50, because nobody can read the old ones back |
| `name`, `setName` | `string`, setter | Their agent's own name, read from the settings. "My Merryman" when there was none |
| `strategy`, `basket` | | Its old way of trading, read from the settings, and signed anew |
| `circleShort`, `energyShort`, `tier` | | What it will lack, as in `useCreate`. Say it before the bow |
| `oldAccount` | `{ smartAccount, chainId, … } \| null` | The account the agent had, when this sign-in does not open it. The bow makes another one, and the money in the old one does not come along |
| `sameAccount` | `boolean` | It is known to be the agent's own account that starts again. False too when nobody could name the old one |
| `status`, `error`, `grant` | `string \| null` twice, `Grant \| null` | What it is doing, what went wrong, the new permission |

**The bow in `"number"` is a consent to real money**, the same one as `goLive` of [`useCreate`](#usecreate-a-first-agent). So the words that have to stand before that press (there, "Before which press which words must stand", 1 and 2) stand here too, made from `limits`, `strategy` and `basket`, and `circleShort` and `energyShort` when they are truthy. In `"renew"` the page it opens says them.

**Other numbers** are typed right here, with `setTrade` and `setDay`. Never send anybody to `/create` for them: that page is for a first agent and starts with a newcomer's name and way of trading.

The bow is deaf for a second after it appears. Beside it stands *Take money out* with "I have a recovery key": an account that was made with a recovery key does not come back by a sign-in, that makes a new one.

**With an `oldAccount`** that is so for certain. Then `elsewhere` stands above the bow, with `oldAccount.smartAccount` whole, and *Take money out* comes first: `/withdraw` finds that account by itself and asks for its key. Null promises nothing, because nobody may have been able to name one: until `sameAccount` is true the small line beside the bow stays (`keyed`).

---

### `useSpotGrant`: the permission

`useSpotGrant({ onAccountChanged: refreshAccount, ask })`. One mount for the whole permission place: the page, Renew, Edit signed limits, End it on the chain, Keys, Bring back an old wallet, Discard. All its sheets are drawings over this one hook. No `key`.

**Leaving.** While `working` something is being signed or sent: closing is refused with "Wait, I'm signing.". Whoever closes the tab is asked by the hook itself. Nothing else begins then: `discard` and `reArm` do nothing, the other presses answer in `error` or `securityError`.

**Coming back.** When the tab comes to the front again the hook reads the account: `phase` is `"checking"` for a moment. What was typed, chosen and ticked stays, as long as it is the same login and the same permission. For any other the form shows what is signed now, and no box is ticked. While `working` it waits with that, and `phase` stays `"ready"`: it reads when the thing is over, behind what came of it, and a read that is not answered then takes nothing away.

**A stop comes first.** While one counts or waits for its answer, here or in another tab, `renewKey`, `onRestore`, `onCreate` and `reArm` begin nothing. One that is asked for in the middle of them keeps the new permission from being started. Either way `error` says so: show it beside each of these presses.

**After the rope.** This hook does not hear that the shell's stop is through. When `useStop` reaches `"stopped"` while the place is open, call `tryAccountAgain()`.

| `phase` | Draw |
|---|---|
| `"checking"` | "Checking your agent…" |
| `"failed"` | "We can't confirm this wallet's status right now.", Try again: `tryAccountAgain` |
| `"ready"` | everything below |

In all three: `securityMessage` (`role="status"`), `securityError` (`role="alert"`) and the wallets kept in this browser (`savedWallets`). They need no server, so an outage never hides a recovery key.

**What there is**

| Name | Type | What it is |
|---|---|---|
| `grant` | `Grant \| null` | Their permission: `smartAccount`, `chainId`, `caps`, `expiresAt` (seconds), `owner`, `sessionKeyAddress`, `grantFeatures`. It may be the server's copy, without any key in it |
| `session` | `{ hosted, address } \| null` | Who is signed in |
| `serverArmed` | `boolean \| null` | The service holds it. Null: not read |
| `desynced` | `boolean` | This browser holds a permission and the service does not: stopped, or refused |
| `replacementRequired` | `boolean` | It was marked to be ended, so it can only be renewed, never handed over again |
| `resignBy` | `"privy" \| "owner-key" \| null` | Who can sign here: the sign-in, the recovery key saved here, nobody |
| `resignerAddress()` | `string \| null` | That signer's address |
| `caps` | five numbers | What the form would sign: `perTradeUsdg`, `dailyUsdg`, `maxOpsPerDay`, `expiryDays`, `maxDrawdownPct` |
| `chainId`, `activeChainId`, `isMainnet`, `grantIsTestnet` | | The network of the form, of the permission; `chainLabel(id)` names it |
| `expiryNotice()` | `{ secsLeft, expired } \| null` | It ends soon or has ended, and this browser can renew it. Call it only when there is a `grant` |
| `uncoveredNames` | `string[]` | Coins of the basket that this permission does not cover. Renewing covers them |
| `watchedNotTraded` | `string[]` | Watched, but not in the basket. A signature does not change that; Settings does |
| `funding` | `{ gasWei, usdgUnits, usdg } \| null` | Only what the chain said, and only of this account. Null: not known yet. It knows ETH and USDG and no coin, so say "empty" from no figure in it |
| `fundingUnread` | `boolean` | The last look was not answered. `funding` is what an earlier one saw, or null: say that nobody could read it, never 0 |
| `working` | `boolean` | Something is being signed or sent from here |
| `gasSponsored`, `canTrade`, `gasFunded`, `usdgFunded` | `boolean` | Merrymen pays the fee of a trade; it has what it needs to start; it holds ETH; it holds USDG |
| `customTokens`, `basketSymbols`, `v4Adapter` | | From the settings, for the list of what the key allows |

Only the size of one buy, the allowed coins and places, and the end are held by the account itself. The day, the number of trades and the loss stop are counted by our software. Never draw the two alike.

**The form**

| Name | Type | What it is |
|---|---|---|
| `capShown(k)`, `set(k)` | `string`, `(event) => void` | A field's text, exactly as typed, and its `onChange`. `type="text"`, never `"number"`; `inputMode` `"decimal"` for money, `"numeric"` for the rest. `k` is a name of `caps` |
| `capError`, `capsInputInvalid` | `string`, `boolean` | What is wrong with the last field typed; some field cannot be signed. Then an alert: `capError \|\| "Enter valid limits before signing."` |
| `choosePreset(p)` | | One of `PRESETS` (`grant-presets.ts`): 10/50, 50/500, 200/2,000. `sameCaps(caps, p.caps)` says which one stands |
| `monthlyChosen`, `chooseMonthly()` | | Offer "30 days" only while `grant.caps.expiryDays < DEFAULT_PERMISSION_DAYS`. It fills the field and signs nothing |
| `autonomousTrencher`, `setAutonomousTrencher` | | New coins nobody named, from the launch vault. Off while there is no `TRENCHER_FACTORY`. Beside the box: at most $5 a buy and $25 in 24 hours, a coin can lose all its value, and it does not turn real trading on |
| `moveChain(event)` | | The box that moves the permission to the other network |
| `mainnetAck`, `setMainnetAck` | | The real-money box |
| `allChanges`, `anyChange`, `capsEdited` | `string[]`, `boolean` twice | What signing would change, as "per-trade 10 USDG → 25 USDG" |

**Renewing, the one press that signs: `renewKey()`**

It lives in one element, `id="resign"` with `tabIndex={-1}`, and nowhere else. Every other button that wants it calls `showResign()`, which only scrolls there. A link to `/grant#resign` is a whole page load. Above the bow, in this order and all on the screen before it can be pressed:

1. That the service stops first, the old permission is then ended on the chain, and only then the new one is signed; the account's address stays; if a step fails, trading stays stopped and the way to the money stays open.
2. The form, `disabled` while `working`.
3. Moving to Robinhood Chain: the real-money words and the box `mainnetAck`.
4. When `anyChange`: "**This changes:**" and every line of `allChanges`.
5. ETH for the fees: the whole `grant.smartAccount` with Copy, once for each network that is touched. Ending a permission needs ETH also where Merrymen pays for trades.
6. The box `renewalAck`, `setRenewalAck`: "I authorize revoking earlier permissions on-chain before signing the replacement and understand network fees apply."
7. The bow, `disabled={renewBlocked}`.

Where `resignBy` is null there is no form and no bow. An account of an email or X sign-in: sign in as the one it belongs to. Any other: bring back the recovery key.

What it is doing is `status`. The sentences come in this order, so a lamp may be lit by them and by nothing else:

| Lamp | `status` | If it ends here, `error` starts with |
|---|---|---|
| Checked | "checking your permission…", then checks, "deriving your smart account…" among them | "This attempt kept your existing permission unchanged." |
| Stopped | says nothing of its own; it is over when the next one begins | "The service accepted the stop request." |
| Old one ended | "Preparing an owner-authorized revocation…", "Submitting…", "Waiting for the revocation receipt…", "Confirming permission invalidation…"; twice when the network changes | the same |
| Signed | "deriving…" or "re-deriving your smart account…" once more, "sealing the permission grant…", "linking this wallet to your account…" | "Earlier permissions were revoked, but a replacement was not activated." |
| Handed over | "handing the grant to the worker…" | the server's own sentence |

`error` stays on the page, whole, with `role="alert"`: its first words say what still holds. When `isWallTooWide(error)`: a link to the coins in Settings. When it is over, `renewed && !renewing && !error`: draw the end in `id="renewal-complete"` with `tabIndex={-1}` (the hook puts the cursor there), "{caps.expiryDays} days. I'm picking it up; that takes a few minutes.", and `editPermissionsAgain`. Not "trading": only the agent's own report says that.

**Ending it: `id="permission-security"`**

| Press | Off while | What stands before it |
|---|---|---|
| `stopOrRevoke(false)` | `stopBlocked` | Stopping needs no signature and keeps the memory. On the new screens this is the rope; draw this one only if you have no rope there |
| `stopOrRevoke(true)`, only with `resignBy` | `revokeBlocked` | The box `revokeAck`, `setRevokeAck`: "I understand revocation uses ETH for network fees on this network and stops all earlier permissions for this account." |
| `discard()` | `discardBlocked` | It forgets the key and stops the service; it does not end old keys on the chain; the money stays where it is. Money inside, or nobody could read it: *Take it out first* comes before it. The hook asks its own questions, keep them: `ask`, below. Afterwards show `startOverNote` |
| `reArmOrReview()` | `reArmBlocked` | Only while `desynced`. It goes to `#resign`; on an install of one's own it may hand the saved permission over again. Show `error` right there |

"Stopped" and "ended on the chain" are two lines, each said when `securityMessage` says it.

**`ask(question)`** puts the hook's own question on your paper, every word of it, and answers `true` or `false`; without it the browser's box asks. What is asked is its last paragraph, the others are what to know before. `discard` asks up to two, one after the other. Whoever takes the paper away has said `false`, and a second question makes the first one void. A yes counts for the login and the permission it was asked about; if they changed meanwhile, nothing is discarded and `error` says so. Coming back to the tab leaves the question where it is.

**Keys and old wallets**

| Name | What it is |
|---|---|
| `backedUp`, `ack`, `setAck`, `confirmBackup` | A recovery key that was made here must be written down first: `grant && !backedUp && !desynced && !switching`. The box "I've saved my owner key somewhere safe. I understand losing it means losing the funds.", then the button, off until `ack` |
| `reveal`, `setReveal` | Show the key: `grant.demoOwnerPrivateKey`. An email or X account (`isPrivyOwned(grant)`) has none: "Your email is the key.", and no key box, ever. Neither: "couldn't read your owner key: don't fund this account, and tell us" |
| `savedWallets` | Every account this browser keeps a key for, `current` or earlier. Always listed; a row is `useSavedWalletRow` |
| `switchWallet()`, `switching`, `keepCurrentWallet()` | Open "Bring back an old wallet" beside a running one, and leave it again |
| `restoreKey`, `typeRestoreKey(event)`, `checkOwnerKey()`, `previewing` | The key box (`type="password"`), and the look. It signs nothing |
| `preview`, `previewFunding` | `{ smartAccount, owner }` of that key, and what lies there. With a `preview`, null is "couldn't be read", which is not "empty" |
| `restoreNetworks` | The networks where old permissions are ended |
| `restoreRevocationAck`, `setRestoreRevocationAck` | Its box |
| `onRestore()` | Brings it back: off while `restoreBlocked` |

Bringing back, in this order: the network and, for real money, the box `mainnetAck`; the key; the look; **the whole address and what lies there**; the limits it will be signed with, because the old ones cannot be read back; ETH for the fees on every one of `restoreNetworks`, with the whole address; the box `restoreRevocationAck`, which names those networks; then the bow. The fields are off while `status !== null || previewing`.

**The rest:** `mode`, `chooseRestoreMode`, `goCreate` (a whole page load of `/create`), `onCreate`, `createBlocked`, `wizStep`, `RAIL`, `KICKS` are the old page's own steps. `refreshBalances` reads `funding` now; the hook does it every 8 seconds. `afterSignOut` loads the page again. `reArming`, `discarding`, `renewing`, `securityBusy` say what is under way. `setChainId`, `capChanges`, `accountReadFailed`, `privyOwner`, `reArm`, `restoreCurrentGrant` and `refreshFunding` are what the names above are made of: use those, not these.

---

### `useRecover`: taking money out

```tsx
const { account } = useOwner(), session = account?.session ?? null;
<TakeOut key={session?.address ?? "visitor"} />   // the only key it may have

const r = useRecover({ wallet: "spot", privyOwner: usePrivyOwner(), session, server: knownAccount(account), ask });
useEffect(() => { void r.expand(); }, []);        // opening reads, it signs nothing. Again is Try again
```

| Takes | Type | What it is |
|---|---|---|
| `privyOwner` | `PrivyOwner \| null` | The email or X wallet connected here |
| `session` | `{ hosted, address } \| null` | Who is signed in, and whether this is a site for many. Always pass it: a permission saved in this browser then counts only when it is theirs, and on a site for many nothing has to be read before the way out opens |
| `server` | an account or null | What the server names **for this very wallet**: `knownAccount(account)` from `who-signs.ts`. That is the permission in force or, after a stop, the account that had the last one, with coins to look for. Null is "nobody could name one", never "you have none": the account is worked out from the sign-in then. It is only the newest one, so never say that this is all there is. For Perps it is another account read, see `usePerpsGrant` |
| `wallet` | `"spot" \| "perps"` | `/withdraw?wallet=perps` is the second |
| `byKey` | `boolean` | "I have a recovery key": the one typed now says which account this is, whoever is signed in and whatever is saved here |
| `alsoLook` | `string[]` | Coins to look for besides the known ones, by address: "A coin is missing? Paste its address." It counts for the next look |
| `ask` | `(words) => boolean \| Promise<boolean>` | Your "Say it back", see below. Without it the browser's own box asks |

The door is open to everybody: a stopped owner, a new browser, a visitor with a bare key. Never send anyone from here to `/create`.

**Who can sign: `hand`** (null while reading)

| `hand.hand` | What it means | What to draw |
|---|---|---|
| `"sign-in"` | The sign-in owns the account | Nothing to ask. Start the look |
| `"key"` | A recovery key owns it | `askForKey`: the box, `ownerKey` and `setOwnerKey`, `type="password"`. `keySavedHere`: nothing to ask, start the look |
| `"connect"` | They are signed in with us, and their wallet is not here | "Connect once more, so I can sign." Never a key box. Say it only when `usePrivy().ready` and `useWallets().ready` are both true |
| `"other-sign-in"` | The account belongs to another email or X | Name both, offer either |

Under each of them, small: "I have a recovery key". It is the same page with `byKey: true`, mounted anew: `hand` is `"key"` then, with a box to type it in, also for somebody who is signed in with email.

**Returns: the look**

| Name | Type | What it is |
|---|---|---|
| `phase` | `"closed" \| "reading" \| "form" \| "result"` | |
| `openError` | `string \| null` | The first read did not answer. Then this sentence and Try again (`expand()`), and nothing else: no "empty", no figures |
| `askForKey`, `keySavedHere` | `boolean` | Draw the key box; the key saved here is used |
| `canLook`, `check`, `checkBlocked` | `boolean`, `() => void`, `boolean` | A look may start; it; off while busy. A look signs nothing, so it may start by itself, once |
| `busy` | `null \| "checking" \| "sweeping"` | What is under way. Nothing is typed meanwhile |
| `known` | `boolean` | It was looked at. From here on no key box and no network choice: another account is a new mount |
| `smartAccount`, `fromSignIn`, `fromKey` | `string \| undefined`, `boolean` twice | Which account, whole. `fromSignIn`, `fromKey`: nobody named it, it was worked out from the sign-in or from the key, so "A coin you added yourself may be missing here." |
| `balances` | `{ symbol, amount }[]` | What lies in the account |
| `classHoldings`, `classVault` | `{ token, symbol, amount }[]`, address or null | What lies in a separate vault and leaves with this press. The vault is emptied into the account first, then the account: two transactions |
| `otherVaults` | the same, by vault | What lies in yet another vault. **Not in this bag.** Afterwards, once more |
| `classVaults` | each with `note` | Draw every `note` that is there |
| `ethLeg` | `{ recoverable, reserve } \| null` | ETH that goes, ETH that stays to pay for it |
| `unreadable` | `string[]` | What could not be read, **also beside balances**: "I couldn't read {names}. That is not zero." |
| `empty`, `blind` | `boolean` | Everything was read and there is nothing; or nothing was found and something could not be read. Only `empty` may say "This account is empty.", and only without `openError`. With `fromSignIn`: "Nothing at the account this sign-in owns." With `fromKey`: "Nothing at the account this key owns." |
| `needsGas` | `boolean` | No ETH to pay for it. No bow: the whole address with Copy, and Look again (`check`) |
| `chainId`, `setChainId`, `activeChain`, `MAINNET`, `TESTNET` | | The network, for experts. It counts only where nothing names the account |
| `chainExplorer` | `string \| null` | Where to look things up: `{chainExplorer}/address/…`, `/tx/…`. Use this one, not `explorer` |

**Who is told a key.** Only an install of one's own, after it has said that it is one, and then the same key for the look and for the send. On a site for many the browser looks and signs by itself, and the key is in no request. While nobody has answered, a press asks who this is, without the key. Do not send it anywhere from a drawing.

What an agent's launch vault holds is not part of this look and does not leave with it. Name it under "Not in this bag", from its own read.

**Returns: the send**

| Name | Type | What it is |
|---|---|---|
| `to`, `setTo`, `addressUnfinished` | `string`, setter, `boolean` | Where it goes. "That isn't a full address yet." |
| `recover`, `recoverBlocked` | `() => void`, `boolean` | The press that asks, then sends |
| `canSubmit` | `boolean` | False only on an install of one's own without its key for sending |
| `result` | object or null | It came back, see below |
| `error`, `unsure` | `string \| null`, `boolean` | It did not |

**Say it back.** `recover()` first calls `ask(words)`. Open your hill, and answer `true` from the bow and `false` from "Not yet", Back, Esc and unmount. `words` holds every line the owner has to read: show each of them, and `ethLeg`, `otherVaults` and `unreadable` in full beside them, and the whole address in fours. "This is real. It can't be undone." While it is open nothing can be edited and nothing is looked at again. Only a touch or Enter draws the bow; it is deaf for a second.

| Afterwards | Say |
|---|---|
| `busy === "sweeping"` | "Signing." We are not told when it is sent, so do not draw a second step. Up to a minute |
| `result.txHash` | "Gone to {whole address}" with `result.balances`, the link, and `result.skipped` by name: they stayed |
| `result.txHash === null` | "**Nothing moved.** Every coin refused to be sent. It is all still here.", with each `skipped[].reason` |
| `error && unsure` | "I don't know if it went. **Look before you try again**", the account on the chain, and Look again. No bow until then |
| `error && !unsure` | `error`, "Nothing was sent." |

It is sent once. After a send that went, or for `otherVaults`, mount it anew.

**Leave alone:** `ctx`, `loadingCtx`, `open`, `plan`, `clientSide`, `checkInBrowser`, `checkPasted`, `sweepInBrowser`, `sweep`. `check` and `recover` pick the right one of them.

---

### `useStopAll`: stop all of mine

`useStopAll({ session, onSend?, onDone? })`, `session` being `account?.session ?? null`: with null it asks for the login itself, so a failed account read never takes this button away. The stop hill mounts it, from its first use on (`frame/stop-hill.tsx`, drawn by `frame/stop-all.tsx`, words `all…` in `STOP`): send people there with `/home#stop`. What it sent holds for the whole tab (`useStopFence()`), also for the Perps permission.

| Returns | Type | What it is |
|---|---|---|
| `phase` | `"signed-out" \| "checking" \| "failed" \| "ready" \| "review"` | Signed out: draw nothing. Failed: "Your login could not be confirmed, and the stop is bound to it.", `checkLoginAgain` |
| `what` | `string` | Beside the first button |
| `openReview`, `reviewBlocked` | | First touch: it opens the question and sends nothing |
| `question`, `review`, `panel` | `string \| null`, the login, a ref | **The second touch's text, whole**, above its button, with `review.address`. `panel` goes on that section with `tabIndex={-1}` |
| `stop`, `stopBlocked`, `closeReview` | | The second touch, and Cancel |
| `sending`, `shown` | `boolean`, `string` | "Stopping…"; the answer in `role="status"`, also after the hill was closed and opened again |

`session`, `hosted`, `ready`, `ownFailed`, `setOwnRevision`, `setReview` and `setMessage` are the old drawing's.

It ends Spot, Perps and Solana of this login, and on a site for many their memory too. It sells nothing, sends nothing out and ends no key on the chain. An answer that got lost is said as that and never asked again by itself.

---

### `useConvert`: ETH or SOL in

Mount it only while `converts` of `useArrivalWatch` is true, one mount for each way, each with its own `key` (`"eth"`, `"sol"`). It signs nothing: it shows Relay's price and hands over a link.

`useConvert({ sources, agent, balances, gasSponsored, defaultFrom, onLeave })`: ETH is `sources={ETH_SOURCES}` and `defaultFrom={session.address ?? ""}`; SOL is `sources={["sol-solana"]}` and `defaultFrom=""`. `agent` is the permission's account; `balances` and `gasSponsored` are from `account.status`; `onLeave` is `startWatch`.

| Returns | Type | What it is |
|---|---|---|
| `phase` | `"no-amount" \| "loading" \| "error" \| "ok"` | It asks 0.4 seconds after typing stops |
| `source`, `sourceId`, `setSourceId` | | Which network the ETH is on: `source.asset`, `source.network`, `source.slippageBps` |
| `amountText`, `setAmountText`, `amountInvalid`, `tooMuch`, `intoReserve`, `reserve` | | The amount as typed. "Enter an amount like 0.05."; more than that wallet holds; less than its next fee stays |
| `fromText`, `setFromText`, `balanceText`, `reserveText` | | The wallet it comes from, only for Max, and the two lines about it |
| `onMax`, `maxBlocked`, `maxBusy`, `maxError` | | Max |
| `priced` | quote or null | `amountIn`, `amountInUsd`, `expectedOut` ("about"), `minOut` ("at least, or Relay refunds you"), `route`, `fees[]`, `slippageBps`, `impactPercent`, `etaSeconds`. `usd(text)` writes Relay's dollars |
| `current` | | In `"error"`: `current.reason`, and Try again: `priceAgain` |
| `gasAsk` | `{ why, amount, direct, href } \| null` | It has no ETH for fees, or we could not read it: `why`, then with `direct` "Also send about {amount} ETH straight to the same address on Robinhood Chain." (`amount` null: about $2 of ETH), else a second link `href` |
| `relayHref`, `leave` | `string \| null`, `() => void` | Where they sign |

`amount`, `from`, `fromValid`, `read`, `max`, `agentGas`, `needsGas` and `gasAside` are what these are made of.

Before the link: about, at least, the fees, the slippage cap; that they sign on relay.link with their own wallet and must compare the recipient, **with our whole address beside it**; that Relay prices again there, and Max Slippage has to be set to the cap. Then `<a href={relayHref} target="_blank" rel="noopener noreferrer" onClick={leave}>`: one press does both. Leaving is not "in".

---

### `useArrivalWatch` and `useArrival`: is it in

`useArrivalWatch({ agent, chainId, balances })`, once for the whole of Add money, with `key={agent}`, after the account was read. It keeps what it waits for in this tab for a day, also over a reload.

| Returns | Type | What it is |
|---|---|---|
| `network`, `converts` | `string`, `boolean` | The network's name; ETH and SOL can be offered here |
| `agentUsdg` | `bigint \| null` | The account's dollars now, in millionths |
| `watch`, `startWatch(quote)`, `stopWatching()` | | What it waits for. `startWatch` is the `onLeave` above |
| `setWatch(watch)` | | For USDG sent by hand: `setWatch({ baseline: agentUsdg, minOut: 1n, openedAt: Date.now() })` when they say it is sent. **Never on Copy** |

`useArrival({ watch, current: agentUsdg, now: Date.now })` belongs in a component that is there only while `watch` is. It gives `text` (today's sentence), `settled`, `lookOnRelay` (a link or null) and `arrival`:

| `arrival.kind` | Say |
|---|---|
| `"waiting"` | "Watching for it." |
| `"arrived"` | "{rise} is in.", once, then `stopWatching`. A sale raises the dollars too: if one landed meanwhile, "Cash went up by {rise}." |
| `"partial"` | Some of it came, less than the least that was promised |
| `"late"` | 15 minutes: "Nothing yet.", and where to look. Never that it went wrong |
| `"unread"` | We could not read the account just now. Our read, not their money |
| `"no-baseline"` | We did not know what was there before, so we cannot tell |

---

### `useCopyAddress`, `useCopy`, `useSavedWalletRow`

- `useCopyAddress(agent)` → `{ copied, error, copy }`. For an address money is sent to. Show `error`: whoever pastes an old address loses the money.
- `useCopy(value)` → `{ done, copy }`. For everything else. `done` lasts 1.2 seconds; a blocked clipboard says nothing.
- `useSavedWalletRow(w)` → `{ bal, failed, showKey, setShowKey, empty }` for one of `savedWallets`. `bal` null is "reading", `failed` is "couldn't read"; its parts are like `funding` above: `empty` knows of no coin. With `w.ownerKey`: Show, Copy, and "Anyone who reads it can take the funds. Never paste it into a site that asks for it." Hide it again after a while.

---

### `useHolderLink`: $MERRYMEN in another wallet

No arguments.

| Returns | Type | What it is |
|---|---|---|
| `phase` | `"name" \| "sign"` | Name a wallet; sign the message for it |
| `linked` | `{ address, at } \| null` | The linked wallet. With `reads: null` nobody could read it, so say nothing about it |
| `reads` | `"linked" \| "login" \| "none" \| null` | Which wallet counts now |
| `standing` | `"counting" \| "unclaimed" \| "claimed-elsewhere" \| null` | Whether the linked one counts. The sentence for each is in `LinkedWallet` of `terminal/HolderLink.tsx`: carry them over whole |
| `holder`, `setHolder`, `start`, `startBlocked` | | The address box and its button. Call `start()` with nothing in it |
| `challenge`, `signer` | `{ message } \| null`, `string` | The whole message and the wallet it is for, both shown before a signature. The address cannot be edited now |
| `signHere`, `signature`, `setSignature` | | Sign with a wallet in this browser, or paste a signature made elsewhere: always offer both |
| `submit`, `submitBlocked` | | The second press, which links |
| `copyMessage`, `cancel`, `unlink`, `relink`, `refresh` | | |
| `busy`, `error`, `note` | | `note` only while there is no `error` |

Before the signature: "It moves no funds.", and that a wallet counts for one account at a time and can move once in 24 hours.

---

### `useResignPrompt`: the permission is too old

`useResignPrompt({ exists, grantedAt, tenant, href })`, mounted by the shell: `exists={account ? account.status.exists : null}`, `grantedAt={account?.status.grant?.grantedAt ?? null}`, `tenant` the signed-in address or null, `href={resignHref}`. Null means not read. Not on Solana, not on a Perps page, not during a money check.

| `phase` | What to draw |
|---|---|
| `"hidden"` | Nothing |
| `"dialog"` | The question, once for each change of the rules: it was signed before the last update, so some trades may be refused; renewing ends the old permission first and costs network fees; anything changed since then counts from the new signature on. `go`, or `dismiss` |
| `"strip"` | One quiet line with `go`. It has no way to be closed and stays until the permission is new |

`dialog` is a ref for a real `<dialog>`; without one, draw your own and leave it. `go` is a whole page load and signs nothing.

---

### `useGloamFunding` and `useGloamWithdrawal`: Gloam

`useGloamFunding({ address, chainId })` → `href` (null: draw nothing), `copyAddress`, `status` (`"copying" | "copied" | "failed" | null`), `copyBlocked`. The words are `fund.gloam.*` in the messages. When copying did not work, the whole address stands there.

`useGloamWithdrawal({ wallet: gloamWallet({ account, chainId, ownerKey, privyOwner }) })`, only when `gloamWithdrawalOffered(chainId)`, with `key={chainId + account}`. One that was saved always lies on top of "Take money out": mount it when the place opens, not when somebody unfolds it.

| `phase` | What to draw |
|---|---|
| `"closed"` | The fold. `setOpen(true)`. **If `error` is set, open it** |
| `"checking"`, `"unreadable"` | Looking for a saved one; that did not work (`error`), so nothing is offered |
| `"form"` | `amount`, `setAmount` and `receiveTag`, `setReceiveTag`, up to 500 USDG. `review`, off while `reviewBlocked`. It signs nothing |
| `"prepared"` | The whole account, the amount (`amountUsdg`), the whole receive address (`record.receiveTag`), the network, the highest fee (`maxFeeEth`, may be "Not estimated"). The box `confirmed`, `setConfirmed`, empty each time. Then `approve`, off while `approveBlocked`. Or `clear` |
| `"signed"` | "This withdrawal is saved. Checking it will reuse the same transaction." `approve` checks it, off while `checkBlocked`. It cannot be cleared |
| `"confirmed"` | `transactionUrl`, and that it is claimed in Gloam. `clear` for another one |
| `"reverted"` | No USDG arrived there; a fee may have been spent. `clear` |

`clear` is off while `clearBlocked`. `backup` downloads the receipt. `hasSigner` false: sign in as the owner. `status` and `error` are sentences. `loaded`, `busy`, `pending`, `final` and `gasCeiling` are the old drawing's.

---

### `useEnergyNote`: the bowl

`useEnergyNote({ view, remedies, account })`: `view` and `remedies` are `energyNow` and `remedies` of `useTalk`, or `fundingNotices(account).energy`; `account` is the whole address.

| `phase` | What to draw |
|---|---|
| `"none"` | No bowl |
| `"unread"` | "I can't see it. That is our read, not your wallet." |
| `"low"` | One quiet line with `full` and `used` (such as "3 of 10 AI reviews"); a bar for each of `bars`, `{ label, bar: { used, allowed } }`. A bar that was not read is not there |
| `"spent"` | It picks up at 00:00 UTC. Stop-losses, take-profits and the owner's own orders still run. Then only what `route` allows, and "Or change nothing." |

| `route` | Offer |
|---|---|
| `"send"` | Send $MERRYMEN to `account`, whole, with `copyAddress` and `copy` (`"idle" \| "copied" \| "error"`). And by `remedies.usdg`: `"ready"`: "Ask me to get it", which only fills the writing line; `"paper"`: not with practice money; `"resign"`: renew first; null: nothing more |
| `"not-mainnet"` | Do **not** show the address: what is sent there would not count |
| `"own-wallet"` | Keep it in one's own wallet |

Never a word about the token's price, nor a fee in percent.

---

### Three helpers under the withdrawal

- `whoSigns(…)` (`who-signs.ts`): the table of `hand` above, as one function. `useRecover` calls it. `knownAccount(account)`, in the same file, is what goes into it as `server`.
- `accountOfSigner(signer, chainId, wallet)` (`account-of-signer.ts`): the account a sign-in owns, worked out from its wallet. It reads the chain and signs nothing.
- `mayHaveGone(error)` (`may-have-gone.ts`): whether "Nothing was sent" may be said. `unsure` is its answer.

**No hook, because there is no logic:** a money check is drawn from `pausedRecovery`, `recoveryDetail`, `recoveryMemory` and `recoveryFunds(status)` in `terminal/recovery-view.ts`, a stopped agent's last worth from `stoppedFigure(book)` in `terminal/owner-state.ts`. The figure is the last recorded one, with its date, and never "now".
