import assert from "node:assert/strict";
import { test } from "node:test";
import { goWishOf } from "./go-wish";
import { hereOf } from "./place";

const SAID: Record<string, string> = { "Show me my trades": "/home#trades", "take me to my money": "/money", "Open the settings, please": "/settings", "show me the leaderboard": "/leaders", "Can you show me the trending coins?": "/markets", "what's trending": "/markets", "show me the best agents": "/leaders", "Where are the other agents?": "/groupchat", "show me what you hold": "/home#holdings", "show me what you bought": "/home#trades", "I'd like to see your portfolio": "/home#holdings", "I want to add money": "/deposit", "deposit": "/deposit", "withdraw": "/withdraw", "I want to take my money out": "/withdraw", "go home": "/home", "let's go to the market": "/markets", "show me the coins you would like": "/home#wants", "open my limits": "/limits", "show me your clothes": "/wardrobe", "my profile": "/you", "feed": "/feed", "okay, show me what the others bought": "/feed" };
test("whoever says where they want to go gets there", () => { for (const [say, to] of Object.entries(SAID)) { assert.equal(goWishOf(say), to, say); const [path, hash] = to.split("#"), h = hereOf(path!, hash ? `#${hash}` : ""); assert.ok(to === "/home" || h.place !== "home" || h.page, `${to} is a page`); } });
test("a question, an order and small talk are left for the agent", () => {
  for (const say of ["show me why you sold Pepe", "why did you sell my coins?", "what do you think of the market?", "buy the trending coins", "sell all my holdings", "withdraw $20 to my bank", "deposit 50 dollars", "is my money safe?", "how are your trades going?", "change your limits to $50", "stop", "yes", "go", "", "open a long on bitcoin", "show me the chart of bitcoin", "turn the settings off"]) assert.equal(goWishOf(say), null, say);
});

test("ask what the agent owns or return home without changing anything", () => {
  for (const q of [
    "What do you hold?", "What are you holding right now?", "Which coins do you own?",
    "Show me my open positions.", "What's in my portfolio?", "What coins do I have?",
    "Could I see my holdings?", "Do we have open positions?", "Can I see what you hold?", "Do I have any open positions?",
    "Please show me what you’re holding.", "What am I holding now?", "Which assets do we own?",
  ]) assert.equal(goWishOf(q), "/home#holdings", q);
  for (const q of ["Take me back home.", "Please take me home.", "Go back home"]) assert.equal(goWishOf(q), "/home", q);
  for (const q of [
    "What do you hold in Pepe?", "What are you holding and why?", "What are you holding for me tomorrow?",
    "How long do you hold?", "Which coins do you own on Solana?", "Close my open positions.",
    "Can I see my deposit?", "Can I see my withdrawals?", "Can I see why you sold?", "Can I see my open positions and sell?",
    "Take me back home and buy Doge.", "What should I hold?", "Show me what you're holding if I buy BTC",
  ]) assert.equal(goWishOf(q), null, q);
});

test("can I see is show me, for every page that only shows", () => {
  for (const [q, to] of [["Can I see my trades?", "/home#trades"], ["can I see the leaderboard?", "/leaders"], ["Could I see my limits?", "/limits"], ["May I see the market, please?", "/markets"], ["Can I see my money?", "/money"], ["can I see your clothes", "/wardrobe"]] as const) assert.equal(goWishOf(q), to, q);
});

test("symbols cannot silently become destinations", () => {
  for (const q of ["Show me $MONEY.", "Show me ＄ＴＲＡＤＥＳ.", "Show me @wallet.", "Show me #funds."]) {
    assert.equal(goWishOf(q), null, q);
  }
});

test("a possessive distinguishes personal holdings from available coins", () => {
  for (const q of ["Show me all of my coins.", "Could I see our assets?", "What are your coins?", "Show me what I own."]) {
    assert.equal(goWishOf(q), "/home#holdings", q);
  }
  for (const q of ["Show me coins.", "All coins.", "Can you show me the trending coins?"]) assert.equal(goWishOf(q), "/markets", q);
  for (const q of ["Do I own any Pepe?", "Show me your coins and sell.", "What are your coins worth?", "Don't show me my coins."]) {
    assert.equal(goWishOf(q), null, q);
  }
});

test("only an explicit request to see perpetual holdings goes to the offered page", () => {
  for (const q of [
    "Show me my perp positions.", "Do we have any open perps?", "What do I hold in perps?",
    "What are my open perp positions?", "Show me our open positions on perps.", "Could I see my perps?",
  ]) {
    assert.equal(goWishOf(q), null, q);
    assert.equal(goWishOf(q, true), "/perps", q);
  }
  assert.equal(hereOf("/perps", "", "", { perps: true }).page, "perps");
  for (const q of ["Open my perp positions.", "Open a perp.", "Do we hold a BTC perp?", "Close all perps.", "Show me my perps if BTC falls."]) {
    assert.equal(goWishOf(q, true), null, q);
  }
  assert.equal(goWishOf("Show me my open positions.", true), "/home#holdings");
});

test("a definition or a qualified balance is not a request for the whole position list", () => {
  for (const q of ["What are perps?", "What are open perp positions?", "Show me my ₿ perp positions.", "Show me my ¥ coins."]) {
    assert.equal(goWishOf(q, true), null, q);
  }
  assert.equal(goWishOf("What are my open positions in perps?", true), "/perps");
});
