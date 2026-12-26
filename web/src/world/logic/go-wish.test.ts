import assert from "node:assert/strict";
import { test } from "node:test";
import { goWishOf } from "./go-wish";
import { hereOf } from "./place";

const SAID: Record<string, string> = { "Show me my trades": "/home#trades", "take me to my money": "/money", "Open the settings, please": "/settings", "show me the leaderboard": "/leaders", "Can you show me the trending coins?": "/markets", "what's trending": "/markets", "show me the best agents": "/leaders", "Where are the other agents?": "/groupchat", "show me what you hold": "/home#holdings", "show me what you bought": "/home#trades", "I'd like to see your portfolio": "/home#holdings", "I want to add money": "/deposit", "deposit": "/deposit", "withdraw": "/withdraw", "I want to take my money out": "/withdraw", "go home": "/home", "let's go to the market": "/markets", "show me the coins you would like": "/home#wants", "open my limits": "/limits", "show me your clothes": "/wardrobe", "my profile": "/you", "feed": "/feed", "okay, show me what the others bought": "/feed" };
test("whoever says where they want to go gets there", () => { for (const [say, to] of Object.entries(SAID)) { assert.equal(goWishOf(say), to, say); const [path, hash] = to.split("#"), h = hereOf(path!, hash ? `#${hash}` : ""); assert.ok(to === "/home" || h.place !== "home" || h.page, `${to} is a page`); } });
test("a question, an order and small talk are left for the agent", () => {
  for (const say of ["show me why you sold Pepe", "why did you sell my coins?", "what do you think of the market?", "buy the trending coins", "sell all my holdings", "withdraw $20 to my bank", "deposit 50 dollars", "is my money safe?", "how are your trades going?", "change your limits to $50", "stop", "yes", "go", "", "open a long on bitcoin", "show me the chart of bitcoin", "turn the settings off"]) assert.equal(goWishOf(say), null, say);
});
