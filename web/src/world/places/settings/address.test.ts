/**
 * AN ADDRESS LEADS TO ITS SETTING.
 *
 * The Telegram agent answers "turn on launchpad buying" with an Open Settings button to /settings#launchpad-buying, and a
 * strip led to /settings#telegram. Both controls once sat in groups that start closed, so the link reached a page that
 * seemed not to have the setting at all ("I don't see launchpad setting anywhere?"). Here the whole app is opened there
 * and walked through, with its own history. Which line each address means: reach.test.ts.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { act } from "react";
import { getSettingsStore } from "@merrymen/settings-store";
import { openTestInstall, OWNER_A, type TestInstall } from "@/lib/route-testing";
import { json, open } from "../../stand-in";

let install: TestInstall, route: { GET: (r: Request) => Promise<Response> }, p: Awaited<ReturnType<typeof open>>;
before(async () => { install = await openTestInstall(); route = await import("@/app/api/settings/route"); }); after(() => install.close());
beforeEach(() => getSettingsStore("spot").put(OWNER_A, { strategy: "even-keel" })); afterEach(() => p.done());

const BOT = { enabled: true, hasToken: true, connected: true, botUsername: "robin_bot", ownerId: 7, allowlist: [], linkCode: null, linkPending: false, botElsewhere: false, listening: null, tradingHeld: null };
const arrive = async (at: string) => { p = await open(at, { session: { hosted: true, address: OWNER_A }, answer: (url, init) => (url === "/api/telegram" ? json(BOT) : url === "/api/settings" && (init?.method ?? "GET") === "GET" ? route.GET(install.request(url, OWNER_A)) : null) }); };
/** The lines that lie open. */
const lies = () => [...p.container.querySelectorAll(".s-under")].map((e) => e.id.replace(/^s-/, ""));
const walk = async (way: "back" | "forward") => { await act(async () => { const heard = new Promise((ok) => p.dom.window.addEventListener("popstate", ok, { once: true })); p.dom.window.history[way](); await heard; }); await p.settle(); };
/** Presses the golden word of a line. */
const gold = async (id: string) => { await act(async () => { p.container.querySelector<HTMLElement>(`#s-${id}-l .s-line-t :is(a, button)`)!.click(); }); await p.settle(); };
const steps = () => p.dom.window.history.length;

describe("whoever comes by a link finds it open", () => {
  for (const [at, line, control] of [["launchpad-buying", "launches", /Buy brand new launches/], ["trading-basket", "basket", /Take out/], ["slip", "slip", /%/]] as const) it(`#${at}`, async () => {
    await arrive(`/settings#${at}`); assert.deepEqual(lies(), [line]); const under = p.container.querySelector(`#s-${line}`)!; assert.match([...under.querySelectorAll("button,a,input")].map((e) => `${e.textContent} ${e.getAttribute("aria-label") ?? ""}`).join(" "), control, "with the control itself, not only its name");
  });
  for (const [at, control] of [["trencher-mode", "Hunt with real money"], ["telegram", "The bot's token"], ["real-money", "Trade with real money"]] as const) it(`#${at}, whose control stands there without being opened`, async () => { await arrive(`/settings#${at}`); assert.ok(p.find(control) ?? [...p.container.querySelectorAll("label")].find((l) => l.textContent === control), p.text()); });
  it("from another page of the app, by a link of ours", async () => { await arrive("/home"); await p.go("/settings#launchpad-buying"); assert.deepEqual(lies(), ["launches"]); });
  it("without one nothing lies open", async () => { await arrive("/settings"); assert.deepEqual(lies(), []); });
  it("one that means nothing here, or cannot be read at all, opens the page as it is", async () => { for (const at of ["#no-such-setting", "#%E0%A4%A", "#constructor"]) { await arrive(`/settings${at}`); assert.deepEqual(lies(), [], at); assert.ok(p.find("Face"), "the page is there"); if (at !== "#constructor") await p.done(); } });
});

describe("walking through it", () => {
  it("a later link is followed on the open page, and the same one again opens it again after it was shut", async () => {
    await arrive("/settings"); await p.go("/settings#trading-basket"); assert.deepEqual(lies(), ["basket"]); await p.go("/settings#launchpad-buying"); assert.deepEqual(lies(), ["launches"]); await gold("launches"); assert.deepEqual(lies(), []); await p.go("/settings#launchpad-buying"); assert.deepEqual(lies(), ["launches"]);
  });
  it("Back and Forward open what lay open there", async () => { await arrive("/settings#trading-basket"); await p.go("/settings#launchpad-buying"); await walk("back"); assert.equal(p.at(), "/settings#trading-basket"); assert.deepEqual(lies(), ["basket"]); await walk("forward"); assert.equal(p.at(), "/settings#launchpad-buying"); assert.deepEqual(lies(), ["launches"]); });
  it("a golden word is one step, however many are opened after it: Back shuts them all, and does not leave Settings", async () => {
    await arrive("/settings#birds"); const from = steps(); for (const id of ["notify", "groups", "chatty"]) { await gold(id); assert.deepEqual(lies(), [id]); } assert.equal(steps(), from + 1); await walk("back"); assert.equal(p.at(), "/settings#birds"); assert.deepEqual(lies(), []);
  });
});

it("what was typed and is no setting goes along into the talk, so that nobody writes it twice", async () => {
  const asked = "why did you sell so early yesterday"; await arrive("/settings"); await p.write(/Find a setting|Find it/, asked); assert.ok(p.find("Ask me in words"), p.hill()); await p.tap("Ask me in words");
  assert.equal(p.at(), "/chat"); assert.ok([...p.container.querySelectorAll("textarea,input")].some((e) => (e as HTMLInputElement).value === asked), "the line of the talk holds it");
});
