import assert from "node:assert/strict";
import { test } from "node:test";
import { chartWishOf, marketIn, strangeMarket, viewRequest } from "./chart-wish";
import { leanAt, readChart, type Candle } from "./chart-reading";
import { chartHref, hereOf } from "./place";

test("a chart is asked for in many ways, spoken and written", () => {
  for (const [say, market, asks] of [
    ["Show me the chart of Bitcoin", "BTC", "chart"], ["okay show me the chart of bitcoin", "BTC", "chart"], ["Bitcoin's chart please", "BTC", "chart"], ["open the ETH graph", "ETH", "chart"], ["How is Solana doing?", "SOL", "chart"], ["gold chart", "XAU", "chart"],
    ["Where would you go long on Bitcoin, where short?", "BTC", "sides"], ["If you are the one, where are you going to long, where are you going to short?", "BTC", "sides"], ["long or short on tesla?", "TSLA", "sides"], ["would you go short here", "BTC", "sides"], ["Show me the chart of Nvidia and where you would go long", "NVDA", "sides"],
  ] as const) assert.deepEqual(chartWishOf(say), { market, asks }, say);
  assert.deepEqual(chartWishOf("and where would you go short?", "SOL"), { market: "SOL", asks: "sides" }, "the chart that is open is meant");
  assert.deepEqual(chartWishOf("show me the chart again", "ETH"), { market: "ETH", asks: "chart" });
});
test("ordinary wording opens it too, not only the sentences we thought of", () => {
  for (const [say, market, asks] of [
    ["give me the bitcoin chart", "BTC", "chart"], ["I want to see the bitcoin chart", "BTC", "chart"], ["let me see the chart of solana", "SOL", "chart"], ["draw me the chart of bitcoin", "BTC", "chart"], ["show me the chart for tesla stock", "TSLA", "chart"], ["um show me the chart of bitcoin", "BTC", "chart"],
    ["where would you go long and where would you go short?", "BTC", "sides"], ["show me where you would go long", "BTC", "sides"], ["should I go long on bitcoin?", "BTC", "sides"], ["are you long or short on bitcoin?", "BTC", "sides"], ["show me the chart of bitcoin and tell me where you would go long", "BTC", "sides"],
    ["Show me the chart of Bitcoin 🚀", "BTC", "chart"], ["show me the BTC/USD chart - please", "BTC", "chart"], ["show me the chart of bitcoin near the top", "BTC", "chart"], ["why don't you show me the bitcoin chart?", "BTC", "chart"], ["what does the gold chart say", "XAU", "chart"], ["when would you go short this week?", "BTC", "sides"], ["would you go long for the next month, in your opinion?", "BTC", "sides"], ["where would you buy and sell on the bitcoin chart?", "BTC", "chart"],
  ] as const) assert.deepEqual(chartWishOf(say), { market, asks }, say);
  for (const say of ["back to the chart", "show me that chart once more", "can I see the chart again?"]) assert.deepEqual(chartWishOf(say, "SOL"), { market: "SOL", asks: "chart" }, say);
});
test("an order, a question about the agent and an ordinary word are no chart", () => {
  for (const say of ["go long on bitcoin with $20", "Open a long on BTC, 50 dollars", "long bitcoin 2x now", "buy bitcoin", "What do you hold?", "stop", "send me the link", "are you near?", "I like apple pie", "why did you sell Pepe?", "show me the chart"]) assert.equal(chartWishOf(say), null, say);
  assert.equal(marketIn("send me the link"), null); assert.equal(marketIn("the chart of Chainlink"), "LINK");
});

const H4 = 4 * 3_600_000, bars = (f: (i: number) => number, n = 180): Candle[] => Array.from({ length: n }, (_, i) => { const c = f(i), o = f(Math.max(0, i - 1)); return { timeMs: i * H4, open: o, close: c, high: Math.max(o, c) + 1, low: Math.min(o, c) - 1 }; });
test("it leans the way the past weeks went, and waits when they disagree", () => {
  assert.equal(readChart(bars((i) => 1000 + i))!.lean, "long"); assert.equal(readChart(bars((i) => 2000 - i))!.lean, "short");
  assert.equal(leanAt(bars((i) => i < 130 ? 1000 + i : 1130 - (i - 130) * 2), 179), "wait", "up over four weeks, down over one");
});
test("the zones lie on their own side of the price, where it turned round", () => {
  const r = readChart(bars((i) => 1000 + 50 * Math.sin(i / 6)))!; assert.ok(r.long && r.short);
  assert.ok(r.long.to <= r.price && r.short.from >= r.price); assert.ok(Math.abs(r.long.from - 950) < 8 && Math.abs(r.short.to - 1050) < 8);
  assert.ok(r.long.turned >= 4 && r.short.turned >= 4); assert.ok(r.long.wrongAt < r.long.from && r.short.wrongAt > r.short.to);
});
test("what it was right about is counted with what was known on that day", () => {
  const up = readChart(bars((i) => 1000 + i))!.record; assert.equal(up.right, up.of); assert.equal(up.of, 19);
  // The last day is turned round: no earlier judgement may change by it, but the one that waited for that very day.
  const a = bars((i) => 1000 + i), b = a.map((x, i) => i < 174 ? x : { ...x, open: 500, close: 500, high: 501, low: 499 }), was = readChart(a)!.record, is = readChart(b)!.record;
  assert.equal(is.of, was.of); assert.ok(was.right - is.right <= 1);
});
test("too little to read says nothing", () => { assert.equal(readChart([]), null); assert.equal(readChart(bars((i) => 1000 + i, 30)), null); assert.equal(readChart(bars(() => NaN)), null); });

test("every chart has an address, and no address asks for more than to be shown", () => {
  assert.deepEqual(hereOf("/home", "#chart-btc"), { place: "home", page: "chart", id: "BTC", open: null }); assert.deepEqual(hereOf("/home", chartHref("eth", true).slice(5)), { place: "home", page: "chart", id: "ETH", open: "sides" });
  assert.equal(hereOf("/home", "#chart-").page, ""); assert.equal(hereOf("/home", "#chart-a/b").page, ""); assert.equal(hereOf("/markets", "#chart-btc").page, "");
});

test("one ticker, chart or price in natural speech", () => {
  for (const [phrase, market] of [
    ["Pull up a graph of ETH.", "ETH"], ["Bring up Dogecoin’s chart.", "DOGE"], ["Can I see the Pepe candles?", "PEPE"],
    ["Can you chart Ether for me?", "ETH"], ["Talk me through the $DOGE chart.", "DOGE"],
    ["Read me the ＄ＰＥＰＥ chart.", "PEPE"], ["What is Pepe doing?", "PEPE"],
    ["How’s Dogecoin looking?", "DOGE"], ["What’s happening with BTC?", "BTC"],
    ["What’s the price of Pepe?", "PEPE"], ["Where’s ETH trading?", "ETH"],
    ["What’s SOL at right now?", "SOL"], ["Is Doge up or down today?", "DOGE"],
    ["What’s going on with $PEPE?", "PEPE"], ["How about Ethereum?", "ETH"],
    ["Tell me out loud how Pepe is doing.", "PEPE"], ["Can you say what you see on SOL?", "SOL"],
    ["Tell me the current price of Bitcoin.", "BTC"], ["How much is DOGE worth?", "DOGE"],
    ["Show me the S&P 500 graph", "SPY"], ["Pull up Bitcoin's candlesticks", "BTC"],
  ] as const) assert.deepEqual(chartWishOf(phrase, "SOL"), { market, asks: "chart" }, phrase);
});

test("keep natural chart requests, including polite forms, speech transcripts and the bundle symbol", () => {
  for (const [phrase, market] of [
    ["I'd like a Dogecoin chart", "DOGE"], ["What is Doge Coin doing?", "DOGE"], ["How is Bit Coin doing?", "BTC"],
    ["Would you show me Bitcoin's chart?", "BTC"], ["Please show me the bitcoin price chart", "BTC"],
    ["Show me Bitcoin's graph again.", "BTC"], ["What is the price for 1000PEPE?", "PEPE"],
  ] as const) assert.deepEqual(chartWishOf(phrase, "SOL"), { market, asks: "chart" }, phrase);
  for (const q of ["What is the price for 1000 PEPE?", "What is the price of Bit Coin Cash?", "How is Doge Coin and ETH doing?"]) {
    assert.equal(chartWishOf(q, "SOL"), null, q);
  }
});

test("side questions can name a market and may never supply the wrong one", () => {
  for (const [phrase, market] of [
    ["Where would you go long or short on Pepe?", "PEPE"], ["Where would you go short on Pepe?", "PEPE"], ["Would you go long on Dogecoin?", "DOGE"],
    ["Where might you short SOL?", "SOL"], ["Where would you enter a long on ETH?", "ETH"],
    ["What’s your long setup for Bitcoin?", "BTC"], ["Where are the short levels for Doge?", "DOGE"],
    ["Show me both sides on Pepe.", "PEPE"], ["What’s your take on BTC? Say it out loud.", "BTC"],
    ["Read out where you’d go long on Doge.", "DOGE"], ["Long or short on BTC?", "BTC"],
    ["What about the short side of Pepe?", "PEPE"],
    ["On ETH, would you go long or short?", "ETH"], ["Where would you go long and short on ETH?", "ETH"],
  ] as const) assert.deepEqual(chartWishOf(phrase, "ETH"), { market, asks: "sides" }, phrase);
  for (const q of [
    "Where would you go short on PEPER?", "Where would you go short on $FROG?", "Chart of something else?",
    "Chart the price of BTC and ETH", "Show me the chart of Bitcoin Cash", "Show me the chart and buy ETH",
    "Show me the BTC chart, then go long", "Why did you sell Pepe?", "Long or short on Doge or ETH?",
    "Sell Pepe and chart Ether", "How is my long on Doge doing?", "Go short on BTC?", "Long Doge now?",
    "Would you go short on DOGE with 10x?", "Can you go long on bitcoin?", "show me the bitcoin chart and buy some", "Show me the chart of ethereum classic", "where would you go long on BTC and $BONK?", "Is this a short link?", "Where is the link?",
    "Read me a short story about Bitcoin", "What is the hype about Pepe?", "chart @", "chart constructor",
    "What is BTC/ETH doing?", "What if Doge drops?", "BTC chart $20", "Don't show me a chart of Pepe",
  ]) for (const last of [null, "ETH"]) assert.equal(chartWishOf(q, last), null, q);
  assert.equal(marketIn("Show both charts, DOGE and BTC"), null);
});

test("one reading a day, each from the closes of that day and none later", () => {
  const up = bars(i => 100 + i);
  assert.deepEqual(readChart(up)!.record, { right: 19, of: 19 });
  for (const n of [61, 66, 67, 84, 85, 169, 180]) {
    let of = 0; for (let count = n - 6; count > 0; count -= 6) if ((readChart(up.slice(0, count))?.lean ?? "wait") !== "wait") of++;
    assert.equal(readChart(up.slice(0, n))!.record.of, of, String(n));
  }
  const flatEnd = up.map((b, i) => i < 174 ? b : { ...b, open: 273, close: 273, low: 272, high: 274 });
  assert.deepEqual(readChart(flatEnd)!.record, { right: 18, of: 19 }, "a price that stood still proved nobody right");
  assert.deepEqual(readChart(bars(() => 100))!.record, { right: 0, of: 0 }, "a day without a direction is not counted");
});

test("there is no reading across broken prices, gaps or duplicate clocks", () => {
  const up = bars(i => 100 + i);
  assert.equal(readChart(up.filter((_, i) => i !== 173)), null);
  assert.equal(readChart(up.map((b, i) => i === 10 ? { ...b, timeMs: 9 * H4 } : b)), null);
  assert.equal(readChart(up.map(b => ({ ...b, timeMs: b.timeMs + 1 }))), null);
  assert.equal(readChart(up.map((b, i) => i === 21 ? { ...b, low: b.high + 1 } : b)), null);
  assert.equal(readChart(bars(() => 100))!.long, null);
  assert.equal(readChart(up.map((x, i) => ({ ...x, high: 400, low: i % 12 === 1 ? 0.001 : 0.99 })))!.long, null);
});

test("a long flat low counts once after a full rebound window, a separate retest counts twice", () => {
  const turns = (tail: number[]) => {
    const lows = [...Array(100).fill(30), ...tail.map(n => n + 20)];
    return readChart(lows.map((low, i) => ({ timeMs: i * H4, low, open: low, close: low, high: low + 1 })))!.long?.turned ?? 0;
  };
  assert.equal(turns([5, 4, 3, 1, 1, 1, 1, 2, 3]), 0);
  assert.equal(turns([5, 4, 3, 1, 1, 1, 1, 2, 3, 4]), 1);
  assert.equal(turns([5, 4, 3, 1, 9, 1, 2, 3, 4]), 2);
});

test("a question without a market means the last chart, else Bitcoin, and only after a market we do not have nothing", () => {
  for (const q of ["Where would you go short?", "And where would you go short?", "Okay, and where would you go short?", "So, and then long or short?", "Please, where would you go long and short?"]) {
    assert.deepEqual(chartWishOf(q), { market: "BTC", asks: "sides" }, q);
    assert.deepEqual(chartWishOf(q, "PEPE"), { market: "PEPE", asks: "sides" }, q);
    assert.equal(chartWishOf(q, null, { strange: true }), null, q); assert.equal(chartWishOf(q, "PEPE", { strange: true }), null, q);
  }
  assert.deepEqual(chartWishOf("Where would you go short on DOGE?", null, { strange: true }), { market: "DOGE", asks: "sides" });
  assert.deepEqual(chartWishOf("Now, and long or short on DOGE?"), { market: "DOGE", asks: "sides" });
  for (const q of ["Chart of Frog", "Frog chart", "Where would you go long on BONK?", "would you short $FROG?", "How is bonk doing?", "What's the price of Frog?", "What is $WIF at?", "Show me the chart of Bitcoin Cash", "how is ethereum classic doing"]) { assert.equal(strangeMarket(q), true, q); for (const last of [null, "ETH"]) assert.equal(chartWishOf(q, last), null, q); }
  for (const q of ["hi", "how are you doing?", "Show me BTC and SOL charts.", "why did you sell Pepe?", "what did you do today?", "How is Bitcoin doing?", "where would you go short?", "show me the chart", "buy some frog"]) assert.equal(strangeMarket(q), false, q);
});

test("an it that means nothing and an ordinary word behind long keep the chart open", () => {
  for (const q of ["is it a good time to go long?", "is it time to go long?", "is it better to go long or short?", "is it too late to go long?", "does it make sense to go long?", "would it be better to go long or short?", "when is it time to go short?", "where is it good to go long?",
    "should I go long with my savings?", "should I go long with everything?", "where would you go long with a tight stop?", "where would you go long with little money?", "where would you go long in crypto?", "where would you go long, honestly?", "would you go long after the news?", "where would you go long before christmas?", "would you go long on the weekend?", "is it good to go short given the news?", "would you go long based on the chart?", "should I go long for retirement?"]) {
    assert.equal(strangeMarket(q), false, q); assert.deepEqual(chartWishOf(q), { market: "BTC", asks: "sides" }, q); assert.deepEqual(chartWishOf(q, "SOL"), { market: "SOL", asks: "sides" }, q);
  }
  for (const q of ["is it smart to short it?", "should I go long on it?", "would you go long with it?", "is it better to sell it or go short?", "is it good to go long on that one?"]) { assert.equal(chartWishOf(q), null, q); assert.deepEqual(chartWishOf(q, "SOL"), { market: "SOL", asks: "sides" }, q); }
  for (const q of ["is it a good time to go long on BONK?", "would you long frog?", "what about bonk, would you go long?", "where would you go long for the frog coin, honestly?", "would you go long on frog before christmas?", "is it time to go long on $WIF?"]) { assert.equal(strangeMarket(q), true, q); for (const last of [null, "SOL"]) assert.equal(chartWishOf(q, last), null, q); }
});

test("address one agent without dropping a negation, second coin or condition", () => {
  for (const phrase of ["Robin, what’s $PEPE doing?", "Hey Robin — show me Pepe’s chart", "Hi Robin show me the PEPE chart"]) {
    assert.deepEqual(chartWishOf(viewRequest(phrase, "Robin")), { market: "PEPE", asks: "chart" });
  }
  for (const [name, phrase] of [
    ["Robin", "Robinson show me the Pepe chart"], ["Robin", "Rob, show me Pepe's chart"],
    ["Frog", "Frog chart"], ["PEPE", "PEPE, show me the BTC chart"], ["Not", "Not show me the chart of BTC"],
    ["Never", "Never show my balance"], ["Buy", "Buy, show me a chart of Pepe"], ["If", "If what is Doge doing"],
    ["Hey", "Hey Robin, where would you go long?"], ["R.*", "Robin, take me to my money"],
  ] as const) assert.equal(viewRequest(phrase, name), phrase);
});

test("a direction count requires a named or current chart and doesn't answer a profit question", () => {
  for (const q of ["How often were you right?", "Tell me how many times you got that right.", "How many times did you get it right?"]) {
    assert.equal(chartWishOf(q), null, q);
    assert.deepEqual(chartWishOf(q, "PEPE"), { market: "PEPE", asks: "sides" }, q); assert.equal(chartWishOf(q, "PEPE", { direct: false }), null, "something else was spoken of since");
  }
  for (const q of ["How often were you right on Dogecoin?", "How many times were you right about Doge coin?", "How often did you get that right on $DOGE?"]) {
    assert.deepEqual(chartWishOf(q, "PEPE"), { market: "DOGE", asks: "sides" }, q);
  }
  for (const q of ["How often were you right on BTC today?", "How often did you get that right this week?",
    "How often did you make money on that?", "How often were you right on Pepe and Doge?",
    "How often were you right on $BONK?", "How often were you right on ETH and buy it?"]) {
    assert.equal(chartWishOf(q, "PEPE"), null, q);
  }
});

test("one Pepe is asked for in words, and never with a sign or a sum that would be dropped", () => {
  for (const q of ["What is one Pepe worth?", "How much is a Pepe worth?", "What’s the price of one Pepe?", "How much is 1 $PEPE?", "How much is a single Pepe coin trading for?", "What’s the price of 1 P.E.P.E.?", "How much is 1000PEPE worth?"]) assert.deepEqual(chartWishOf(q, "BTC"), { market: "PEPE", asks: "chart" }, q);
  for (const q of ["How much is -1 Pepe?", "How much is +1 Pepe?", "What is 1.0 Pepe worth?", "How much is 1% Pepe?", "How much is a 1000PEPE worth?", "How much is one $1000PEPE?", "What is the spot price of one Pepe?", "Buy one Pepe."]) assert.equal(chartWishOf(q, "PEPE"), null, q);
  assert.deepEqual(chartWishOf("What's the price of a Dogecoin?"), { market: "DOGE", asks: "chart" });
});

test("a currency or a separated sign cannot disappear from a price or count", () => {
  for (const q of ["How much is − 1 Pepe worth?", "What is - one Pepe worth?", "What's the price of one Pepe (€)?",
    "How often were you right on DOGE/₿?", "What is one apple worth?", "What is one link worth?"]) {
    assert.equal(chartWishOf(q, "PEPE"), null, q);
  }
  assert.deepEqual(chartWishOf("What is one $LINK worth?"), { market: "LINK", asks: "chart" });
});

test("spelled tickers keep the full question and the requested price unit", () => {
  for (const name of ["BTC", "ETH", "SOL", "DOGE", "PEPE"]) {
    for (const sep of [" ", ".", ". "]) {
      const letters = [...name].join(sep);
      assert.deepEqual(chartWishOf("What’s " + letters + " doing?"), { market: name, asks: "chart" });
      assert.deepEqual(chartWishOf("Show me the chart of " + letters), { market: name, asks: "chart" });
      assert.deepEqual(chartWishOf("Read the " + letters + " chart to me."), { market: name, asks: "chart" });
      assert.deepEqual(chartWishOf("How often were you right on $" + letters + "?"), { market: name, asks: "sides" });
    }
  }
  for (const q of ["Chart B/T/C", "Chart B + T + C", "Show me B T C and E T H", "Chart B T C Cash",
    "How much is .1 P E P E worth?", "How much is -1 P.E.P.E. worth?", "Buy S O L", "Show me D O G E and sell it"]) {
    assert.equal(chartWishOf(q, "ETH"), null, q);
  }
});

test("it, that and the same mean the chart that was just there, and never an open question", () => {
  for (const q of ["Where would you short it?", "Would you go long or short on it?", "How often was that direction right?"]) {
    assert.equal(chartWishOf(q), null, q); assert.deepEqual(chartWishOf(q, "DOGE"), { market: "DOGE", asks: "sides" }, q); assert.equal(chartWishOf(q, "DOGE", { pending: true }), null, q);
  }
  const next = "Do the same for E T H"; for (const no of [chartWishOf(next), chartWishOf(next, "BTC", { pending: true }), chartWishOf(next, "BTC", { direct: false })]) assert.equal(no, null);
  for (const asks of ["chart", "sides"] as const) { assert.deepEqual(chartWishOf(next, { market: "BTC", asks }), { market: "ETH", asks }); assert.deepEqual(chartWishOf("Say that again.", { market: "BTC", asks }), { market: "BTC", asks }); }
  assert.equal(chartWishOf("Say that again.", "BTC", { direct: false }), null);
  for (const q of ["Did that make 50% in a week?", "How often did you get the direction right last week?", "Would you short it for $50?", "Short it.", "Do the same for BTC and DOGE.", "What did I earn on P E P E?"]) assert.equal(chartWishOf(q, "DOGE"), null, q);
});

test("a dropped operator or spaced decimal cannot change the meaning of a chart request", () => {
  for (const request of ["Chart −B T C", "Chart -ETH", "Same for BTC +", "Do the same for ETH /",
    "Chart D O G E↓", "Price of . 1 PEPE", "Price of , 1 P.E.P.E.", "What is the price of . 1 PEPE?"]) {
    assert.equal(chartWishOf(request, "DOGE"), null, request);
  }
  const text = viewRequest("Hey Robin — same for B . T . C?", "Robin");
  assert.deepEqual(chartWishOf(text, { market: "ETH", asks: "sides" }), { market: "BTC", asks: "sides" });
  assert.equal(chartWishOf(text, null), null);
  assert.equal(chartWishOf(text, "ETH", { pending: true }), null);
});
