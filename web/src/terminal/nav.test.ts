/**
 * EVERY PLACE HAS AN ADDRESS, AND EVERY ADDRESS A PLACE.
 *
 * nav.ts still turns addresses into the screens that the shell knows, and the
 * row at the bottom (world/frame/row.tsx) is what an owner sees of it. The
 * failures here are silent: nothing throws, nothing fails to compile, and a
 * click-through finds none of them. A place without a route file works when it
 * is touched and is gone on a reload and in every link anybody shares.
 *
 * What stands on each place, and what is one touch from Home, is drawn whole in
 * world/places/home/ways.test.ts.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { hereOf } from "@/world/logic/place";
import { WORLD } from "@/world/words-world";
import { closeTarget, pathForScreen, screenForPath, TABS } from "./nav";
import type { Screen } from "./live";

const ROOT = join(import.meta.dirname, "..", "..", "..");
const at = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

/**
 * The file with its COMMENTS REMOVED.
 *
 * This repo documents what it deliberately does NOT do — next.config.mjs spends
 * twenty lines explaining why there are no rewrites. Scanning raw text would
 * make that documentation the violation, which is the trap
 * privy-boundary.test.ts already names.
 */
const codeOf = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .split(/\r?\n/)
    .map((l) => l.replace(/(^|[^:])\/\/.*$/, "$1"))
    .join("\n");

const routed = (path: string) => existsSync(join(ROOT, path === "/" ? "web/src/app/(app)/page.tsx" : `web/src/app/(app)${path}/page.tsx`));

describe("the row at the bottom", () => {
  // As the row is written: five places, Home in the middle, each with its name under the picture.
  const ROW = codeOf(at("../world/frame/row.tsx")), PLACES = { market: "/markets", agents: "/groupchat", home: "/home", money: "/money", settings: "/settings" } as const;

  it("is five places, and each of them has a route file and opens the place it is named for", () => {
    for (const [name, path] of Object.entries(PLACES)) {
      assert.ok(ROW.includes(`"${path}"`), `the row leads to ${path}`);
      assert.ok(ROW.includes(`words.${name}`), `${name} is written under it: nobody has to decode a picture`);
      assert.ok(routed(path), `${path} has no page stub: it is gone on a reload`);
      assert.equal(hereOf(path).place, name);
    }
  });

  it("the group chat, the ranking and what everybody just did are addresses of their own, behind one of the five", () => {
    // The room every agent is in is not the owner's own talk, which is /chat and /agent.
    for (const path of ["/groupchat", "/leaders", "/feed"]) { assert.ok(routed(path), `${path} has no page stub`); assert.equal(hereOf(path).place, "agents", path); }
    for (const path of ["/chat", "/agent"]) { assert.ok(routed(path), `${path} has no page stub`); assert.equal(hereOf(path).place, "home", path); }
    const agents = codeOf(at("../world/places/agents/last-word.ts"));
    for (const path of ["/groupchat", "/leaders", "/feed"]) assert.ok(agents.includes(`"${path}"`), `the place of the agents leads to ${path}`);
  });

  it("COINS COME BEFORE STOCKS, and the stocks have a list of their own", async () => {
    // An admin's words: "can we show memecoins first instead of stocks? nobody
    // here is trading stocks." An owner whose basket is equities loses nothing:
    // this decides what the market opens with, not what is in it.
    assert.deepEqual(hereOf("/tokens"), hereOf("/markets"), "the old address opens the same");
    const { open } = await import("@/world/stand-in"), p = await open("/markets");
    try {
      const tabs = [...p.container.querySelectorAll(".fhill a[href^='/markets']")].map((a) => a.getAttribute("href")), names = p.hill();
      assert.ok(tabs.includes("/markets#stocks"), tabs.join(" ")); assert.ok(names.indexOf("Trending") >= 0 && names.indexOf("Trending") < names.indexOf("Stocks"), names);
      assert.ok(!tabs.includes("/markets") && !tabs.includes("/markets#trending"), "the market opens with the coins: their list is the one that is open");
    } finally { await p.done(); }
  });
});

describe("routing", () => {
  it("Solana round-trips to its dedicated route", () => {
    assert.deepEqual(screenForPath("/solana", true), { kind: "solana" });
    assert.equal(pathForScreen({ kind: "solana" }), "/solana");
    assert.ok(existsSync(join(ROOT, "web/src/app/(app)/solana/page.tsx")));
  });
  it("without Solana on this deployment, /solana is Home like any unknown path", () => {
    assert.deepEqual(screenForPath("/solana"), { kind: "tab", tab: "home" });
    assert.deepEqual(screenForPath("/solana", false), { kind: "tab", tab: "home" });
  });
  it("every tab round-trips through its path", () => {
    for (const t of TABS) {
      const path = pathForScreen({ kind: "tab", tab: t.id });
      const back = screenForPath(path);
      assert.equal(back.kind, "tab");
      assert.equal(back.kind === "tab" && back.tab, t.id, `${t.label} does not survive its own URL`);
    }
  });

  it("INVARIANT: every tab path has a route file", () => {
    // The failure a click-through never finds: without a page stub the tab
    // works when tapped and 404s on refresh, and on every link anyone shares.
    const missing = TABS.map((t) => pathForScreen({ kind: "tab", tab: t.id })).filter((path) => !routed(path));
    assert.deepEqual(missing, [], `these tabs 404 on refresh: ${missing.join(", ")}`);
  });

  it("REGRESSION: /leaderboard and /tokens still open what they named", () => {
    // URLs testers have open and have shared. The board and the market table
    // live under Explore now, each at its own address.
    assert.deepEqual(screenForPath("/leaderboard"), { kind: "leaders" });
    assert.deepEqual(screenForPath("/tokens"), { kind: "markets" });
  });

  it("Explore's views round-trip and have route files", () => {
    for (const kind of ["leaders", "markets", "wardrobe"] as const) {
      assert.deepEqual(screenForPath(pathForScreen({ kind })), { kind });
      assert.ok(existsSync(join(ROOT, `web/src/app/(app)/${kind}/page.tsx`)), `/${kind} has no page stub`);
    }
    assert.deepEqual(screenForPath("/"), { kind: "tab", tab: "home" }, "the front door is Home");
  });

  it("and the address bar is normalised by a redirect, not by a page", () => {
    // `(app)/layout.tsx` mounts the terminal and never renders `children`, so a
    // `redirect()` written inside the page may never run — it would look right
    // in review and do nothing.
    const cfg = readFileSync(join(ROOT, "web/next.config.mjs"), "utf8");
    assert.match(cfg, /source: "\/leaderboard"/);
    assert.ok(!/rewrites\(/.test(codeOf(cfg)), "a rewrite is same-origin and leaks the session cookie");
  });

  it("an unknown path lands on Home rather than nowhere", () => {
    assert.deepEqual(screenForPath("/nonsense"), { kind: "tab", tab: "home" });
  });
});

describe("money is a place, not a mode", () => {
  // `moneyMode` was component state. The panel opened, the URL never changed,
  // and so Back could not dismiss it — while the tab bar hides itself on these
  // two screens. A person could reach the deposit panel and have no way out but
  // the app's own close button, on the screen where money moves.
  const MONEY = ["deposit", "withdraw"] as const;

  it("BOTH ROUND-TRIP THROUGH A URL", () => {
    for (const kind of MONEY) {
      const path = pathForScreen({ kind });
      assert.equal(path, `/${kind}`);
      assert.deepEqual(screenForPath(path), { kind }, `${kind} does not survive its own URL`);
    }
  });

  it("and both have a route file, or they 404 on refresh", () => {
    for (const kind of MONEY) {
      assert.ok(
        existsSync(join(ROOT, `web/src/app/(app)/${kind}/page.tsx`)),
        `/${kind} has no page stub`,
      );
    }
  });

  it("THE STATE IS GONE, not merely bypassed", () => {
    // Leaving `moneyMode` in place beside the route gives two sources of truth
    // for one panel, and the stale one wins whenever a link is followed.
    const app = codeOf(at("../world/logic/useShell.ts"));
    assert.ok(!/moneyMode|setMoneyMode/.test(app), "deposit and withdraw are routes now");
    assert.match(app, /const money =\s*!isolatedWallet && \(requestedScreen\.kind === "deposit"/, "derived from the Spot URL, not stored; Perps recovery has its own screen");
  });
});

describe("closing Add money goes back to the page it was opened over", () => {
  // Reported on PR #377: on desktop, Markets → a token → Add money → close
  // landed on Markets, while the token chart had been on screen under the
  // panel the whole time. Back skips detail screens on purpose; closing a
  // money panel must not.
  const markets: Screen = { kind: "markets" };
  const token: Screen = { kind: "token", id: "0xabc" };
  const profile: Screen = { kind: "profile", slug: "alan" };
  const home: Screen = { kind: "tab", tab: "home" };
  const chat: Screen = { kind: "tab", tab: "agent" };

  it("OVER A TOKEN CHART OR A PROFILE, CLOSE IS THAT PAGE — desktop and phone", () => {
    for (const desktop of [true, false]) {
      assert.deepEqual(closeTarget({ money: true, under: token, lastBrowse: markets, desktop }), token);
      assert.deepEqual(closeTarget({ money: true, under: profile, lastBrowse: home, desktop }), profile);
      assert.deepEqual(closeTarget({ money: true, under: home, lastBrowse: home, desktop }), home);
    }
  });

  it("Back from a detail screen still goes to the last place browsed", () => {
    assert.deepEqual(closeTarget({ money: false, under: token, lastBrowse: markets, desktop: true }), markets);
    assert.deepEqual(closeTarget({ money: false, under: null, lastBrowse: home, desktop: false }), home);
  });

  it("a cold load of /deposit has nothing under it: the browse history, then the tab", () => {
    assert.deepEqual(closeTarget({ money: true, under: null, lastBrowse: markets, desktop: true }), markets);
    assert.equal(closeTarget({ money: true, under: null, lastBrowse: null, desktop: true }), null);
  });

  it("never a money screen, and never Chat on desktop, where Chat is a dock", () => {
    assert.equal(closeTarget({ money: true, under: { kind: "withdraw" }, lastBrowse: null, desktop: false }), null);
    assert.equal(closeTarget({ money: true, under: chat, lastBrowse: null, desktop: true }), null);
    assert.deepEqual(closeTarget({ money: true, under: chat, lastBrowse: markets, desktop: true }), markets);
    assert.deepEqual(closeTarget({ money: true, under: chat, lastBrowse: null, desktop: false }), chat, "the phone has a Chat screen");
    assert.equal(closeTarget({ money: false, under: null, lastBrowse: chat, desktop: true }), null);
  });

  it("the shell closes a money page this way", () => {
    assert.match(codeOf(at("../world/logic/useShell.ts")), /const closeMoney = \(\) => goBackTo\(closeTarget\(\{ money: true, under: underMoney\.current/);
  });

  it("the word Back on it, opened from nowhere, leads to the money", async () => {
    const { open } = await import("@/world/stand-in"), cold = await open("/deposit");
    try { await cold.tap("Back"); await cold.settle(); assert.equal(cold.at(), "/money"); } finally { await cold.done(); }
  });
  it("and opened from a coin that nobody has the dollars for, back to that coin", async () => {
    const { json, open, PEPE } = await import("@/world/stand-in"), poor = { can: "no", code: "no-cash", say: "There are no dollars in it to buy with.", fix: "money" };
    const over = await open(`/t/${PEPE}`, { answer: (url) => (url.startsWith("/api/eligible") ? json({ coins: { [PEPE]: poor } }) : null) });
    try { await over.tap("Add money"); assert.equal(over.at(), "/deposit"); await over.tap("Back"); await over.settle(); assert.equal(over.at(), `/t/${PEPE}`); } finally { await over.done(); }
  });
  it("Take money out, opened from what the agent holds, goes back to that", async () => {
    const { open } = await import("@/world/stand-in"), over = await open("/home#holdings");
    try { await over.tap("Take money out"); assert.equal(over.at(), "/withdraw"); await over.tap("Back"); await over.settle(); assert.equal(over.at(), "/home#holdings"); } finally { await over.done(); }
  });
});

describe("what a new menu breaks quietly", () => {
  it("THE CHAT PROMPT NAMES SCREENS THAT EXIST", () => {
    // The prompt hard-codes the menu, and its own comment records the tester
    // who "spent minutes looking" for a screen that was never there. A rewrite
    // that skips this line sends people to a row that changed underneath them.
    const prompt = codeOf(at("../lib/agent-chat.ts"));
    const line = prompt.slice(prompt.indexOf("NAME SCREENS THE WAY THE MENU DOES"));
    const named = line.slice(0, line.indexOf("\n"));
    for (const place of [WORLD.market, WORLD.agents, WORLD.home, WORLD.money, WORLD.settings, WORLD.permission]) {
      assert.ok(named.includes(place), `the prompt never mentions ${place}`);
    }
    // The places of the menu before this one. Whoever is sent there finds nothing.
    for (const gone of [/\bExplore\b/, /\bMe \(/, /\bPortfolio\b/, /four tabs/, /Wallet & permissions/, /Trading limits/, /Research for holders/]) assert.doesNotMatch(prompt, gone);
  });

  it("the shell no longer rewrites /feed to Home", () => {
    // It did, above 1100px — survivable while the feed was a side panel, and
    // actively wrong once the feed is a page.
    assert.ok(!/\?\s*HOME_SCREEN/.test(codeOf(at("../world/logic/useShell.ts"))), "the URL and the body must agree");
  });

  it("the active tab comes from the URL, not from click history", () => {
    // `tab` is only written by goTab, so a cold load of /alpha highlighted Home
    // until something was clicked.
    assert.match(at("../world/logic/useShell.ts"), /const activeTab = screen\.kind === "tab" \? screen\.tab : requestedScreen\.kind === "tab"/);
  });
});
