/**
 * A SETTING IS SAVED FOR THE OWNER WHOSE SCREEN IT WAS, OR NOT AT ALL.
 *
 * One browser, two tabs, two logins. The cookie is the browser's, so a tab that
 * was open first goes on showing the login before, and what it saves is sent
 * under the cookie of the one after. The old screens are pressed here against
 * the real settings route, with whoever this browser is signed in as at that
 * moment, and what each of the two has stored is read back.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { act, createElement as h, useState, type ReactNode } from "react";
import { agentNameForSlug, DEFAULT_AGENT_NAME, RISK_PROFILES } from "@merrymen/core";
import { getSettingsStore } from "@merrymen/settings-store";
import { OWNER_CHANGED_SETTING } from "@/lib/order-owner";
import { openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "@/lib/route-testing";
import type { AccountState } from "@/terminal/account-state";
import { LimitsPanel } from "@/terminal/HostedControls";
import { NameChip } from "@/terminal/NameChip";
import { Proposals } from "@/terminal/Proposals";
import { SettingsProposal } from "@/terminal/SettingsProposal";
import { deferred, json, testDom } from "@/terminal/test-dom";
import { leftOutKeys, leftOutOf } from "./settings-save";
import { useBookSwitch } from "./useBookSwitch";
import { useTurnOnTelegram } from "./useTurnOnTelegram";

type Address = `0x${string}`;
type Stored = Record<string, unknown>;
const originalFetch = globalThis.fetch;
const SLUG = "7y2kq0m4c1x9h001";
const NEW_NAME = agentNameForSlug(SLUG)!;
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
/** The switch of a saved bot, alone: the row around it is played in terminal/home-telegram-button.test.ts. It says what the server says after the press. */
function Telegram({ owner }: { owner: string | null }) {
  const [on, setOn] = useState(false);
  const refresh = async () => {
    const read = (await (await fetch("/api/settings")).json()) as { values?: Stored };
    setOn(read.values?.telegramEnabled === true);
    return true;
  };
  const { busy, error, turnOn } = useTurnOnTelegram({ owner, refresh });
  return h("div", null, h("button", { disabled: busy, onClick: () => void turnOn() }, "Turn on Telegram"), on ? "Telegram is on" : "", error);
}
const account = (owner: string | null) => ({ session: { hosted: owner !== null, address: owner }, status: { exists: true } }) as unknown as AccountState;
const { calm, bold } = { calm: RISK_PROFILES.careful, bold: RISK_PROFILES.bold };

/** Everything in the old app that saves a setting without a form: how it is drawn, what is pressed, what it saves, and how it says so. */
const SAVES: Array<{ what: string; draw: (owner: string | null) => ReactNode; press: string; keeps: Stored; done: RegExp }> = [
  { what: "the name", press: `Name your agent: ${NEW_NAME}`, keeps: { agentName: NEW_NAME }, done: /It answers to it from its next tick/,
    draw: (owner) => h(NameChip, { name: DEFAULT_AGENT_NAME, nameSource: "settings", slug: SLUG, owner, onSettings() {} }) },
  { what: "the risk level", press: `${bold.name}${bold.blurb}`, keeps: { ...bold.settings }, done: /Saved\. /,
    draw: (owner) => h(LimitsPanel, { account: account(owner), onClose() {} }) },
  { what: "one coin", press: "Add COIN1", keeps: { customTokens: [{ symbol: "COIN1", address: coin(1).token, decimals: 18 }] }, done: /Added to your watchlist and basket/,
    draw: (owner) => h(Proposals, { onResign() {}, owner }) },
  { what: "all the coins", press: "Add all 2 to my watchlist", keeps: { customTokens: [1, 2].map((n) => ({ symbol: `COIN${n}`, address: coin(n).token, decimals: 18 })) }, done: /Added to your watchlist and basket/,
    draw: (owner) => h(Proposals, { onResign() {}, owner }) },
  { what: "the public book", press: "Publish", keeps: { publicBook: true }, done: /^Published$/,
    draw: (owner) => h(Book, { owner }) },
  { what: "Telegram's switch", press: "Turn on Telegram", keeps: { telegramEnabled: true }, done: /Telegram is on/,
    draw: (owner) => h(Telegram, { owner }) },
];
const said = () => ui.container.textContent ?? "";
/** The level the old panel shows as chosen. */
const chosen = () => ui.container.querySelector('[aria-pressed="true"] b')?.textContent ?? null;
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
async function open(draw: (typeof SAVES)[number]["draw"], owner: string | null) {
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
    for (const text of ["Add COIN1", "Add all 2 to my watchlist"]) {
      for (const [readAs, writtenAs, written] of [[OWNER_B, OWNER_A, 0], [OWNER_A, OWNER_B, 1]] as const) {
        signedIn = OWNER_A;
        await open(SAVES[2]!.draw, OWNER_A);
        signedIn = readAs; sent = [];
        const asked = globalThis.fetch;
        globalThis.fetch = async (input, init) => { const answer = await asked(input, init); if (String(input) === "/api/settings" && !init?.method) signedIn = writtenAs; return answer; };
        await press(text);
        await until(() => said().includes(OWNER_CHANGED_SETTING), "the refusal");
        assert.equal(saves().length, written, written ? "the route was asked, and refused" : "their coins were not even sent");
        assert.doesNotMatch(said(), SAVES[2]!.done);
        assert.deepEqual([await stored(OWNER_A), await stored(OWNER_B)], was);
        globalThis.fetch = asked;
      }
    }
  });

  it("coins proposed to another login are not shown as this owner's", async () => {
    signedIn = OWNER_B; // in the other tab, before this page read them
    await open(SAVES[2]!.draw, OWNER_A);
    assert.deepEqual(sent.map((s) => s.url), ["/api/proposals"]);
    assert.equal(said(), "");
    signedIn = OWNER_A;
    await open(SAVES[2]!.draw, OWNER_A);
    assert.match(said(), /COIN1/);
  });

  it("the level of another login is not shown as this owner's", async () => {
    await getSettingsStore("spot").put(OWNER_A, { ...calm.settings } as never);
    await getSettingsStore("spot").put(OWNER_B, { ...bold.settings } as never);
    for (const [as, level] of [[OWNER_A, calm.name], [OWNER_B, null]] as const) {
      signedIn = as;
      await open(SAVES[1]!.draw, OWNER_A);
      assert.equal(chosen(), level);
    }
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
  it("the name: it is said, and nothing answers to it", async () => {
    unknown = ["agentName"];
    await open(SAVES[0]!.draw, OWNER_A);
    await press(SAVES[0]!.press);
    await until(() => said().includes('Not saved: the server left out "agent name".'), "which one");
    assert.doesNotMatch(said(), SAVES[0]!.done);
  });

  it("one dial of a level: which one is said, and the level shown is the one the dials say", async () => {
    await getSettingsStore("spot").put(OWNER_A, { ...calm.settings } as never);
    await open(SAVES[1]!.draw, OWNER_A);
    assert.equal(chosen(), calm.name);
    unknown = ["slippageBps"];
    await press(SAVES[1]!.press);
    await until(() => said().includes('Only part of that was saved: the server left out "max slippage".'), "which one");
    assert.doesNotMatch(said(), SAVES[1]!.done);
    await until(() => chosen() === null, "neither level: the dials were read again");
    // The whole level left out changes nothing, and every dial has its name.
    await getSettingsStore("spot").put(OWNER_A, { ...calm.settings } as never);
    await open(SAVES[1]!.draw, OWNER_A);
    unknown = Object.keys(bold.settings);
    await press(SAVES[1]!.press);
    await until(() => said().includes("Not saved: the server left out "), "which ones");
    for (const label of ["stop loss at", "take profit at", "amount per buy", "max per AI trade", "max slippage", "max price impact"]) assert.ok(said().includes(`"${label}"`), label);
    assert.equal(chosen(), calm.name);
  });

  it("a coin's place in the basket: the coin is not called added, alone or with the others", async () => {
    for (const [left, words] of [[["basketSymbols"], 'Only part of that was saved: the server left out "basket".'], [["customTokens", "basketSymbols"], 'Not saved: the server left out "custom tokens" and "basket".']] as const) {
      for (const at of [2, 3]) {
        unknown = [...left];
        await open(SAVES[at]!.draw, OWNER_A);
        await press(SAVES[at]!.press);
        await until(() => said().includes(words), "which one");
        assert.doesNotMatch(said(), SAVES[at]!.done);
        assert.ok(said().includes("Add COIN1"), "it can be asked for again");
      }
    }
  });

  it("the public book: the switch stays where it was", async () => {
    unknown = ["publicBook"];
    await open(SAVES[4]!.draw, OWNER_A);
    await press("Publish");
    await until(() => /This server can't publish a book yet, so nothing changed\./.test(said()), "why");
    assert.equal(ui.container.querySelector("button")?.textContent, "Publish");
  });

  it("Telegram's switch: it is said, and it can be pressed again", async () => {
    unknown = ["telegramEnabled"];
    await open(SAVES[5]!.draw, OWNER_A);
    await press("Turn on Telegram");
    await until(() => said().includes('Not saved: the server left out "Telegram".'), "which one");
    assert.doesNotMatch(said(), SAVES[5]!.done);
    assert.equal(ui.container.querySelector("button")?.disabled, false);
  });
});

describe("a change asked for in the owner's own words", () => {
  const dials = Object.keys(calm.settings), approve = `Approve all ${dials.length}`;
  let readAgain: number;
  /** The box as the settings page draws it, for the login its values were read for; "be more careful" is written in it and the changes are on the table. */
  async function ask(owner: string | null) {
    readAgain = 0;
    await open((of) => h(SettingsProposal, { values: {}, defaults: {}, owner: of, symbols: [], hosted: of !== null, onApplied() { readAgain++; } }), owner);
    await press("be more careful");
    await press("Show me the changes");
  }

  it("and approved in a tab that shows another login is not saved, and says so", async () => {
    await ask(OWNER_A);
    const was = [await stored(OWNER_A), await stored(OWNER_B)];
    signedIn = OWNER_B; // in the other tab
    await press(approve);
    await until(() => said().includes(OWNER_CHANGED_SETTING), "the refusal");
    assert.doesNotMatch(said(), /✓ Saved/);
    assert.deepEqual([await stored(OWNER_A), await stored(OWNER_B)], was);
    assert.equal(readAgain, 0);
  });

  it("names what the server left out, beside what it took", async () => {
    unknown = ["slippageBps"];
    await ask(OWNER_A);
    await press(approve);
    await until(() => said().includes('Only part of that was saved: the server left out "max slippage".'), "which one");
    const list = /✓ Saved — (.*)\. It takes effect/.exec(said())?.[1] ?? "";
    assert.ok(list.includes("stop loss at") && !list.includes("max slippage"), list);
    assert.equal(readAgain, 1, "what it took is read again");
    // Asked for again, that sentence is gone.
    await press("Show me the changes");
    assert.equal(said().includes("the server left out"), false);
  });

  it("and left out as a whole is a refusal: the changes stay, and can be approved again", async () => {
    unknown = dials;
    await ask(OWNER_A);
    await press(approve);
    await until(() => said().includes("Not saved: the server left out "), "which ones");
    assert.doesNotMatch(said(), /✓ Saved/);
    assert.equal(readAgain, 0);
    unknown = [];
    await press(approve);
    await until(() => /✓ Saved/.test(said()), "the save");
    assert.equal(said().includes("the server left out"), false);
    for (const [key, value] of Object.entries(calm.settings)) assert.deepEqual((await stored(OWNER_A))[key], value, key);
  });

  it("names nobody on somebody's own machine", async () => {
    install.hosted(false); signedIn = null;
    await ask(null);
    await press(approve);
    await until(() => /✓ Saved/.test(said()), "the save");
    assert.deepEqual(saves().map((s) => s.body), [calm.settings]);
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
    await open(SAVES[2]!.draw, null);
    assert.equal(said(), "");
    assert.deepEqual(sent, []);
  });
});
