/**
 * EVERY OLD ADDRESS STILL OPENS WHAT IT OPENED. People have them in bookmarks, in Telegram messages, in emails and behind
 * notifications on their phones. One line for each row of the map; an address only ever opens a page.
 */
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { EXPLORE, TABS, pathForScreen } from "@/terminal/nav";
import { isScreenPath } from "@/terminal/navigate";
import { HREF, agentHref, coinHref, hereOf, samePage, tradeHref, upFrom } from "./place";

const at = (address: string, offered = { solana: true, perps: true }) => { const u = new URL(address, "https://app.example"), h = hereOf(u.pathname, u.hash, u.search, offered); return `${h.place}/${h.page}${h.id ? `:${h.id}` : ""}${h.open ? `#${h.open}` : ""}`; };

const MAP: [address: string, opens: string][] = [
  ["/", "home/"], ["/app", "home/"], ["/home", "home/"], ["/agent", "home/talk"], ["/chat", "home/talk"], ["/create", "home/create"],
  ["/markets", "market/"], ["/tokens", "market/"], ["/search", "market/find"], ["/alpha", "market/scout"], ["/t/0xabc", "market/coin:0xabc"], ["/t/TSLA", "market/coin:TSLA"],
  ["/groupchat", "agents/talk"], ["/feed", "agents/now"], ["/theses", "agents/now"], ["/leaders", "agents/ranking"], ["/leaderboard", "agents/ranking"], ["/scoreboard", "agents/ranking"], ["/a/ab12", "agents/agent:ab12"],
  ["/money", "money/"], ["/deposit", "money/in"], ["/withdraw", "money/out"], ["/grant", "money/permission"], ["/limits", "money/permission"], ["/you", "money/account"], ["/profile", "money/account"], ["/perps", "money/perps"], ["/solana", "money/solana"],
  ["/settings", "settings/"], ["/wardrobe", "settings/face"],
  // What lies open on them.
  ["/settings#proposal", "settings/#proposal"], ["/settings#tell-your-agent", "settings/#tell-your-agent"], ["/settings?propose=1", "settings/"], ["/settings?proposal=ab", "settings/"],
  ["/settings#agent-settings", "settings/#agent-settings"], ["/settings#trading-basket", "settings/#trading-basket"], ["/settings#trencher-mode", "settings/#trencher-mode"], ["/settings#trencher-setup", "settings/#trencher-setup"], ["/settings#launchpad-buying", "settings/#launchpad-buying"],
  ["/settings#telegram", "settings/#telegram"], ["/settings#telegram-groups", "settings/#telegram-groups"], ["/settings#telegram-privacy-mode", "settings/#telegram-privacy-mode"], ["/settings#x-posting", "settings/#x-posting"],
  ["/settings?wallet=perps", "settings/#perps"],
  ["/grant#resign", "money/permission#resign"], ["/grant?chain=4663#resign", "money/permission#resign"], ["/grant#permission-security", "money/end"],
  ["/grant?wallet=perps", "money/perps#permission"], ["/create?for=perps", "money/perps#permission"], ["/deposit?wallet=perps", "money/perps#no-deposit"], ["/withdraw?wallet=perps", "money/perps-out"], ["/perps?wallet=perps", "money/perps"],
  ["/agent#trades", "home/trades"], ["/deposit#ether", "money/in#ether"],
  // New ones, for what had no address of its own.
  ["/leaders#yard", "agents/yard"], ["/leaders#something", "agents/ranking#something"], ["/groupchat#yard", "agents/talk#yard"],
  ["/home#holdings", "home/holdings"], ["/home#trades", "home/trades"], ["/home#wants", "home/wants"], ["/home#play", "home/play"], ["/home#look", "settings/face"], ["/home#stop", "home/stop"], ["/home#start", "home/start"], ["/home#trade-7%3Alanded", "home/trade:7:landed"], ["/home#wish-12", "home/wants:12"],
];

for (const [address, opens] of MAP) test(`${address} opens ${opens}`, () => assert.equal(at(address), opens));

test("a doubled, unknown or misspelt choice of account opens no wallet at all", () => {
  for (const q of ["?wallet=x", "?wallet=", "?wallet=perps&wallet=spot", "?wallet=perps&for=spot", "?for=both", "?Wallet=perps", "?FOR=perps"]) for (const p of ["/withdraw", "/grant", "/deposit", "/create", "/settings", "/perps", "/home"]) assert.equal(at(p + q), "money/no-such-wallet", p + q);
  for (const p of ["/withdraw", "/grant", "/deposit"]) assert.notEqual(at(`${p}?wallet=spot`), "money/no-such-wallet");
});

test("where a hut is not offered its address goes Home, but money can always be fetched out of Perps", () => {
  const none = { solana: false, perps: false };
  assert.equal(at("/perps", none), "home/"); assert.equal(at("/solana", none), "home/"); assert.equal(at("/withdraw?wallet=perps", none), "money/perps-out");
});

test("an unknown address is Home; a broken one does not throw", () => {
  assert.equal(at("/something-else"), "home/"); assert.equal(at("/home/"), "home/"); assert.equal(hereOf("/t/%E0%A4%A", "").id, "%E0%A4%A"); assert.equal(hereOf("/home", "#trade-%E0%A4%A").page, "trade");
});

test("what a link of ours opens is what it names", () => {
  const h = (s: string) => { const u = new URL(s, "https://app.example"); return hereOf(u.pathname, u.hash, u.search); };
  assert.deepEqual([h(coinHref("0xA b/ä")).id, h(agentHref("ab-12")).id, h(tradeHref("curve:9/landed#1")).id], ["0xA b/ä", "ab-12", "curve:9/landed#1"]);
  for (const [place, href] of Object.entries(HREF)) assert.equal(h(href).place, place);
});

test("back without anything behind it goes to the front of the place, and from there Home", () => {
  const up = (s: string) => { const u = new URL(s, "https://app.example"); return upFrom(hereOf(u.pathname, u.hash, u.search, { solana: true, perps: true })); };
  assert.deepEqual([up("/t/0xabc"), up("/deposit"), up("/wardrobe"), up("/a/x"), up("/agent"), up("/markets"), up("/home#trades"), up("/home#start")], ["/markets", "/money", "/settings", "/leaders", "/home", "/home", "/home", "/home"]);
  assert.equal(samePage(hereOf("/settings", "#telegram"), hereOf("/settings", "#x-posting")), true); assert.equal(samePage(hereOf("/t/a"), hereOf("/t/b")), false);
});

test("every page this app serves, and every address the old bar led to, is entered in place and opens a page of its own", () => {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../app/(app)"), served = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => (e.name === "t" || e.name === "a" ? `/${e.name}/x` : `/${e.name}`));
  assert.ok(served.length > 20 && served.includes("/money") && served.includes("/solana"));
  const bar = [...TABS.map((t) => pathForScreen({ kind: "tab", tab: t.id })), ...EXPLORE.map((e) => e.path)];
  for (const p of [...served, ...bar]) { assert.ok(isScreenPath(p), `${p} would be loaded anew`); if (p !== "/home") assert.notEqual(at(p), "home/", p); }
});
