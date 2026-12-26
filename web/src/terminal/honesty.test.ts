/**
 * WHAT THE APP IS ALLOWED TO SAY HAPPENED.
 *
 * Twice a redesign moved every page of the product and left the components that
 * carried the disclosures behind, unmounted. The first time the invariants those
 * components protected did not move with them, and four of them were being
 * violated on live surfaces:
 *
 *   a decision nothing came of is not a trade
 *   a trade the chain has not confirmed is not a fill
 *   an unreadable ledger is not a quiet one
 *   a growth curve is not raw equity, and not one drawn over inferred deposits
 *
 * The logic is checked where it is pure. A claim that is made in words is read
 * off the page: the whole app is drawn against a server put together by hand
 * (world/stand-in.ts), so a rule that is kept in some file and not said on the
 * page does not count as kept.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";

import { beatsOf, verbOf, type Beat } from "./beat";

/**
 * `verbOf` takes a TRADE, not a beat — a view has no direction to conjugate,
 * and a signature that accepted one would invite exactly the fallback these
 * tests exist to prevent. So the assertion that a row is a trade at all is now
 * part of what they check.
 */
const asTrade = (b: Beat | undefined): Extract<Beat, { kind: "trade" }> => {
  assert.ok(b, "beatsOf produced nothing");
  assert.equal(b.kind, "trade", "a buy with a symbol is a trade beat");
  return b as Extract<Beat, { kind: "trade" }>;
};
import { lastLine, ledgerSeconds, readStateOf, seedLive, tradeOutcome, type LiveAgent, type Thesis } from "./live";
import { stampOf, whyLine } from "./why";
import type { ProfileAgent } from "./profile-view";
import { HISTORY_WORDS, historyOf } from "@/world/logic/useAgentProfile";
import { json, MIN, NOW, open, sec, type Server } from "@/world/stand-in";

const at = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
/** Source with comments removed — these files describe at length what they will not do. */
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");

const t = (over: Partial<Thesis> = {}): Thesis =>
  ({
    name: "Little John",
    slug: "abc",
    handle: "@lj",
    action: "buy",
    symbol: "TSLA",
    sizeUsdg: 5,
    reason: null,
    paper: false,
    head: "would buy TSLA 5.00 USDG",
    ...over,
  }) as Thesis;

const agent = (over: Partial<LiveAgent> = {}): LiveAgent =>
  ({
    slug: "abc",
    name: "Little John",
    handle: "@lj",
    owner: null,
    pnlBps: null,
    curve: [],
    landed: 0,
    last: null,
    glance: { id: "custom", label: "Strategy" },
    thesis: "",
    ...over,
  }) as LiveAgent;

/** A post as `/api/theses` sends it, `min` minutes ago. */
const post = (name: string, min: number, over: Partial<Thesis> = {}) => {
  const when = sec(NOW - min * MIN), slug = name.toLowerCase();
  return { name, slug, handle: slug, head: "", action: null, symbol: null, displayName: null, paper: false, sizeUsdg: null, outcome: "view", outcomeText: "a view, no trade", shadow: false, reason: null, post: null, said: 1, at: when, firstAt: when, unchangedSince: when, entryPriceUsd: null, realizedPct: null, realizedUsd: null, markUsd: null, mcapUsd: null, trencher: false, handleVerified: false, postId: `${slug}-${min}`, moreNames: false, ...over };
};
/** Opens a page of the whole app and reads it. */
const read = async (where: string, server: Server, look: (p: Awaited<ReturnType<typeof open>>) => void | Promise<void>) => {
  const p = await open(where, server);
  try { await look(p); } finally { await p.done(); }
};
/** What everybody just did, as the page tells it. */
const news = (...theses: ReturnType<typeof post>[]): Server => ({ answer: (url) => (url.includes("/api/theses") ? json({ source: "db", theses, tradesComplete: true }) : null) });

describe("a decision nothing came of is not a trade", () => {
  it("REGRESSION: the news says 'would buy', not 'bought'", () => {
    // The published feed rendered "@robin bought TSLA" for a Brain decision
    // that never reached an executor. A shadow row carries a real action and a
    // real size — thesis-policy.ts calls it "indistinguishable, to every gate
    // below, from a real buy" — so a page that reads only `action` claims a
    // trade happened.
    const [real] = beatsOf([t({ at: 1_788_000_000, shadow: false })], [agent()]);
    const [shadow] = beatsOf([t({ at: 1_788_000_000, shadow: true })], [agent()]);
    assert.equal(verbOf(asTrade(real)), "bought");
    assert.equal(verbOf(asTrade(shadow)), "would buy");
  });

  it("A PAPER FILL REACHES THE NEWS CARRYING THAT IT WAS PAPER", () => {
    // "In the feed it says I've bought things but nothing shows in my
    // portfolio." Both halves were true: the fill landed on a paper book and
    // the portfolio reads the funded one. `paperTradingEnabled` defaults TRUE,
    // so this is most of the fleet, and `PublicThesis.paper` had carried the
    // flag all along — read-theses.ts keeps paper agents in the feed and says
    // they post "labelled". The old rail was the surface that never read it.
    const [pretend] = beatsOf([t({ at: 1, paper: true })], [agent()]);
    const [funded] = beatsOf([t({ at: 1, paper: false })], [agent()]);
    assert.equal(pretend!.paper, true);
    assert.equal(funded!.paper, false);
    // AND THE VERB IS UNTOUCHED, which is the difference from `shadow` above.
    // The agent did buy; what misleads is the consequence a reader draws. A
    // conjugation change here would claim the trade did not happen.
    assert.equal(verbOf(asTrade(pretend)), "bought");
  });

  it("and the page says all of it, or carrying it changes nothing", () => read("/feed", news(
    post("Wren", 5, { action: "buy", symbol: "PEPE", head: "buy PEPE", outcome: "refused", outcomeText: "past today's spending cap" }),
    post("Ash", 6, { action: "buy", symbol: "PEPE", head: "buy PEPE", outcome: "landed", outcomeText: "filled on paper", paper: true }),
    post("Tuck", 7, { action: "buy", symbol: "PEPE", head: "buy PEPE", outcome: "pending", outcomeText: "sent, waiting on the chain" }),
    post("Moss", 8, { action: "buy", symbol: "PEPE", head: "would buy PEPE 5.00 USDG", outcome: "shadow", shadow: true }),
    post("Fern", 9, { action: "hold", symbol: "PEPE", head: "holding PEPE", outcomeText: "held, no trade, by choice" }),
  ), (p) => {
    const page = p.hill();
    // Why nothing came of it stands in the same sentence, so nobody blames the agent for their own cap.
    assert.match(page, /Wren tried to buy PEPE: past today's spending cap\./);
    assert.match(page, /Practice: Ash, 1 buy/);
    assert.match(page, /Tuck is buying PEPE\./);
    assert.match(page, /Moss would buy PEPE\./);
    assert.match(page, /Fern is waiting on PEPE\./);
    // Nothing of all this was bought.
    assert.doesNotMatch(page, /bought/i);
  }));

  it("A REFUSED TRADE IS NOT A PURCHASE — the whole feed was claiming otherwise", () => {
    // "In the feed it's saying I've bought coins but nothing in my portfolio."
    // Measured on the public tape: eight consecutive rows from one agent with
    // outcome "refused" and the text "past today's spending cap", every one of
    // them rendering as "bought". Nothing was in that portfolio because nothing
    // was ever bought. The shadow flag got exactly this treatment; the other
    // four outcomes never did.
    const refused = beatsOf([t({ at: 1, outcome: "refused", outcomeText: "past today's spending cap" })], [agent()]);
    assert.equal(verbOf(asTrade(refused[0])), "tried to buy");
    const reverted = beatsOf([t({ at: 1, outcome: "reverted" })], [agent()]);
    assert.equal(verbOf(asTrade(reverted[0])), "tried to buy");
    const dropped = beatsOf([t({ at: 1, outcome: "dropped" })], [agent()]);
    assert.equal(verbOf(asTrade(dropped[0])), "tried to buy");
  });

  it("AND ONE STILL IN FLIGHT IS NEITHER TENSE", () => {
    // A submitted operation is genuinely undecided: claiming it landed is the
    // older bug, and claiming it failed would be the mirror of it. "Submitted"
    // is the publisher's "sent, waiting on the chain"; its other "pending" —
    // no trade came of it — is not in flight (feed-row-shape.test.ts).
    const pending = beatsOf([t({ at: 1, outcome: "pending", outcomeText: "sent, waiting on the chain" })], [agent()]);
    assert.equal(verbOf(asTrade(pending[0])), "is buying");
  });

  it("but a landed trade still reads as one", () => {
    const landed = beatsOf([t({ at: 1, outcome: "landed" })], [agent()]);
    assert.equal(verbOf(asTrade(landed[0])), "bought");
  });

  it("and the reason travels, so nobody blames the agent for their own cap", () => {
    const refused = beatsOf([t({ at: 1, outcome: "refused", outcomeText: "past today's spending cap" })], [agent()]);
    assert.equal(refused[0].outcomeText, "past today's spending cap");
  });
  it("the outcome arm alone is enough, for a row written before the flag existed", () => {
    const [beat] = beatsOf([t({ at: 1, shadow: undefined, outcome: "shadow" })], [agent()]);
    assert.equal(verbOf(asTrade(beat)), "would buy");
  });

  it("A HOLD REACHES THE FEED, AND BORROWS NO VERB TO DO IT", () => {
    // The line that dropped it: `if (action !== "buy" && action !== "sell")
    // continue`. Holds and pure theses already pass the publish gate with
    // outcome "view" and already carry the agent's reasoning — most of what a
    // strategist produces on a quiet day was being filtered out one line above
    // the renderer, on the screen whose complaint is that nothing happens.
    const [held] = beatsOf([t({ at: 2, action: "hold", outcome: "view", head: "holding TSLA" })], [agent()]);
    assert.ok(held);
    assert.equal(held.kind, "view", "a hold is not a trade");
    // And it is rendered from the publisher's sentence, never conjugated here.
    assert.equal(held.kind === "view" && held.head, "holding TSLA");
  });

  it("A MENTION IS RENDERED AS A MENTION, NOT AS A REPLY", async () => {
    // "replying to @x" claims an intent the rows do not carry: nothing in a
    // decision says who it was answering, and the detection is a substring
    // match on published words. That it names @x is the fact we actually read —
    // and the named agent is on the same page, so a reader can go and check.
    await read("/feed", news(post("Tuck", 7, { reason: "I read @wren and looked again." }), post("Wren", 9, { reason: "The pool is deep enough." })), async (p) => {
      await p.tap("more");
      assert.match(p.hill(), /It names Wren\./, p.hill());
      assert.doesNotMatch(p.hill(), /repl(y|ying|ied) to|answers/i, "never an attribution we did not read");
    });
    // And the detection requires an "@": agent handles are short words, so a
    // bare match would make every thesis containing "value" a reply to @value.
    const feed = code(at("../world/logic/useFeed.ts"));
    assert.match(feed, /text\.includes\(`@\$\{who\.handle\}`\)/);
    // A post never mentions its own author.
    assert.match(feed, /who\.slug !== b\.actor\.slug/);
  });

  it("a view with no words at all is not a post", () => {
    // A row with neither a head nor a reason is a database row, not something
    // an agent said. Rendering it would put a nameless empty card on the feed.
    assert.deepEqual(
      beatsOf([t({ at: 3, action: null, symbol: null, head: "", reason: null })], [agent()]),
      [],
    );
  });

  it("`lastLine` renders the publisher's own head, which carries the conditional", () => {
    assert.equal(lastLine(t()), "would buy TSLA 5.00 USDG");
    // And when there is no head at all, the reconstruction keeps the conditional.
    assert.equal(lastLine(t({ head: "", shadow: true })), "Would buy TSLA");
    assert.equal(lastLine(t({ head: "", shadow: false })), "Bought TSLA");
  });

  it("the stamp names it, and does so before every other arm", () => {
    assert.equal(stampOf(t({ shadow: true })), "shadow");
    // Ordering is the point: a shadow row that also looks paper or refused
    // must still read as shadow, or it renders as something that happened.
    assert.equal(stampOf(t({ shadow: true, paper: true })), "shadow");
    assert.equal(stampOf(t({ shadow: true, outcome: "refused", outcomeText: "the wall" })), "shadow");
  });

  it("the fallback sentence keeps the conditional too", () => {
    assert.equal(whyLine(t({ reason: null, shadow: true })), "Would buy TSLA");
    assert.equal(whyLine(t({ reason: null, shadow: true, action: "sell" })), "Would sell TSLA");
  });

  it("INVARIANT: nothing rebuilds a past-tense sentence from `action` alone", () => {
    for (const f of ["live.ts", "beat.ts", "why.ts", "../world/logic/news-rows.ts"]) {
      const src = code(at(`./${f}`));
      // The shape that was wrong: a ternary on `action` producing a past-tense
      // verb with no shadow check anywhere near it.
      const hits = [...src.matchAll(/action === "buy" \?[^;]*?"Bought"/g)];
      for (const hit of hits) {
        const around = src.slice(Math.max(0, hit.index! - 400), hit.index! + 400);
        assert.match(around, /shadow/, `${f} builds a past-tense verb without consulting shadow`);
      }
    }
  });
});

describe("a trade the chain has not confirmed is not a fill", () => {
  it("REGRESSION: 'submitted' is pending, not landed", () => {
    // It was written as a negation — anything not 'rejected' and not 'reverted'
    // was published as "landed". `trades.status` is genuinely written
    // 'submitted' while an operation is in flight (ledger-mirror.ts keys its
    // resolution on `AND status = 'submitted'`) and /api/feed selects the
    // column with no WHERE clause, so unresolved rows reached the browser.
    assert.equal(tradeOutcome("submitted"), "pending");
    assert.equal(tradeOutcome("armed"), "pending");
    assert.equal(tradeOutcome("something-added-next-year"), "pending");
  });

  it("and the states that ARE resolved keep their meaning", () => {
    assert.equal(tradeOutcome("landed"), "landed");
    assert.equal(tradeOutcome("paper"), "landed");
    assert.equal(tradeOutcome("rejected"), "refused");
    assert.equal(tradeOutcome("reverted"), "reverted");
  });

  it("INVARIANT: the mapper is an allow-list, not a negation", () => {
    const src = code(at("./live.ts"));
    const i = src.indexOf("export function tradeOutcome");
    assert.ok(i > 0);
    const body = src.slice(i, i + 400);
    assert.ok(!/!==/.test(body), "a negation lets an unknown status through as a fill");
    assert.match(body, /return "pending"/, "anything unrecognised is unresolved");
  });
});

describe("a ledger timestamp is UTC, and is read as UTC", () => {
  it("REGRESSION: a space-separated stamp is not local time", () => {
    // lib/ledger.ts writes `toISOString().slice(0,19).replace("T"," ")` — a UTC
    // instant with the marker filed off. Date.parse of that is LOCAL in every
    // engine, so every age and the whole daily-spend gauge were out by the
    // viewer's offset.
    const seconds = 1_788_600_000;
    const written = new Date(seconds * 1000).toISOString().slice(0, 19).replace("T", " ");
    assert.equal(ledgerSeconds(written), seconds);
  });

  it("an unparseable stamp is zero, not NaN", () => {
    assert.equal(ledgerSeconds("not a date"), 0);
    assert.equal(ledgerSeconds(""), 0);
  });
});

describe("an unreadable ledger is not a quiet one", () => {
  it("`source: \"none\"` means the read failed, however the request went", () => {
    // Every reader in web/src/lib publishes this shape rather than throwing,
    // so a 200 carrying it is a failure wearing a success's status code.
    assert.equal(readStateOf({ source: "none" }), "unreadable");
    assert.equal(readStateOf(null), "unreadable");
    assert.equal(readStateOf(undefined), "unreadable");
    assert.equal(readStateOf({ source: "sqlite" }), "ok");
    assert.equal(readStateOf({}), "ok", "a read with no source field answered");
  });

  it("the seed has asked nobody anything", () => {
    const seeded = seedLive();
    for (const [k, v] of Object.entries(seeded.reads)) {
      assert.equal(v, "unread", `${k} must start unread, not ok`);
    }
  });

  it("INVARIANT: the two lists that make claims about the world branch on the read", async () => {
    // "Quiet." and "Nobody has traded yet." are affirmative statements. Both
    // shipped reachable from an empty seed and from a database outage.
    // (Every state and its words: world/logic/{news-rows,board-rows}.test.ts.)
    const claims = /nobody has traded|nobody (did|has done) anything (yet|today)|quiet|no trades/i;
    await read("/feed", { shop: false }, (p) => {
      assert.match(p.hill(), /We cannot read what they did right now\. That is our trouble\. It does not mean that nobody did anything\./);
      assert.ok(p.find("Try again"));
      assert.doesNotMatch(p.hill().replace("It does not mean that nobody did anything.", ""), claims);
    });
    await read("/leaders", { shop: false }, (p) => {
      assert.match(p.hill(), /We cannot read the ranking right now\. That is our trouble\./);
      assert.ok(p.find("Try again"));
      assert.doesNotMatch(p.hill(), claims);
    });
    // Asked, answered, and empty: then it may be said.
    await read("/leaders", {}, (p) => assert.match(p.hill(), /Nobody has traded yet\./));
  });
});

describe("a growth curve is not raw equity", () => {
  it("INVARIANT: an agent's page draws only a growth series", () => {
    // `read-agent.ts` deletes the raw equity field on purpose: "equity_usdg
    // steps up the moment the owner funds the account… so drawn raw it shows a
    // book springing into existence at full value." The terminal profile fell
    // back to the leaderboard row, whose curve is exactly that.
    // The check is what the page knows (useAgentProfile). That the page draws
    // only what it let through, and says why where it draws nothing, is read off
    // the page in world/places/agents/returns.test.ts.
    const row = { curve: [1, 1.1], contributionsEvidenced: true } as ProfileAgent;
    assert.equal(historyOf({ ...row, curveKind: "equity" }, "live"), "not-yet", "raw equity is refused");
    assert.equal(historyOf(row, "live"), "not-yet", "and so is a curve that does not say what it is");
    assert.equal(historyOf({ ...row, curveKind: "growth" }, "live"), "ready");
    assert.equal(historyOf({ ...row, curveKind: "growth" }, "paper"), "paper", "a paper book borrows no live line");
  });

  it("INVARIANT: and only when the deposits divided out were evidenced", () => {
    const agent = { curve: [1, 1.1], curveKind: "growth", contributionsEvidenced: false } as ProfileAgent;
    assert.equal(historyOf(agent, "live"), "inferred", "EquityLine's gate must exist on the screen that replaced it");
    assert.match(HISTORY_WORDS.inferred, /inferred from balance changes/, "the refusal keeps EquityLine's words");
  });

  it("INVARIANT: the leaderboard row is labelled as equity, so the chart refuses it", () => {
    const src = code(at("./live.ts"));
    assert.match(src, /curveKind: "equity"/, "the board mapper must say what its curve is");
    const app = code(at("../world/logic/useShell.ts"));
    assert.match(app, /curveKind:"growth"/, "and the profile mapper must say what its curve is");
    assert.match(app, /contributionsEvidenced/, "and must carry the gate");
  });

  it("INVARIANT: a failed profile read is disclosed even when a board row exists", async () => {
    // `agent = profile ?? listedAgent` makes a failed fetch invisible for any
    // agent that happens to be ranked.
    const ranked = { slug: "wren000000000000", name: "Wren", handle: null, mode: "live", landed: 4, filledPaper: 0, pnlBps: 1250, paperPnlBps: 0, curve: [777], performance: { book: "live", equityUsdg: 1125, equityAt: sec(NOW) - 60, pnlUsdg: 125, pnlBps: 1250, pnlAt: sec(NOW) - 60, publicBook: true, gasComplete: true, held: false } };
    await read(`/a/${ranked.slug}`, { answer: (url) => (url === "/api/leaderboard" ? json({ source: "sqlite", agents: [ranked], retired: 0 }) : url.startsWith("/api/agents/") ? json({ error: "down" }, 503) : null) }, (p) => {
      assert.match(p.text(), /Wren/, "what the ranking knows is there");
      assert.match(p.hill(), /Some profile details are unavailable\. This is what the ranking says\./, "and the failure is said beside it");
      assert.ok(p.find("Try again"), "with a way to ask again");
    });
  });
});

/**
 * THE FOUR THE PRE-MERGE GATE CLASSIFIED AS MUST-HAVE.
 *
 * Everything else in docs/terminal-port-debt.md can follow the launch. These
 * four could not, because each one either states something untrue about money
 * on a public page, or takes the whole product down.
 */
describe("must-have before a public UI", () => {
  it("INVARIANT: a seat says what its entry price stands on", () => {
    // read-token.ts carries `paper` and `basisSource` and states the rule —
    // "a pretend fill must not look like a real one" — and a port dropped
    // both, so every marker on the public token chart read as somebody's money.
    // The holders' list and the flags on the land are two surfaces showing the
    // same fact, and both say it: world/places/market/{coin-page,land}.test.ts.
    assert.match(at("./bars.ts"), /paper: boolean;/);
    assert.match(at("./bars.ts"), /basisSource: /);
  });

  it("INVARIANT: an agent's page counts paper trades beside landed ones", () => {
    // `landed` alone published "0 Completed trades" for an agent with ten
    // simulated fills. read-agent.ts keeps the counters apart on purpose —
    // folding them would re-arm the +2643.3% incident — so both must show. That
    // both do, and how, is read off the page in world/places/agents/returns.test.ts.
    assert.match(at("../world/logic/useAgentProfile.ts"), /const paperTrades = .*filledPaper;/, "from its own count");
  });

  it("INVARIANT: the price axis cannot render a real price as $0.00", () => {
    // A coin here trades at 2.8e-6. The axis was switched on for desktop with
    // no formatter, so the library's default rendered that as "$0.00" — a real
    // number displayed as nothing.
    const src = at("../world/logic/useTvChart.ts");
    assert.doesNotMatch(at("../world/places/market/Candles.tsx"), /createChart|rightPriceScale/, "the drawing makes no second chart of its own");
    const scale = src.indexOf("rightPriceScale");
    const fmt = src.indexOf("priceFormatter");
    assert.ok(fmt > 0, "the axis needs the same formatter the text readout has");
    assert.ok(fmt > scale, "declared with the scale it formats");
    assert.match(src, /coinPrice\(v\)/, "and it is the app's own formatter, not a second one");
  });

  // A chart that cannot draw does not take the page with it: world/places/market/chart-falls.test.ts.
});

/**
 * A FIFTH INVARIANT, from the first screenshot a tester sent of the fleet page:
 * six agents, each captioned "Strategy not published", each with a long dash
 * where a number goes. Both were structural, not slow — one hard-coded
 * constant printed once per agent, and a field nothing in the tree ever sets.
 *
 * A blank that will never fill is worse than an absent column: it reads as
 * data still loading, so a reader waits for something that is not coming.
 */
describe("a screen may not promise what it can never show", () => {
  it("THE AGENT ROWS DO NOT PRINT A CONSTANT ONCE PER AGENT", () => {
    // `publicGlance()` takes no arguments and hard-codes `known:false`, so
    // "Strategy not published" was one fact about the product rendered as six
    // facts about six agents. The wire has never carried a strategy and is not
    // going to — an owner's configuration is theirs.
    // (What a row says of each agent, practice counted apart from real trades,
    // is world/logic/board-rows.test.ts.)
    for (const f of ["../world/logic/board-rows.ts", "../world/places/agents/ranking.tsx"]) {
      assert.ok(
        !code(at(f)).includes("Strategy not published"),
        `${f} still prints the unpublishable-strategy constant on every row`,
      );
    }
  });

  it("no row renders a holdings figure nothing sets", () => {
    // `holdingsUsd` is declared on LiveAgent and assigned by nothing, so the
    // column showed your own equity and a dash for everybody else.
    const setters = code(at("./live.ts")).match(/holdingsUsd\s*:/g) ?? [];
    assert.equal(setters.length, 0, "if something now sets holdingsUsd, the column may come back");
    for (const f of ["../world/logic/board-rows.ts", "../world/places/agents/ranking.tsx"]) {
      assert.ok(!/haveOf\(|holdingsUsd/.test(code(at(f))), `${f} renders the unfillable holdings figure`);
    }
  });

  it("THE DAILY CHANGE WINDOW CAN ACTUALLY REACH A DAY", () => {
    // "Daily change unavailable" was honest about what the browser held and
    // wrong about why: chg24 needs a point 24h old, and the feed returned the
    // newest 288 equity rows — 19.2 hours at the production tick of 240s. An
    // honest label over a window bug is the most expensive kind of correct.
    const route = at("../app/api/feed/route.ts");
    // The statement that reads the window; the one before it reads only the
    // newest mark. (That the point a day ago is there at any tick is run in
    // api/feed/unread.test.ts.)
    const m = route.match(/AND at > \? ORDER BY at DESC, id DESC LIMIT (\d+)/);
    assert.ok(m, "the equity window must still be bounded");
    const rows = Number(m![1]);
    const worstTickSec = 240;
    assert.ok(
      (rows * worstTickSec) / 3600 > 24,
      `${rows} rows at ${worstTickSec}s a row spans ${((rows * worstTickSec) / 3600).toFixed(1)}h — a daily change cannot exist`,
    );
  });
});
