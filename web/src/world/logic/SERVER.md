# What the server answers

For whoever builds the new screens. One part per address: what to send, what comes back, every refusal, an example.

**For all of them**

- The session is the `mm_session` cookie, so a plain same-origin `fetch` is signed in. There is no other way to say who you are, and no way to ask as somebody else.
- "Hosted" is merrymen.dev. "Own machine" is a self-hosted install: nobody signs in there, and the one agent is the one on the disk.
- A refusal is `{ "error": "a sentence", "code": "a-code" }`. Choose your words by `code`; `error` is there for people who read the answer raw.
- `Retry-After` is in seconds, on every 429 and on a 503 that passes by itself.
- 429 `slow-down`: more in a minute than a person asks for. The talk, signing in, orders, looking a coin up, search, prices and pictures from outside, a coin's page, reading another agent and likes keep such a pace; each route says its number and why. `error` is a sentence to show as it is, and for an order it says that nothing was ordered. Buying and selling are counted apart, so a sale never waits for purchases.
- `null` always means "we could not read it" or "it was never recorded". It is never a zero. Draw a dash.
- `?wallet=perps` is refused with 400 `wallet-not-supported` everywhere below.
- Times are whole seconds since 1970 unless a line says otherwise.

---

## `GET /api/voice`: is the horn on?

Anybody may ask. Not stored by the browser, so ask once when Home opens.

```json
{ "on": true, "why": null, "service": "Groq", "maxSeconds": 30, "maxBytes": 1500000,
  "types": ["audio/webm;codecs=opus", "audio/mp4", "audio/wav"] }
```

- `on: false` comes with `why: "voice-off"` (nobody switched it on, the usual case) or `"voice-not-configured"` (switched on, no key). Draw the quill, not the horn.
- `service` is the company that turns voice into words: "Groq" or "OpenAI". Name it before the first recording.
- `types`: take the first one `MediaRecorder.isTypeSupported` says yes to. Chrome, Firefox and Safari all take one of the first two.
- Stop the recorder at `maxSeconds`. One spare second is allowed on the server, no more.

## `POST /api/voice`: one recording into words

Signed in (own machine: nobody). The body IS the recording: `fetch("/api/voice", { method: "POST", body: blob, headers: { "content-type": blob.type } })`. No form, no JSON.

```json
{ "text": "sell half of the pepe" }
```

`{ "text": "" }` means nobody was heard: "I didn't catch that. Nothing was sent." It is an answer, not an error, and an accidental press ends here at no cost.

Nothing reaches the agent from here. Show the words, then send them through `/api/chat` as typed ones.

| status | code | what to do |
|---|---|---|
| 401 | `signed-out` | ask to sign in |
| 400 | `sound-cut-off` | "Nothing was sent." Offer again |
| 413 | `sound-too-big`, `sound-too-long` | over 1.5 MB, or over 30 seconds |
| 415 | `sound-type`, `sound-unreadable` | a recording we cannot measure; offer writing |
| 429 | `voice-too-often` | more than 6 in a minute |
| 429 | `voice-day-owner`, `voice-day-everyone` | this owner's 100 for today, or everybody's; writing still works. `Retry-After` runs to midnight UTC |
| 502 | `voice-failed` | the company gave no words. "Nothing was sent." |
| 503 | `voice-off`, `voice-not-configured` | as in GET |
| 503 | `voice-busy` | the company is full, try again in a moment |
| 503 | `voice-count-unread` | today's count could not be read, so we do not spend; offer writing |
| 504 | `voice-slow` | nothing within 20 seconds |

What leaves for the company: the sound, and a line of spelling help with our own words and the names of the coins this agent holds. No address, no amount, no owner. Merrymen keeps one number per owner per day and nothing else. What the company keeps is the company's own rule: say who it is, and do not promise for them.

If a page ever wants to play the recording back, our content policy blocks `blob:` sound today.

## `GET /api/speak`: can a new sentence be spoken?

Anybody may ask. What was recorded (`voice/`) needs neither this nor the next one.

```json
{ "on": true, "why": null, "service": "ElevenLabs", "maxLetters": 300 }
```

- `on: false` comes with `why: "speak-off"` (the usual case), `"speak-not-configured"` (switched on, no key) or `"speak-resting"` (the company refused the key or the bill in the last five minutes; ask again later).
- Nothing is sent before the owner has said yes beside the name in `service`. `voice/allowed.ts` keeps that yes, in this browser and for this company only. Another company asks anew. Whoever has picked another language is not asked at all: the voices speak English, and there only the sounds without words are heard.

## `POST /api/speak`: one sentence with its sound

Signed in (own machine: nobody). `{ "text": "Bought $5 of PEPE just now.", "figure": "robin" }`, or `john`, or `wren`. The answer is the sound itself (`audio/mpeg`). The header `X-Words` says when each word begins, in milliseconds from the start: one number for every word between two spaces.

A page does not call this. It calls `babble(text, { any: 240 })`: that plays the recording if there is one, asks here if it may, a sentence or two at a time, and makes the small sound otherwise.

The words have to be the agent's own: what it answered in the talk in the last half hour, the reasons of its last 60 decisions, or the app's own sentences with a name, a time or a sum in them. So a new sentence in `places/home/words.ts` or `words-show.ts` can be spoken at once, and one that a page makes up for itself cannot: add its list to `voice/own.ts`.

| status | code | what it means |
|---|---|---|
| 400 | `speak-unreadable` | no text, or nobody's voice |
| 401 | `signed-out` | the page stops asking for ten minutes |
| 403 | `speak-not-said` | not the agent's own words. The next sentence may be |
| 413 | `speak-too-long` | over 300 letters |
| 429 | `speak-too-often` | more than 24 in a minute |
| 429 | `speak-day-owner`, `speak-day-everyone` | this owner's 3,000 letters for today, or everybody's. `Retry-After` runs to midnight UTC |
| 502 | `speak-failed` | the company gave no sound |
| 503 | `speak-off`, `speak-not-configured`, `speak-resting` | as in GET |
| 503 | `speak-busy` | the company is full, for ten seconds |
| 503 | `speak-count-unread` | today's count could not be read, so we do not spend |
| 504 | `speak-slow` | nothing within 12 seconds |

None of these is ever shown. The words stand on the page, and the small sound is heard instead.

What leaves for the company: the sentence and the number of the voice. Merrymen keeps one number per owner per day and nothing else.

---

## `GET /api/opening`: what a new agent is allowed today

Anybody may ask, signed out too. The same answer for everybody; a browser may keep it for 30 seconds.

```json
{ "level": "paper", "asOf": 1766650000, "why": null }
```

| level | what a new agent may do | what to say before somebody pays in |
|---|---|---|
| `trade` | everything its owner allows | nothing: hide the waiting line |
| `exits-only` | sell only, so for a new one: nothing yet | the waiting line |
| `paper` | practice only | the waiting line |
| `observe` | look and think, start nothing | the waiting line |
| `held` | it is not started at all | the waiting line |
| `unknown` | we do not know | the waiting line. Never "it is open" |

The waiting line is SPEC 3.3's "New ones wait until Merrymen opens real trading for them. We can't give a date."

- `asOf` is when the machine that runs the agents last said so (it speaks once a minute). Null on an own machine, where the answer is that machine's own setting.
- `why` comes only with `unknown`: `no-word` (nothing said in the last ten minutes), `not-understood`, and `unread` (we could not look) with the 503 below.
- It is about NEW agents. What an existing one may do is in its own status: `/api/grants` and `/api/why-quiet`.
- A word that was never said, or that is too old or new to us, is `unknown` with status 200. When we could not look at all it is 503 `opening-unread`, with `unknown` and `unread` in the body as well: keep what the page knew, and ask again.

---

## Looks: `GET /api/look?slugs=a,b,c`

What agents look like, for anybody. One to sixty public addresses (the `slug` on the leaderboard, on posts and in the room). Sort them and leave out doubles, so that two screens ask the same question and the browser answers the second one itself. It may keep an answer for a minute.

```json
{ "looks": { "7k2m9x4qwzabcdef": { "v": 1, "body": "wren", "seed": 412, "dyes": { "hair": "#e58aa6", "tips": "#ffd0da", "skin": "#fbd3b8", "cloth": "#5f7d3a", "accent": "#8a3a55", "legs": "#5b4154", "light": "#f2e8d8" },
  "face": { "iris": "#4fa58a", "brow": "#a8566f", "line": "#3a1a24", "shape": "bright", "brows": "fine", "mark": "freckles" }, "worn": ["feather", "quiver"] } } }
```

- **Who is missing from `looks` was never dressed.** That is most agents and not a gap: draw `lookOf(slug)` from `web/src/world/look.ts`. It is the same face for every visitor.
- A 503 is different: we could not look. Keep the faces already on screen, or draw `lookOf(slug)` and ask again.
- No name, no owner, no money in here.

## `GET /api/look`: my own

Signed in. The same as above for the asker's own agent, but never kept by the browser, so it is right straight after "Wear it".

```json
{ "slug": "7k2m9x4qwzabcdef", "look": null }
```

- `look: null`: not dressed yet, draw `lookOf(slug)`.
- `slug: null` with a session: this login has no public address yet. Signing in with email or X gives one, a wallet gets one with its first permission.
- On an own machine `slug` is always null, because nothing there is public. Grow the face from the agent's account instead: `lookOf(smartAccount)`.

## `PUT /api/look`: wear it

Signed in (own machine: nobody). JSON: `{ "owner": "0x…", "look": { … } }`, the whole look every time. `owner` is the wallet the page is showing (`tenant` in `/api/grants`), so that a forgotten tab can not dress another login's agent; an own machine may leave it out. Answers `{ "slug", "look" }`, the look as it was kept.

| status | code | what to do |
|---|---|---|
| 400 | `look-not-right` | `field` names the part, for example `dyes.accent`. The mirror offered something the server does not know |
| 400 | `look-not-json`, 413 `look-too-big` | our mistake, not the owner's |
| 400 | `slugs-not-right` | GET only: no address, more than 60, or one that is not an address |
| 401 | `signed-out` | keep the look in the browser and ask to sign in |
| 404 | `no-agent` | no public address yet: keep the look in the browser, send it once there is one |
| 409 | `owner-changed` | another wallet is signed in now. Read the page again |
| 429 | `look-too-often` | more than 20 in a minute |
| 503 | `look-unread` (GET), `look-not-saved` (PUT) | say it was not saved; keep what is in the mirror |

### `web/src/world/look.ts`

- `lookOf(slug)`: the face somebody is born with. `lookFrom(seed)`: anybody at all. `lookFrom(seed, before)`: somebody new who never has the body of `before`; for *Another* and *Shuffle*. Take the seed from `crypto.getRandomValues(new Uint32Array(1))[0]`. For a pin, copy that part from the old look into the new one.
- `drawn(look)`: the same look in the drawing's own numbers (`Look` in `engine/actor.ts`).
- `checkLook(raw)`: the server's own check. Use it on what the browser kept.
- `BODIES`, `SHAPES`, `BROWS`, `MARKS`, `WORN`, `COLOURS` are the lists for the mirror. A colour an owner mixes may be any `#rrggbb` except the stop red and its neighbours. `mark: "beard"` takes the colour of the brows; on Robin and Wren it is a tuft on the chin only.
- `worn` has one thing at most in each place (`head`, `face`, `back`, `hand`, `friend`, `air`). Nobody is born with anything in their hands.
- Changing a colour set, a list or the order of the dice gives every undressed agent another face. A test stops you; change its number only before the new look is live.

---

## `GET /api/why-quiet`: why is my agent quiet?

Signed in, always about the asker's own agent (own machine: the agent there). Never stored by the browser. Ask when Home opens and at most once a minute after that.

```json
{ "code": "market-shut", "whose": "nobody",
  "say": "The stock market is closed, so I have no fresh prices to buy by. I look again when it opens.",
  "since": null, "at": 1798038000, "rule": null }
```

- `say` is ready to show, in the agent's own voice. `whose` is whose job it is: `owner` (offer the one button), `merrymen` (offer nothing to sign or send), `nobody` (it passes, or it is how the owner told it to trade).
- `since`: a state that still stands began then ("since 14:02"). `at`: this was said or happened then ("40 minutes ago"). Never both. Both null: no record says when, so draw no time. It is not "just now".
- `rule` only comes with an order that was turned back. `ownerRejectRuleLabel(rule)` from `@merrymen/thesis` has the words. Never show the rule itself.
- **One reason is not in here:** a way of trading that needs $MERRYMEN. The screen already has that from the agent's status, and it comes first.
- `code: "nothing-recorded"` is an answer: "Nothing was recorded. Ask me." A 503 is not. Say that the records could not be read, and keep what was on screen.
- On an own machine a reason that is Merrymen's job is the owner's, with its own sentence.

| whose | codes |
|---|---|
| owner: permission | `never-signed`, `stopped`, `permission-ended`, `dead-policy`, `wrong-chain`, `grant-too-wide`, `coins-locked` |
| owner: money | `no-gas`, `no-cash`, `too-little-cash` |
| owner: settings | `both-off`, `live-not-enabled`, `stocks-only`, `new-coins-off`, `nothing-fits`, `own-key-failing`, `own-breaker` |
| owner: Telegram | `paused` |
| merrymen | `held-for-check`, `rollout-hold`, `real-trading-not-open`, `sells-only`, `no-executor`, `could-not-start`, `not-picked-up`, `silent`, `prices-unread`, `prices-stuck`, `coins-unread`, `some-coins-unread`, `coin-unread`, `records-late`, `thinking-failed`, `blocked` |
| nobody: it waits | `just-signed`, `getting-ready`, `first-money-checked`, `loss-stop`, `day-spent`, `trades-spent`, `energy-spent`, `savings-day`, `savings-network`, `savings-unread`, `savings-coins`, `market-shut`, `prices-old`, `fetching-cash`, `waiting-for-chain` |
| nobody: what it did | `looked-and-held`, `checks-said-wait`, `undecided`, `nothing-to-do`, `no-coin-passed`, `turned-back`, `no-price`, `did-not-land`, `decided-not-sent`, `traded`, `nothing-recorded` |

`WhyQuiet`, `WhyCode` and `WHY_CODES` are in `web/src/lib/why-quiet.ts`, which a screen may import.

| status | code | what to do |
|---|---|---|
| 401 | `signed-out` | ask to sign in |
| 429 | `why-too-often` | more than 10 in a minute; keep the last answer |
| 503 | `why-unread` | "I can't read my records right now." Keep the last answer |

---

## `GET /api/eligible?addresses=0x…,0x…`: can my agent buy this coin?

One to twenty coins by their addresses, with commas between them. Signed in, always about the asker's own agent (own machine: the agent there). Never stored by the browser. Ask once when the coin opens, for all the coins on the screen in one request, and again after the owner signed or changed something. Not on a timer.

```json
{ "asOf": 1798038000,
  "coins": {
    "0x1111111111111111111111111111111111111111": {
      "can": "no", "code": "not-allowed", "whose": "owner", "fix": "list-and-sign",
      "say": "You haven't allowed me to touch this one.",
      "token": { "symbol": "PEPE", "decimals": 18 } },
    "0x2222222222222222222222222222222222222222": {
      "can": "yes", "code": "ready", "whose": "nobody", "fix": null,
      "say": "I can buy this. Size, daily limit and price are checked again when I try." } } }
```

- The keys are the addresses **in lower case**. The order of the request is not kept.
- `say` is one sentence, ready to show. It is the first thing that stands in the way; there may be more behind it, so ask again after a fix.
- `can: "yes"` is not a promise. The worker and the chain judge every order again. `"unknown"` means nothing we could read forbids it and something could not be read: keep the button to ask. `"no"` means an order would be turned back now.
- It is about an order **the owner gives**. What the agent finds by itself may go another way: that is `only-by-myself`.
- A day's spent energy is not in here. It holds back what the agent starts by itself, never an order.
- When the coin index does not answer within four seconds, coins get `not-checked`. That is common while the index refuses us, and it is never "no".

`fix` is the one button, null when there is nothing for the owner to press:

| fix | what the button does |
|---|---|
| `sign` | sign a new permission |
| `list-and-sign` | put the coin on the list of own coins (`customTokens`), **then** sign. In that order: a signature covers the list as it is when signed |
| `list` | put it on the list of own coins. The permission covers it already |
| `basket` | put the stock in the basket (`basketSymbols`). Say that the agent then also buys it by itself |
| `asset-mode` | the switch for stocks, coins or both (`assetMode`) |
| `real-trading` | the switch for trading with real money (`liveTradingEnabled`) |
| `money` | show where to send it: ETH for the network's fees when it is `no-gas`, USDG when it is `no-cash` |
| `telegram` | it was paused there, and `/resume` there ends it |
| `own-breaker` | the stop contract the owner set up themselves, to be reset by them |

`token` stands beside `list` and `list-and-sign` and nowhere else. It is the coin's ticker and decimals as its own contract says them: with the address, exactly one entry of `customTokens`.

- `null` means they could not be read now, so there is nothing to put on the list yet. Offer to ask again, never to add it, and never fill it in from somewhere else: the label in a list of coins was written by whoever made the pool.
- The answer waits two seconds for it at most. What the chain says after that is there for the next question, and a coin that was read once costs nothing again. One owner can ask about forty coins a minute that nobody asked about before; the ones after that are `null` too.
- A coin whose contract says a name that another coin has is `shared-name`, with no button, even when the coin index knew nothing of it.
- An agent on the test network always gets `null`.

The codes, in the order they are looked for:

| code | can |
|---|---|
| `my-energy`, `my-dollars` | no: not something to buy |
| `no-way-in` | no, for every agent: the coin finder's table and the chain say that it only trades in pools no agent can use. Only with the finder on, and only when that is known |
| from `/api/why-quiet`, said first: `never-signed`, `stopped`, `permission-ended`, `dead-policy`, `wrong-chain`, `grant-too-wide`, `held-for-check`, `rollout-hold`, `real-trading-not-open`, `sells-only`, `no-executor`, `could-not-start`, `not-picked-up`, `silent`, `prices-unread`, `blocked` | no, for every coin |
| `no-way-out`, `halted`, `shared-name` | no: nothing the owner signs would change it |
| `old-permission`, `not-in-basket` | no: a stock |
| `not-allowed`, `only-by-myself`, `not-signed-yet`, `not-on-list` | no: a coin |
| `told-stocks-only`, `told-coins-only` | no: the owner's own word |
| `no-trusted-price` | no: the pool is smaller than this owner's agent asks for |
| from `/api/why-quiet`, said last: `no-gas`, `no-cash`, `both-off`, `live-not-enabled`, `paused`, `own-breaker`, `coin-unread`, `loss-stop`, `day-spent`, `trades-spent`, `first-money-checked`, `just-signed`, `getting-ready` | no, for every coin, for now |
| `not-checked` | unknown. Also when little money lies in the pool an agent would use: only the agent measures how deep it is at the price of now |
| `ready` | yes |

`CanBuy`, `Fix` and `COIN_CODES` are in `web/src/lib/can-buy.ts`, which a screen may import.

| status | code | what to do |
|---|---|---|
| 400 | `addresses-not-right` | none, more than twenty, or one that is not an address |
| 401 | `signed-out` | the first line is "Connect your wallet", not a reason |
| 429 | `eligible-too-often` | more than 20 in a minute; keep the last answer |
| 503 | `eligible-unread` | "I could not check." Never "you haven't allowed me" |

---

## `GET /api/theses?real=1&limit=5`: the newest real trades

Anybody may ask. Buys and sells that landed on the chain with real money, newest first, **however long ago**. For the front page of a visitor. Once a minute is enough; the answer may be half a minute old.

```json
{ "source": "sqlite", "tradesComplete": true, "figuresIncluded": false,
  "theses": [ {
    "name": "Robin", "slug": "7k2m9x4qwzabcdef", "handle": null, "handleVerified": false, "trencher": false,
    "action": "buy", "symbol": "T9E9E9E9E9E9", "displayName": "PEPE", "token": "0x9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e",
    "head": "buy PEPE (T9E9E9E9E9E9)", "reason": "Volume came back after two flat days.", "post": null,
    "outcome": "landed", "outcomeText": "landed", "shadow": false, "paper": false,
    "at": 1798038000, "firstAt": 1798038000, "said": 1, "unchangedSince": null, "sizeUsdg": null,
    "entryPriceUsd": null, "realizedPct": null, "realizedUsd": null, "markUsd": null, "mcapUsd": null,
    "postId": "2d28e8bd20f469d5a41537b352e2dd2c" } ] }
```

- Every row in here really happened. **Do not look at `paper`**: it says what that agent does today, and one that practises now may have traded with real money before.
- Say the true age of `at`, however old it is. Never "just now" because it is the newest.
- The words are `post` in quotation marks when there is one, else `reason` without them. The coin is `displayName`, else `symbol`. `slug: null`: a name without a link.
- `source: "sqlite"` with no rows: nobody has traded with real money yet. `source: "none"`: we could not read it, "We can't reach Merrymen."
- No gain, no loss and no "since" in here, so nothing to boast with. `limit` is 1 to 20, anything else is 5. `tradesComplete: false`: there are more than these.
- Without `real=1` the address answers as it always did, and `limit` does nothing.

## `token`, on every public post

New on each post of `/api/theses` (all its forms) and of `/api/agents/<slug>`: the address of the coin or stock the trade was in, in lower case, for `/t/<token>`. It is there for trades that were turned back and for practice trades too.

- `null`: a view, a plan that never became a trade, or one post that stands for trades in two coins of the same name. Then the coin opens nothing. Never look for it by its name.
- It says which coin a trade was in. It does not say that the agent has it now: never write "held".

---

## `GET /api/trades`: every trade my agent ever made

The newest first, back to the very first. Signed in, always the asker's own (own machine: the agent there). A stopped agent's trades are still here, and those of an earlier account. Never for Perps. Not stored by the browser.

`?limit=` 1 to 50, else 20. `?older=` the `older` of the last answer, exactly as it came. `?practice=1` the practice trades.

```json
{ "asOf": 1798038000, "practice": false, "older": "1798030000.4182",
  "trades": [ {
    "id": "4190", "at": 1798036200, "real": true, "state": "landed", "kind": "trade", "side": "buy",
    "coin": "0x9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e", "symbol": "PEPE", "name": "Pepe the Frog",
    "askedUsdg": 5, "figures": "receipt", "cashUsdg": 4.98, "amount": "404878.04", "priceUsd": 0.0000123,
    "fee": "mine", "feeUsdg": 0.0021, "madeUsdg": null,
    "why": "Buyers came back.", "refusal": null,
    "hash": "0x…", "link": "https://robinhoodchain.blockscout.com/tx/0x…" } ] }
```

- `older: null`: that was the first one ever. What is traded while somebody reads shifts nothing.
- **Real and practice never come together.** Without `practice=1` these are the orders that were really sent. What a limit turned back before it was sent moved nothing and is not here; `/api/feed` has those.
- `real: false` in the real list is the test network, or one we do not know. Draw it as not real.

| state | what to say |
|---|---|
| `landed` | bought, sold: the chain has it |
| `sent` | sent, and we do not know how it ended. Never "bought" |
| `failed` | it came back from the chain. Nothing was bought or sold; a small network fee may be gone. `refusal` says why, in plain words, or is `null` |
| `practice` | practice. Nothing was sent |
| `turned-back` | a practice order that was refused, with its `refusal` |

- `askedUsdg` is what the agent set out to spend, or what it meant to sell for. What moved is `cashUsdg` (paid, or received for a sale), `amount` (whole coins) and `priceUsd` (one by the other).
- **`figures: null` beside `landed`**: it landed, and nobody could read how much came. Then the three are `null` too: a dash, and `askedUsdg` still only as "asked". `amount: null` alone: we do not know how many decimals the coin has.
- `amount` is text because it is exact. Shorten it to show it, never count with it.
- `fee` is who paid the network: `mine` with `feeUsdg`; `unpriced`, I paid and what it was worth in dollars is not known; `paid-for-me`, it cost me nothing; `not-read`, nobody read it, **so never "free"**; `none`, practice.
- `madeUsdg` is only on a sale: more or less than it cost, before the network fee. `null` on a sale: "I can't prove yet what it made or lost."
- `kind`: `trade`, `savings-in`, `savings-out`, `energy`, `sent-away`, `other` (the records do not say what it was). Only a `trade` has a `side`; without one it was one coin for another, and `coin` is the one that came.
- `coin` is what it is, `symbol` and `name` are what it calls itself. `symbol: null`: it has no name, or borrows that of a stock. Then show the short address, `/t/<coin>` opens it. `name` is there only when it says more than the symbol.
- `why` is the agent's own reason, on one line, at most 600 letters. Text, never markup.

### `GET /api/trades?as=file`: the same as a table

For a spreadsheet (CSV), up to the newest 20,000, with `&practice=1` the practice ones. When there are more, its last line says so. Its name is in `Content-Disposition`: `merrymen-trades-2026-12-25.csv`.

- Fetch it, look at `res.ok`, then save the blob as `useGloamWithdrawal.ts` does. A plain link would save a refusal as a file.
- One column for each field above but `why` and `link`. An empty cell is a thing nobody knows. Times are in UTC.
- Say "All my trades as a file". It is a list, not a tax report.

| status | code | what to do |
|---|---|---|
| 401 | `signed-out` | the way in |
| 400 | `trades-not-right` | a wrong `limit`, `older`, `practice` or `as`: start from the newest |
| 429 | `trades-too-often` | 30 pages and 6 files a minute. Wait for `Retry-After` |
| 503 | `trades-unread` | "I can't read my own records just now." Never an empty list, never an empty file |

---

## `GET /api/grants`: after a stop, where the money is

`last` comes with `exists: false`: the account the owner's agent had when it was stopped, for good or for a renewal that never came (`stored: true`). With it the withdrawal finds the money in any browser. Owner only; never for Perps.

```json
{ "exists": false, "tenant": "0x…",
  "last": { "smartAccount": "0x…", "chainId": 4663, "owner": "0x…",
    "grantTokens": ["0x…", "0x…"], "binding": { "version": "privy-did-owner-v1" } } }
```

- Hand it to the withdrawal as it is: `useRecover({ server: status.grant ?? status.last, … })`. `whoSigns` then picks the right hand. With `binding` the account belongs to their email or X sign-in, and there is no recovery key to ask for.
- **No `last` is not "you have no account".** Nobody could name it: there never was an agent, it never started, or we could not read it just now. Pass nothing, and the withdrawal works the account out from the sign-in, as it does today.
- `grantTokens` are coins worth looking for, at most forty: what it held, what it bought, what the owner added. What is really there the withdrawal reads from the chain, so never draw this list as what they own. USDG, shares and savings are not named, because every withdrawal looks for those by itself. Keep "A coin is missing? Paste its address.". When we could not read them, the list is not there.
- Only the newest account. An earlier one is not mentioned, so never say "that is all there is".

---

## `GET /api/grants`: the last 24 hours, in my agent's own state

The state every screen reads already (`account.status`); only what is new in it is written here. Owner only, as before. `?wallet=perps` is answered by this address, but says none of this.

```json
{ "exists": true, "grant": { "caps": { "dailyUsdg": 50, "maxOpsPerDay": 20 } },
  "spentUsdg": 15, "opsToday": 3, "pendingUsdg": 10, "dayEasesAt": 1798121400 }
```

- `spentUsdg` of `grant.caps.dailyUsdg` is "$15 of $50 in the last 24 hours", exactly, with no "at least". It is the sum the day's limit is judged by: what landed as buys, **and also** what the agent put into savings, sent out or spent on energy. So never "bought for $15".
- `opsToday` of `grant.caps.maxOpsPerDay`: the trades that landed in those hours. **Sales count here**, and spend nothing.
- `pendingUsdg`: orders sent and not landed. The day holds them too, so "$10 more is on its way" stands beside the sum and never inside it.
- `dayEasesAt`: when the oldest of that spending stops counting: "The rope is at its end. It gives a little at 14:10. I can still sell." `null` when nothing was spent.
- The hours roll. There is no midnight, so never "today".
- Real money only. An agent that practises keeps its limits in practice too, and that is not counted here: these say what was really spent.
- All four are `null` together when we could not read them: a dash and no belt, never "$0". They are as old as `workerAliveAt`, so beside `workerStale: true` say from when they are.
- No agent, a stopped one or an older server: the four are not there at all. Read that like `null`.

---

## What was not read, and what is late

No page waits longer than two seconds for one of these answers. What could not be read by then is said, never guessed.

**`GET /api/grants`** asks its parts side by side: the chain for the balances, the ledger for the rest.

- `balances.cashUsdg`, `ethWei`, `vaultUsdg` are each `null` when the chain did not say. `balancesAt` is when the three were read (seconds), at most a quarter of a minute ago; `null` when one of them is missing.
- 503 `agent-unread` with `ownerFacing: true`: nobody could say whether there is an agent at all. That is never `exists: false`. Keep what is on the screen and ask again after `Retry-After`.

**`GET /api/feed`** is one agent's book: all of it, or none of it.

- `source: "none"`: it could not be read (or nobody is signed in). Its lists are empty because nothing was asked, and `landed`, `gasUsdg` and the deposits are `null`. Never "I haven't traded yet".
- `landed: 0` is only ever a count: nothing has landed. `null` beside `source: "sqlite"`: this ledger is too old to count it.
- `readAgoS`, only where the answer is late: a newer reading could not be had, and this is the last good one, so many seconds old, sixty at most. Say "as it was half a minute ago", or nothing, but not "now".
- `equity` is the last day and one point before it, enough for the worth now and the change since yesterday. A longer curve is on the agent's own page.

**`GET /api/news`** says whether there is anything newer than that. An open page asks it every three seconds and reads the book again while `seq` is above the `newsSeq` of the book it has (`useShellClocks` does it; nobody else has to): at once, then after 5, 15 and 60 seconds.

- `seq` only grows. It is counted up when a trade, its outcome, an event, a post, a decision, a deposit or a holding has come up from the agent, never for a new price.
- Compare it with the book you have, never with the last `seq` you saw: a book that was late or could not be read has not got the news in it.
- `seq: null`: nobody counts here (signed out, or an own machine). Never "nothing new".

**When the database says nothing at all**, each of these is given up after a second and a half of silence, with `Retry-After`. One that is only busy is waited for, eight seconds at most (the trades as a file: thirty).

- An owner's own: 503 `trades-unread`, `why-unread`, `eligible-unread`, `look-unread`, `settings-unread` (with `ownerFacing: true`: its sentence may be shown as it is). Unread settings are never the defaults: do not draw the form with them.
- For everybody: 503 `opening-unread` and `room-unread`. Both carry their old "not read" beside the code (`level: "unknown"`; `source: "none"` with the cursor that was sent), for a reader who looks at the body alone.
- `/api/search` gives what it found and says which half it could not look through: `unread: "agents"` or `"tokens"`. When it found nothing and could not look everywhere it is 503 `search-unread`, never an empty list.

**What everybody sees** (`/api/theses`, `/api/market`, `/api/leaderboard`, `/api/like-counts`, an agent's page, a coin's page) is worked out once and handed to everybody.

- `readAgoS` means the same in each of them: the last good one, so many seconds old. Without it the answer is as fresh as it can be.
- An agent's page may come with `equityRead: false`: the curve was not ready in time. It is there for the next question.
- A coin's page always says who holds it. `market.read: "unread"` and `candles.state: "refused"` are ours, not the coin's: "could not read the price", never "no market".
- 503, each with `Retry-After` and to be kept apart from "none": `market-unread`, `coins-unread` (also for the first quarter of a minute after a start), `coin-unread`, `agent-unread`. 404 on an agent's page is only ever an agent that does not exist.
