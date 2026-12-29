/**
 * A SETTING IS SAVED FOR THE OWNER WHOSE SCREEN IT WAS, OR NOT AT ALL.
 *
 * One browser, two tabs, two logins. The cookie is the browser's, so a tab that
 * was open first goes on showing the login before, and what it saves is sent
 * under the cookie of the one after. What saves without the form of Settings is
 * pressed here against the real settings route, with whoever this browser is
 * signed in as at that moment, and what each of the two has stored is read
 * back. The form itself, how bold he is, and what a sentence or a link asks for
 * are pressed beside their page: places/settings/{save,level,proposal}.test.ts.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { act, createElement as h, useState, type ReactNode } from "react";
import { getSettingsStore } from "@merrymen/settings-store";
import { OWNER_CHANGED_SETTING } from "@/lib/order-owner";
import { openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "@/lib/route-testing";
import { deferred, json, testDom } from "@/terminal/test-dom";
import { leftOutKeys, leftOutOf } from "./settings-save";
import { useBookSwitch } from "./useBookSwitch";
import { useProposals } from "./useProposals";

type Address = `0x${string}`;
type Stored = Record<string, unknown>;
const originalFetch = globalThis.fetch;
const coin = (n: number) => ({
  token: `0x${String(n).repeat(40)}`, symbol: `COIN${n}`, decimals: 18, indexLabel: "", conviction: 3, reason: "a reason", onCurve: false,
  priceUsd: 1, fdvUsd: 1, volume24hUsd: 1, buyers24h: 1, watched: false,
});

let install: TestInstall;
let route: { GET: (req: Request) => Promise<Response>; PUT: (req: Request) => Promise<Response> };
let ui: ReturnType<typeof testDom>;
/** Who this browser is signed in as. A test changes it, as another tab would. */
let signedIn: Address | null;
/** The settings a server from before them does not know: it takes the rest and lists these. */
let unknown: string[];
let sent: Array<{ url: string; method: string; body: Stored | null }>;
/** Holds every answer about settings back until a test lets it go; `saves` only the answers to a save. */
let hold: { until: Promise<void>; saves: boolean } | null;

before(async () => {
  install = await openTestInstall();
  // After the home is set: the route finds its files when it loads.
  route = await import("@/app/api/settings/route");
});
after(() => install.close());

beforeEach(async () => {
  ui = testDom();
  signedIn = OWNER_A; unknown = []; sent = []; hold = null;
  install.hosted(true);
  for (const owner of [OWNER_A, OWNER_B]) await getSettingsStore("spot").put(owner, { strategy: "even-keel" });
  globalThis.fetch = async (input, init) => {
    const url = String(input), method = init?.method ?? "GET";
    const body = init?.body ? (JSON.parse(String(init.body)) as Stored) : null;
    sent.push({ url, method, body });
    if (url === "/api/proposals") return json({ tenant: signedIn, why: "ok", covered: 0, proposals: [coin(1), coin(2)] });
    assert.equal(url, "/api/settings");
    const as = signedIn;
    if (method === "GET") {
      const read = await route.GET(install.request(url, as));
      if (hold && !hold.saves) await hold.until;
      return read;
    }
    const missed = Object.keys(body!).filter((key) => unknown.includes(key));
    const known = Object.fromEntries(Object.entries(body!).filter(([key]) => !unknown.includes(key)));
    const answer = await route.PUT(install.request(url, as, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(known) }));
    if (hold) await hold.until;
    return answer.ok && missed.length ? json({ ...((await answer.json()) as Stored), ignored: missed }) : answer;
  };
});
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; });

/** The book's switch, alone: the whole page is played in terminal/profile-render.test.ts. */
function Book({ owner }: { owner: string | null }) {
  const { shown, toggle, error } = useBookSwitch({ on: false, owner });
  return h("div", null, h("button", { onClick: () => toggle(true) }, shown ? "Published" : "Publish"), error);
}
/** The coins the agent asks for, alone: the page is places/home/hills/wants.tsx. On the list is what the server took. */
function Coins({ owner }: { owner: string | null }) {
  const w = useProposals({ owner });
  return h("div", null, w.left.map((p) => h("button", { key: p.token, disabled: w.adding !== null, onClick: () => void w.approve(p) }, `Add ${p.symbol}`)),
    w.canAddAll && h("button", { disabled: w.adding !== null, onClick: () => void w.addAll() }, `Add all ${w.left.length}`), w.added.size ? `On your list: ${w.added.size}` : "", w.error);
}

/** Everything in the app that saves a setting without the form: how it is drawn, what is pressed, what it saves, and how it says so. */
type Save = { what: string; draw: (owner: string | null) => ReactNode; press: string; keeps: Stored; done: RegExp };
const listed = (...ns: number[]) => ({ customTokens: ns.map((n) => ({ symbol: `COIN${n}`, address: coin(n).token, decimals: 18 })) });
const ONE: Save = { what: "one coin", press: "Add COIN1", keeps: listed(1), done: /On your list/, draw: (owner) => h(Coins, { owner }) };
const ALL: Save = { what: "all the coins", press: "Add all 2", keeps: listed(1, 2), done: /On your list/, draw: (owner) => h(Coins, { owner }) };
const BOOK: Save = { what: "the public book", press: "Publish", keeps: { publicBook: true }, done: /^Published$/, draw: (owner) => h(Book, { owner }) };
const SAVES = [ONE, ALL, BOOK];
const said = () => ui.container.textContent ?? "";
const stored = async (owner: Address) => {
  let kept: Stored = {};
  await act(async () => { kept = (await getSettingsStore("spot").get(owner)) as Stored; });
  return kept;
};
const saves = () => sent.filter((s) => s.method === "PUT");
/** Until `ready`, for the stores on disk answer when they do. */
async function until(ready: () => boolean, what: string) {
  for (let i = 0; i < 400; i++) { if (ready()) return; await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); }
  assert.fail(`waited in vain for ${what}: ${said().slice(0, 300)}`);
}
/** Drawn for `owner`, with everything it reads first in hand. */
async function open(draw: Save["draw"], owner: string | null) {
  await ui.remount(draw(owner));
  await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
}
const press = (text: string) => ui.click(text);

describe("two tabs, two logins", () => {
  for (const save of SAVES) {
    it(`${save.what} drawn for one login is not saved for the other, and says so`, async () => {
      await open(save.draw, OWNER_A);
      const was = [await stored(OWNER_A), await stored(OWNER_B)];
      signedIn = OWNER_B; // in the other tab
      await press(save.press);
      await until(() => said().includes(OWNER_CHANGED_SETTING), "the refusal");
      assert.doesNotMatch(said(), save.done, "and nothing says it was saved");
      assert.deepEqual([await stored(OWNER_A), await stored(OWNER_B)], was, "neither of the two was changed");
      // Back as themselves, the same press saves it.
      signedIn = OWNER_A;
      await press(save.press);
      await until(() => save.done.test(said()), "the save");
      assert.equal(said().includes(OWNER_CHANGED_SETTING), false, "and the refusal is gone");
      for (const [key, value] of Object.entries(save.keeps)) assert.deepEqual((await stored(OWNER_A))[key], value, key);
      assert.deepEqual(await stored(OWNER_B), was[1], "the other login's settings are as they were");
    });
  }

  it("coins read for one login are never written into the other's settings, whichever way the login turns between the two", async () => {
    await getSettingsStore("spot").put(OWNER_B, { customTokens: [{ symbol: "THEIRS", address: coin(9).token, decimals: 18 }] } as never);
    const was = [await stored(OWNER_A), await stored(OWNER_B)];
    for (const text of [ONE.press, ALL.press]) {
      for (const [readAs, writtenAs, written] of [[OWNER_B, OWNER_A, 0], [OWNER_A, OWNER_B, 1]] as const) {
        signedIn = OWNER_A;
        await open(ONE.draw, OWNER_A);
        signedIn = readAs; sent = [];
        const asked = globalThis.fetch;
        globalThis.fetch = async (input, init) => { const answer = await asked(input, init); if (String(input) === "/api/settings" && !init?.method) signedIn = writtenAs; return answer; };
        await press(text);
        await until(() => said().includes(OWNER_CHANGED_SETTING), "the refusal");
        assert.equal(saves().length, written, written ? "the route was asked, and refused" : "their coins were not even sent");
        assert.doesNotMatch(said(), ONE.done);
        assert.deepEqual([await stored(OWNER_A), await stored(OWNER_B)], was);
        globalThis.fetch = asked;
      }
    }
  });

  it("coins proposed to another login are not shown as this owner's", async () => {
    signedIn = OWNER_B; // in the other tab, before this page read them
    await open(ONE.draw, OWNER_A);
    assert.deepEqual(sent.map((s) => s.url), ["/api/proposals"]);
    assert.equal(said(), "");
    signedIn = OWNER_A;
    await open(ONE.draw, OWNER_A);
    assert.match(said(), /COIN1/);
  });

  const offered = (text: string) => Array.from(ui.container.querySelectorAll("button")).some((b) => b.textContent === text && !b.disabled);
  for (const save of SAVES) {
    it(`${save.what}: somebody else signed in on the same page starts afresh, and is not told what became of the one before`, async () => {
      for (const taken of [false, true]) {
        await open(save.draw, OWNER_A);
        const letGo = deferred<void>();
        hold = { until: letGo.promise, saves: taken };
        if (!taken) signedIn = OWNER_B; // in another tab first, so this press is refused
        sent = [];
        await press(save.press);
        await until(() => (taken ? saves() : sent).length > 0, "the press on its way");
        signedIn = OWNER_B;
        await ui.render(save.draw(OWNER_B));
        await until(() => offered(save.press), "the same offer, for the other login");
        await act(async () => { letGo.resolve(); await new Promise((r) => setTimeout(r, 25)); });
        assert.doesNotMatch(said(), save.done, "A's save is not B's");
        assert.equal(said().includes(OWNER_CHANGED_SETTING), false, "nor is A's refusal");
        assert.ok(offered(save.press));
        if (taken) for (const [key, value] of Object.entries(save.keeps)) assert.deepEqual((await stored(OWNER_A))[key], value, `${key} was saved for A all the same`);
        for (const key of Object.keys(save.keeps)) assert.equal((await stored(OWNER_B))[key], undefined, `${key} is not B's`);
        hold = null; signedIn = OWNER_A;
      }
      // And the other login can press for themselves.
      signedIn = OWNER_B;
      await press(save.press);
      await until(() => save.done.test(said()), "their own save");
      for (const [key, value] of Object.entries(save.keeps)) assert.deepEqual((await stored(OWNER_B))[key], value, key);
    });
  }
});

describe("the sentence for what was left out", () => {
  it("counts settings only: whom a save is for, and what was not even sent, is neither saved nor left out", () => {
    const sent = { owner: OWNER_A, moveBot: true, expectedVersion: "v1", tickSeconds: undefined, agentName: "Robin" };
    assert.equal(leftOutOf(["owner", "agentName", "tickSeconds"], sent), 'Not saved: the server left out "agent name".');
    assert.deepEqual(leftOutKeys(["owner", "agentName", "tickSeconds"], sent), ["agentName"]);
    for (const nothing of [["owner", "moveBot", "expectedVersion", "tickSeconds"], ["somethingElse"], [], undefined, null, "agentName", { agentName: true }]) {
      assert.equal(leftOutOf(nothing, sent), null);
      assert.deepEqual(leftOutKeys(nothing, sent), []);
    }
  });

  it("uses the names a drawing brings before the catalog's, falls back to the key itself, and says a name once", () => {
    const sent = { groqModel: "a", llmProviderModel: "b", agentName: "Robin", brandNew: 1, tickSeconds: 15 };
    assert.equal(leftOutOf(Object.keys(sent).slice(0, 4), sent, { groqModel: "AI model", llmProviderModel: "AI model", agentName: "what it is called" }),
      'Only part of that was saved: the server left out "AI model", "what it is called" and "brandNew".');
  });
});

describe("a setting the server left out was not saved", () => {
  it("a coin's place in the basket: the coin is not called added, alone or with the others", async () => {
    for (const [left, words] of [[["basketSymbols"], 'Only part of that was saved: the server left out "basket".'], [["customTokens", "basketSymbols"], 'Not saved: the server left out "custom tokens" and "basket".']] as const) {
      for (const save of [ONE, ALL]) {
        unknown = [...left];
        await open(save.draw, OWNER_A);
        await press(save.press);
        await until(() => said().includes(words), "which one");
        assert.doesNotMatch(said(), save.done);
        assert.ok(said().includes("Add COIN1"), "it can be asked for again");
      }
    }
  });

  it("the public book: the switch stays where it was", async () => {
    unknown = ["publicBook"];
    await open(BOOK.draw, OWNER_A);
    await press("Publish");
    await until(() => /This server can't publish a book yet, so nothing changed\./.test(said()), "why");
    assert.equal(ui.container.querySelector("button")?.textContent, "Publish");
  });
});

describe("on somebody's own machine", () => {
  const file = () => path.join(install.home, "settings.json");
  for (const save of SAVES.filter((s) => !/coin/.test(s.what))) {
    it(`${save.what} is saved, and nobody is named`, async () => {
      install.hosted(false); signedIn = null;
      await open(save.draw, null);
      await press(save.press);
      await until(() => save.done.test(said()), "the save");
      assert.deepEqual(saves().map((s) => s.body), [save.keeps], "the settings and nothing beside them");
      const kept = existsSync(file()) ? (JSON.parse(readFileSync(file(), "utf8")) as Stored) : {};
      for (const [key, value] of Object.entries(save.keeps)) assert.deepEqual(kept[key], value, key);
    });
  }

  it("no coins are proposed there, so none is asked for", async () => {
    install.hosted(false); signedIn = null;
    await open(ONE.draw, null);
    assert.equal(said(), "");
    assert.deepEqual(sent, []);
  });
});
