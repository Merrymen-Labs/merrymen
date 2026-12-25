/** Which coin a name means, how much a sale asks for, and what became of an order. A wrong answer here costs money. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { commandFor, type CommandArg } from "@/lib/chat-commands";
import type { ChatMessage } from "@/terminal/account";
import { orderAnswer, unansweredLine } from "@/terminal/order-follow";
import type { Market } from "../logic/market-rows";
import { knownAs, TAKEN, type KnownName } from "../logic/shared-name";
import { HOMETALK } from "../places/home/talk/words";
import { sayOf } from "../words";
import { askedIn, asTitle, asWritten, besides, cents, endingOf, heldIn, isUnderWay, LONG_GONE_MS, meantByCalled, noteYes, NOT_KNOWN_PLACED, ON_A_CURVE, plainEnd, SAME_AGAIN, saleOf, saleRest, storiesIn, thingOf, wholeOf, within, type Held } from "./order-facts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8"), say = sayOf(HOMETALK), words = (id: string, args: Record<string, CommandArg>) => commandFor(id)!.say(args);
const PEPE = `0x12ab${"0".repeat(32)}ef00`, OTHER = `0x99ab${"0".repeat(32)}ef11`, WORKER = src("../../../../worker/src/index.ts");

// ── the question ─────────────────────────────────────────────────────────────
test("the card's own words for a buy and a sale are the registry's, as a page writes them", () => {
  const buy = words("buy", { symbol: "pepe", usdgAmount: 5 }), sell = words("sell", { symbol: "pepe", usdgAmount: 5 }), v = { coin: "PEPE", amount: "$5" };
  assert.equal(`${say("askBuy", v)} ${say("fineBuy")}`, asWritten(buy));
  assert.ok(sell.includes(ON_A_CURVE), "the registry still says what a coin on its curve does"); const [head, rest] = asTitle(sell);
  assert.equal(say("askSell", v), asWritten(head)); assert.equal(`${say("moreThanHeld")} ${say("fineSell")}`, asWritten(saleRest(rest, false))); assert.equal(say("fineSell"), asWritten(saleRest(rest, true)));
});
test("when the registry's sentence changes, all of it is shown", () => { assert.equal(saleRest("Something new. I'll place it.", false), "Something new. I'll place it."); assert.equal(saleRest("Something new. I'll place it.", true), "Something new. I'll place it."); });
test("every question has a short title, and nothing of the sentence is lost under it", () => {
  const args: Record<string, CommandArg> = { symbol: "PEPE", query: "pepe", usdgAmount: 5, level: "careful", risk: "careful", percent: 1, bps: 100, name: "Robin", strategy: "strategist", symbols: "NVDA, AAPL", changes: "take profit 25%" }, letters = (s: string) => s.toLowerCase().replace(/[^a-z0-9$]+/g, "");
  for (const id of ["buy", "sell", "get-energy", "go-paper", "go-live", "set-size", "set-slippage", "set-impact", "set-risk", "rename"]) {
    const cmd = commandFor(id); assert.ok(cmd, id); const whole = cmd.say(args), [head, rest] = asTitle(whole); assert.equal(letters(head + rest), letters(whole), id); assert.ok(head.length <= 90, `${id}: ${head}`);
  }
});
test("on a card whole dollars carry no cents, cents that are there stay, and no dash stands for a comma", () => assert.deepEqual(["Spend $10.00 buying PEPE.", "Spend $1,250.00 of $2,000.00.", "Spend $10.50 buying PEPE.", "It costs $0.0010 now, $3.001 before.", "I'll place it — my key's limits still decide."].map(asWritten), ["Spend $10 buying PEPE.", "Spend $1,250 of $2,000.", "Spend $10.50 buying PEPE.", "It costs $0.0010 now, $3.001 before.", "I'll place it. My key's limits still decide."]));
test("a dot inside a figure ends no title", () => assert.deepEqual(asTitle("Spend $5.00 buying PEPE. I'll place it."), ["Spend $5.00 buying PEPE.", "I'll place it."]));

// ── how much ─────────────────────────────────────────────────────────────────
test("all of it asks for a little more than it is worth, once, and then stands still while the price moves", () => {
  assert.equal(wholeOf(5.6), 6.16); assert.equal(cents(4.999), 4.99); const of = (amount: number | null, worth: number | null, o: { whole?: boolean; curve?: boolean | null; ceiling?: number | null } = {}) => saleOf({ amount, worth, whole: o.whole ?? false, curve: o.curve ?? false, ceiling: o.ceiling ?? null });
  assert.equal(of(null, 5.6), 6.16, "no amount means all"); assert.equal(of(5.6, 5.6), 6.16, "what it is worth means all"); assert.equal(of(2.8, 5.6), 2.8, "half stays half"); assert.equal(of(6.16, 5.6), 6.16); assert.equal(of(6.16, 5.9), 6.16, "a price that moved a little asks for nothing new"); assert.equal(of(50, 5.6), 50, "more than all is left as it was said");
  assert.equal(of(null, null), null, "nobody knows how much"); assert.equal(of(null, null, { whole: true, curve: true }), 1, "on a curve any amount means all"); assert.equal(of(2, 8.4, { whole: true, curve: true }), wholeOf(8.4), "half of what goes whole is all of it");
  assert.equal(of(null, 60, { ceiling: 25 }), 25); assert.equal(of(25, 60, { ceiling: 25 }), 25, "and it does not ask again"); assert.equal(of(null, 60, { ceiling: 0 }), 66, "nought is no limit"); assert.equal(within(5, null), 5, "an unread limit is not one");
  for (const [a, w] of [[null, 5.6], [2.8, 5.6], [5.6, 5.6], [50, 5.6], [null, 60], [3, 8.4]] as const) for (const whole of [false, true]) for (const ceiling of [null, 0, 3, 25]) { const once = of(a, w, { whole, ceiling }); assert.equal(of(once, w, { whole, ceiling }), once, `asked twice: ${a} of ${w}`); }
});

// ── which coin ───────────────────────────────────────────────────────────────
const NAMES: KnownName[] = [...TAKEN, ...knownAs(PEPE, "coin", ["PEPE", "Pepe the Frog"])], none = { rows: [], state: { kind: "read" } };
const coin = (id: string, symbol: string, more = {}) => ({ kind: "coin", id, symbol, name: symbol, priceUsd: 0.0000123, poolUsd: 84_000, onCurve: false, ...more });
const market = (more: { rows?: unknown[]; fresh?: unknown[]; names?: KnownName[]; old?: number } = {}) => ({ trending: { rows: more.rows ?? [], state: more.old ? { kind: "old", atMs: more.old } : { kind: "read" } }, fresh: { rows: more.fresh ?? [], state: { kind: "read" } }, stocks: none, names: more.names ?? NAMES, scout: null }) as unknown as Market;
const held = (symbol: string, token: string | null, called: string | null, worthUsd: number | null, source: string | null = "pool"): Held => ({ token, symbol, called, worthUsd, priceUsd: 1, source, old: false });

test("a coin is told by its address, with the price that was read and when", () => {
  const t = thingOf({ args: { symbol: "pepe" }, side: "buy", market: market({ rows: [coin(PEPE, "PEPE")] }), held: [], coinsAtMs: 1000 });
  assert.deepEqual([t.id, t.priceUsd, t.priceAtMs, t.poolUsd, t.curve, t.shared], [PEPE, 0.0000123, 1000, 84_000, false, null]);
  assert.equal(thingOf({ args: { symbol: "PEPE" }, side: "buy", market: market({ rows: [coin(PEPE, "PEPE")], old: 7 }), held: [], coinsAtMs: 1000 }).priceAtMs, 7, "an old list says how old");
  assert.equal(thingOf({ args: { symbol: "FROG" }, side: "buy", market: market(), held: [], coinsAtMs: null }).id, null, "a name nobody lists has no address");
});
test("what was not read is unread, never nothing", () => {
  const t = thingOf({ args: { symbol: "PEPE" }, side: "buy", market: market({ rows: [coin(PEPE, "PEPE", { priceUsd: null, poolUsd: null, onCurve: null })] }), held: [], coinsAtMs: null }); assert.deepEqual([t.priceUsd, t.priceAtMs, t.poolUsd, t.curve], [null, null, null, null]);
  assert.equal(thingOf({ args: { symbol: "PEPE" }, side: "buy", market: market({ rows: [coin(PEPE, "PEPE", { onCurve: true })] }), held: [], coinsAtMs: null }).poolUsd, null, "a launch curve is not a pool"); assert.equal(heldIn(null), null); assert.deepEqual(heldIn({ positions: [] }), []);
});
test("a name that a stock, an official coin, a holding or another coin has is shared", () => {
  const two = [...NAMES, ...knownAs(OTHER, "coin", ["PEPE"])], shared = (symbol: string, o: { address?: string; side?: "buy" | "sell"; names?: KnownName[]; held?: Held[]; rows?: unknown[] } = {}) => thingOf({ args: { symbol, ...(o.address ? { address: o.address } : {}) }, side: o.side ?? "buy", market: market({ names: o.names, rows: o.rows }), held: o.held ?? [], coinsAtMs: null }).shared;
  assert.equal(shared("NVDA", { address: PEPE, names: [...NAMES, ...knownAs(PEPE, "coin", ["NVDA"])] }), "stock"); assert.equal(shared("PEPE", { names: two }), "coin"); assert.equal(shared("PEPE", { names: two, address: PEPE }), "coin", "knowing the address does not help: the order only carries the name");
  assert.equal(shared("PEPE"), null); assert.equal(shared("NVDA"), null, "the stock itself");
  // Selling: a listed coin that is not theirs is no danger. Another thing of theirs with the same name is.
  const mine = held("PEPE", PEPE, null, 5); assert.equal(shared("PEPE", { side: "sell", held: [mine], names: two }), null); assert.equal(shared("PEPE", { side: "sell", held: [mine, held("PEPE", OTHER, null, 5)], names: [...NAMES, ...knownAs(OTHER, "mine", ["PEPE"]), ...knownAs(PEPE, "mine", ["PEPE"])] }), "mine");
});
test("a coin the books only know by its address is sold by the name the worker knows", () => {
  const h = held("T0000EF00", PEPE, "Pepe", 5.6); assert.equal(meantByCalled({ symbol: "$pepe" }, [h])?.symbol, "T0000EF00"); assert.equal(meantByCalled({ symbol: "pepe" }, [h, held("T0000EF11", OTHER, "PEPE", 1)]), null, "two of that name: nobody guesses"); assert.equal(meantByCalled({ symbol: "T0000EF00" }, [h]), null, "it is that already");
});

// ── what became of it ────────────────────────────────────────────────────────
const T0 = 1_760_000_000_000, line = (id: string, text: string, order?: ChatMessage["order"], at: number | null = T0): ChatMessage => ({ id, role: "agent", at, text, ...(order ? { order } : {}) });
const receipt = (status: "filled" | "refused" | "failed" | "expired", more = {}) => ({ status, side: "buy", symbol: "PEPE", token: null, usdgActual: null, txHash: null, rejectRule: null, ...more }) as NonNullable<NonNullable<ChatMessage["order"]>["receipt"]>;
test("what was asked is read from our own line, for every command that places an order", () => {
  // The sentence around it is confirmWith's. It has to stand there in these words, so that a change of it is noticed here.
  const around = ["Placed it — ", " It is with my key now; the limits you signed decide whether it goes through, and I will tell you which."] as const, args = { symbol: "pepe", usdgAmount: 5 }, placed = (id: string, a: Record<string, CommandArg>) => around.join(commandFor(id)!.placed!(a));
  assert.ok(src("../logic/confirmWith.ts").includes(`\`${around[0]}\${(cmd.placed ?? cmd.say)(proposal.args)}${around[1]}\``), "confirmWith still says it in these words");
  assert.deepEqual(askedIn(placed("buy", args)), { side: "buy", amount: "$5.00", coin: "PEPE" }); assert.deepEqual(askedIn(placed("sell", args)), { side: "sell", amount: "$5.00", coin: "PEPE" }); assert.equal(askedIn(placed("get-energy", args))?.side, "buy");
});
test("an order is one story: placed, and then how it ended", () => {
  const start = line("a", "Placed — a buy of PEPE for $5.00.", { id: "o1" }), [s] = storiesIn([start]); assert.equal(s!.end, null); assert.deepEqual(endingOf(s!, T0), { is: "open" }); assert.ok(isUnderWay(s, T0));
  const [d] = storiesIn([start, line("b", "✅ bought 4.98 USDG of PEPE. It is on your tape.", { id: "o1", receipt: receipt("filled", { usdgActual: 4.98 }) }, T0 + 9000)]); assert.equal(endingOf(d!, T0).is, "filled"); assert.equal(d!.asked?.amount, "$5.00"); assert.ok(!isUnderWay(d, T0));
  assert.deepEqual(endingOf(s!, T0 + LONG_GONE_MS + 1), { is: "unknown", how: "silent" }, "one that nobody follows any more is not open for ever"); assert.ok(!isUnderWay(s, T0 + LONG_GONE_MS + 1)); assert.ok(!isUnderWay(undefined, T0));
});
test("the same order asked for twice is one order, still under way", () => {
  for (const words of SAME_AGAIN) assert.ok(src("../logic/confirmWith.ts").includes(words), words);
  const start = line("a", "Placed it — a buy of PEPE for $5.00.", { id: "o1" }), again = line("b", "That exact order is already queued — I have not placed a second one.", { id: "o1" }, T0 + 4000), all = storiesIn([start, again]);
  assert.equal(all.length, 1); assert.equal(all[0]!.end, null); assert.equal(all[0]!.asked?.coin, "PEPE"); assert.ok(isUnderWay(all[0], T0 + 5000)); assert.equal(endingOf(storiesIn([again, line("c", "you don't hold any PEPE.", { id: "o1" })])[0]!, T0).is, "unknown", "the worker's own words end it, whatever they are");
});
test("an order nobody can say of whether it was placed is neither failed nor bought, and still names what was asked", () => {
  assert.ok(src("../logic/confirmWith.ts").includes(`text: "${NOT_KNOWN_PLACED} — `), "confirmWith still says it in these words");
  const lost = line("l", `${NOT_KNOWN_PLACED} — the connection dropped before I heard back. Check your trades before asking again.`); assert.equal(storiesIn([lost])[0]!.asked, null, "after a reload nobody knows what it was");
  noteYes({ side: "buy", amount: "$7.00", coin: "PEPE" }, T0 - 4000); const [s] = storiesIn([lost]); assert.deepEqual(endingOf(s!, T0), { is: "unknown", how: "lost" }); assert.equal(s!.asked?.amount, "$7.00"); assert.equal(storiesIn([{ ...lost, at: T0 + 3_600_000 }])[0]!.asked, null, "a yes of an hour ago is another one");
  const found = line("f", "I lost the line while placing that, but there is an order open on my key now — I'll tell you how it ends.", { id: "o9" }); assert.ok(src("../logic/confirmWith.ts").includes(found.text)); assert.equal(storiesIn([found])[0]!.end, null, "that order is open");
});
test("an end without its beginning is an end", () => { for (const text of ["🏹 sent buy 5.00 USDG of PEPE — it is in flight.", unansweredLine(null), unansweredLine({ state: "running" }), orderAnswer({ state: "expired" })!]) assert.ok(storiesIn([line("e", text, { id: "o2" })])[0]!.end, text); });
test("every way it can end is told apart, and what nobody answered for is never a failure", () => {
  const end = (text: string, r: ReturnType<typeof receipt> | null = null) => endingOf({ id: "o", placed: null, end: { text, receipt: r, atMs: T0 } }, T0);
  for (const status of ["filled", "refused", "failed", "expired"] as const) assert.equal(end("x", receipt(status)).is, status);
  // These two have no receipt, on purpose. Their words are the worker's (sayTradeOutcome).
  assert.ok(WORKER.includes("`📝 simulated ${what}${note} instead of trading for real`") && WORKER.includes('` (${outcome.rejectRule})` : ""}. Your money did not move.`') && WORKER.includes("`🏹 sent ${what}${note} — it is in flight."));
  assert.deepEqual(end("📝 simulated buy 5.00 USDG of PEPE instead of trading for real (live-not-enabled). Your money did not move."), { is: "practice", rule: "live-not-enabled" }); assert.deepEqual(end("📝 simulated buy 5.00 USDG of PEPE instead of trading for real. Your money did not move."), { is: "practice", rule: null }); assert.deepEqual(end("🏹 sent buy 5.00 USDG of PEPE — it is in flight. Watch your trades for the fill."), { is: "sent" });
  assert.deepEqual(end(unansweredLine({ state: "running" })), { is: "unknown", how: "running" }); assert.deepEqual(end(unansweredLine({ state: "queued" })), { is: "unknown", how: "waits" }); assert.deepEqual(end(unansweredLine(null)), { is: "unknown", how: "silent" }); assert.equal(end(orderAnswer({ state: "expired" })!).is, "expired"); assert.deepEqual(end("Something nobody wrote here before."), { is: "unknown", how: "silent" });
});
test("what the worker says beside its receipt is read from its own words", () => {
  assert.ok(WORKER.includes("` (that was all of it — less than the ${asked.toFixed(2)} you asked for)`") && WORKER.includes("` (all of it — MORE than the ${asked.toFixed(2)} you asked for: a bonding curve sells whole)`") && WORKER.includes("was dropped before it reached the chain. Nothing moved and no gas was spent.")); assert.ok(src("../../../../worker/src/exec-backoff.ts").includes("`⏳ not sent: ${hold.rule}, retry after ${retryAfterMin(hold, nowMs)}m`"));
  assert.equal(besides("✅ sold 8.40 USDG of FROG (all of it — MORE than the 5.12 you asked for: a bonding curve sells whole). It is on your tape.").all, "more"); assert.equal(besides("✅ sold 5.60 USDG of PEPE (that was all of it — less than the 6.16 you asked for). It is on your tape.").all, "less");
  const two = besides("✅ sold 10.00 USDG of PEPE (less than the 33.00 you asked for: one sale takes what lies in one place, and about 20.00 USDG of it is still held. Ask again to sell that). It is on your tape."); assert.deepEqual([two.all, two.rest], [null, 20], "what lies in the other place is not sold, and is said");
  assert.deepEqual(besides("↩️ the buy was dropped before it reached the chain. Nothing moved and no gas was spent."), { all: null, rest: null, dropped: true, again: null }); assert.equal(besides("⏳ not sent: prefund-short, retry after 15m — not enough ETH.").again, 15);
  assert.equal(plainEnd("🧱 refused. Nothing was sent and nothing was spent. (brand-new-rule)"), "Refused. Nothing was sent and nothing was spent."); assert.equal(plainEnd("you don't hold any PEPE."), "You don't hold any PEPE.");
});
