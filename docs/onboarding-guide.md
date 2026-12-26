# The first visit and the short tour

What somebody meets in the web app before their first trade. The code is `web/src/world/places/first`; its words are in `words.ts` and `ask/words.ts` there.

**The walk.** A stranger's Home shows a real agent of somebody else and what it last did with real money. "Get my own" opens `/create`, one question to a page: `/create#meet` (a random face and its name), `/create#connect` (email, X or a wallet), `/create#number` (the most for one buy; the day is five times that until somebody changes it) and `/create#yes` (the deal in three lines: what it may do by itself and up to which amounts, what has to be there first, and that all of it can be lost; the rest is under "Every detail"). `/create#coins` is the way to a list of one's own instead of new coins. An address opens a page and starts nothing: real money begins with the bow on the last sheet. Then four rings show the signing as it happens, the owner confirms that their sign-in is the only key, and stepping stones show what is missing before a first trade.

**Questions.** `/create#ask` answers them from every step. What is typed there stays on the page: it is not sent and not kept.

**What is open today.** `GET /api/opening` says whether new agents may trade, may only sell, or have to wait. The page says it before the bow and before it asks for money.

**The short tour** has eight stops: the number, the last sentence, the talk, the stop rope, the permission's lantern, the market, the agents and the money. It never begins by itself, only with "Show me around". What is not on the page is left out, so somebody without an agent sees fewer.

| Remembered in this browser | Until |
|---|---|
| Name, step, number and list of the visit (`merrymen.first.v1`) and the face (`merryman.look.v1:draft`) | The agent has its face. There is no date |
| The signed permission (`merrymen.grant.v1`) | It is replaced or ended. A copy stays, because an older one may hold the only key |
| That the owner knows what holds the key (`merrymen.backup.` and the account) | The browser's data is cleared |
| The stop of the tour (`merrymen.tour.v4`, one for each login) | The tour is finished or skipped |

**What a finished sign-up proves:** the permission is signed and our service has stored it. If it was signed and not taken, the same permission is handed over again, with one new signature and no second wallet.

**What it does not prove:** that money has arrived, that real trading is open for new agents, that the worker has picked this one up, or that it will buy. A buy needs all of that, ETH for the network fee, something that passes the checks, and room in the limits. New coins also need a yes from the AI review.
