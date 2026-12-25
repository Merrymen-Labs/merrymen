# Where the rules of the old screens live now

For four months this file listed old components that no page drew any more and that
stayed in the tree all the same, because each of them was the only written record of a
rule its successor did not keep yet. On 25 December 2026 the web app was drawn anew
(`web/src/world`), and the old look and the terminal were deleted together with their
styles. This is where each of the rules went. A test of the new page holds every one of
them; `web/src/mounted.test.ts` fails if a test ever again reads a file that no route mounts.

| Written down in | The rule | Held by |
|---|---|---|
| `TokenFacts` | A refused index is not a coin that nobody has. No price feed, a price we could not read and a price from a chart are three things. A halt is said only when it was read. A split is explained beside a price that jumped. How many addresses hold a coin, and that few of them make it thin. No split of the traded dollars into buys and sells. On a launch curve the reserve is not money in a pool. | `world/places/market/coin-page.test.ts`, `app/(app)/t/[token]/honesty.test.ts` |
| `EntryTimeline` | Practice and estimates are never drawn as settled trades. A holder whose time is unknown is counted and not placed. Fills that could not be read are not an empty list. | `world/places/market/{coin-page,land}.test.ts` |
| `PriceLine` | Retired: one price line per coin, from its own pool or from the stock's feed, with what it covers said beside it. | `world/places/market/coin-page.test.ts` |
| `EquityLine` | A return is shown only where everything that was put in is proven. | `terminal/honesty.test.ts`, `world/places/agents/agent-page.test.ts` |
| `Feed` | Nothing happened and nothing could be read are two sentences. | `world/places/agents/*.test.ts` |
| `WallBand`, `WallPanel` | Retired as a band. What the signature holds and what the worker counts is on the page of the permission. | `world/places/money/permission.test.ts`, `scripts/ci/true-words.test.mjs` |
| `YouClient` | Why an order was turned back, in the words of the rule. | `world/logic/refusals.test.ts`, `world/places/home/*.test.ts` |
| `TokensClient` | How many coins were looked at, by which measure, and that the index could not be reached is said once above the list. An empty list is never filled with something else. | `world/places/market/lists-page.test.ts`, `app/api/discoveries/honesty.test.ts` |
| `CandleChart` | A real price never reads $0.00. A chart that throws takes nothing else with it. Holes stay holes and are told to whoever cannot see them. The library that draws the candles is named with a link. | `terminal/honesty.test.ts`, `world/places/market/{chart-falls,land}.test.ts` |
| `KillSwitch` | A stop is stopped only when the server has said so. | `world/logic/useStop.test.ts`, `lib/clear-grant.test.ts` |

What was decided differently on purpose, and what is still open, is in the description of
the pull request that brought the new app.
