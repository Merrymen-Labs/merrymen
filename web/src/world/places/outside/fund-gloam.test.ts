/**
 * PAYING AN AGENT FROM A PRIVATE BALANCE IN GLOAM, on both pages that offer it: Money, and the one that shows the deposit
 * address to somebody who came from another app. It is a second way to the same address, on another company's page. So what
 * it hides and what it does not stands there whole; the address goes into the clipboard, or it is shown in full to be copied
 * by hand; and nothing is opened that somebody did not open.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import "../../kit/test-window";
import "../money/stand-in-privy";
import React, { act } from "react";
import { GLOAM_PAY_URL, gloamFundingEnabled, gloamFundingLink } from "@/lib/gloam-funding";
import { CATALOGUES } from "@/lib/messages";
import { EN } from "@/lib/messages/en";
import type { AccountState } from "@/terminal/account-state";
import { deferred, testDom } from "@/terminal/test-dom";
import { deafnessForTest } from "../../kit/calm";
import { GLOAM } from "../../words-gloam";
import { GRANT, open } from "../money/stand-in";
import { Fund } from "./Fund";

const ADDRESS = "0x1111111111111111111111111111111111111111", NEXT_ADDRESS = "0x2222222222222222222222222222222222222222";
const HELD = { tradingPaused: true, state: "checking", history: "available", memory: "preserved", lastVerifiedHeartbeatAt: null };
type Account = { agent: string; chainId?: number; recovery?: typeof HELD | null };
interface Page { container: Element; become(a: Account): Promise<void>; close(): Promise<void> }

/** Each drawn whole over the same account, and opened where this way stands. */
const PAGES: Record<string, (a: Account) => Promise<Page>> = {
  "on Money": async (first) => {
    const standing = ({ agent, chainId = 4663, recovery = null }: Account) => ({ recovery, status: { recovery, grant: { ...GRANT, smartAccount: agent, chainId } } });
    const p = await open("/deposit#usdg", standing(first)), look = async () => { if (p.find("Send it anyway")) await p.tap("Send it anyway"); const fold = p.find(GLOAM.title); if (fold?.getAttribute("aria-expanded") === "false") await p.tap(GLOAM.title); };
    await look(); return { container: p.container, become: async (a) => { await p.become(standing(a)); await look(); }, close: p.done };
  },
  "beside the deposit address": async (first) => {
    const ui = testDom(); deafnessForTest(0); Object.defineProperty(globalThis, "sessionStorage", { configurable: true, writable: true, value: ui.dom.window.sessionStorage });
    const become = ({ agent, chainId = 4663, recovery = null }: Account) => ui.render(React.createElement(Fund, { account: { session: { hosted: true, address: null }, status: { exists: true, recovery, balances: null, grant: { ...GRANT, smartAccount: agent, chainId } } } as unknown as AccountState }));
    await become(first); return { container: ui.container, become, close: async () => { await ui.close(); Reflect.deleteProperty(globalThis, "sessionStorage"); deafnessForTest(1); } };
  },
};

const originalFlag = process.env.NEXT_PUBLIC_GLOAM_FUNDING_ENABLED;
const flag = (value: string | undefined) => { if (value === undefined) delete process.env.NEXT_PUBLIC_GLOAM_FUNDING_ENABLED; else process.env.NEXT_PUBLIC_GLOAM_FUNDING_ENABLED = value; };
const clipboard = (writeText?: (value: string) => Promise<void>) => Object.defineProperty(navigator, "clipboard", {
  configurable: true, value: writeText ? { writeText } : undefined,
});

describe("where it is offered at all", () => {
  afterEach(() => flag(originalFlag));
  it("needs the deployment's own yes, and nothing else counts as one", () => {
    for (const value of [undefined, "", "0", "true", "yes"]) { flag(value); assert.equal(gloamFundingEnabled(), false, String(value)); }
    flag("1"); assert.equal(gloamFundingEnabled(), true);
  });
  it("leads only to Robinhood Chain's mainnet", () => {
    assert.equal(gloamFundingLink(4663), GLOAM_PAY_URL);
    for (const chainId of [46630, 1, 8453, 0]) assert.equal(gloamFundingLink(chainId), null);
  });
});

for (const [where, draw] of Object.entries(PAGES)) describe(where, () => {
  let page: Page, navigations: number;
  const link = () => Array.from(page.container.querySelectorAll("a")).find((a) => a.href.includes("gloam.trade")) ?? null;
  const button = (words: string) => Array.from(page.container.querySelectorAll("button")).find((b) => b.textContent?.trim() === words) ?? null;
  const press = async (words: string) => { const b = button(words); assert.ok(b, `nothing to press called ${words}`); await act(async () => { b.click(); }); };
  /** What is said aloud about the copying, and what went wrong with it. */
  const said = () => Array.from(page.container.querySelectorAll('[role="status"]')).map((e) => e.textContent).filter((t) => t === GLOAM.copied);
  const alarm = () => Array.from(page.container.querySelectorAll('[role="alert"]')).find((e) => e.textContent?.includes(GLOAM.copyFailed)) ?? null;
  const hasNothing = (why: string) => { const text = page.container.textContent!; assert.doesNotMatch(text, /gloam/i, why); assert.equal(link(), null, why); };
  const start = async (a: Account = { agent: ADDRESS }) => {
    page = await draw(a); navigations = 0;
    // Observe attempted link navigation without opening an external service.
    page.container.addEventListener("click", (event) => { if ((event.target as Element).closest("a")) { navigations++; event.preventDefault(); } });
  };
  beforeEach(() => flag("1"));
  afterEach(async () => { await page.close(); flag(originalFlag); });

  it("stands there with the deployment's yes, and not without it", async () => {
    await start(); assert.ok(link(), "offered");
    await page.close(); flag("true"); await start(); hasNothing("another value is no yes");
    await page.close(); flag(undefined); await start(); hasNothing("nothing said is no yes");
  });
  it("is not offered on the test network", async () => { await start({ agent: ADDRESS, chainId: 46630 }); hasNothing("what is sent there would not reach this agent"); });
  it("is not offered while the account's books are being checked", async () => { await start({ agent: ADDRESS, recovery: HELD }); assert.match(page.container.textContent!.replace(/\s/g, ""), new RegExp(ADDRESS), "the address itself is there"); hasNothing("trading is paused"); });

  it("opens a generic Pay page without passing the agent or the page it was opened from", async () => {
    await start(); const url = new URL(link()!.href);
    assert.equal(url.origin, "https://gloam.trade"); assert.deepEqual([...url.searchParams.entries()].sort(), [["mode", "pay"], ["tab", "move"]]); assert.equal(url.hash, "");
    assert.equal(link()!.target, "_blank"); assert.ok(link()!.relList.contains("noreferrer"), "which keeps back the opener too");
  });

  it("copies the exact address, says so, and waits for somebody to open Gloam", async () => {
    const writes: string[] = []; await start(); clipboard(async (value) => { writes.push(value); });
    await press(GLOAM.copy); assert.deepEqual(writes, [ADDRESS]); assert.deepEqual(said(), [GLOAM.copied]); assert.equal(alarm(), null); assert.equal(navigations, 0);
    await act(async () => { link()!.click(); }); assert.equal(navigations, 1); assert.deepEqual(writes, [ADDRESS], "opening does not race a second clipboard write");
  });
  it("where copying was refused it says so, shows the whole address to copy by hand, and opens nothing", async () => {
    await start(); clipboard(async () => { throw new Error("Permission denied"); });
    await press(GLOAM.copy); assert.ok(alarm()); assert.ok(Array.from(alarm()!.querySelectorAll("p")).some((p) => p.textContent === ADDRESS), "alone in its line, whole"); assert.deepEqual(said(), []); assert.equal(navigations, 0);
  });
  it("and the same in a browser without a clipboard", async () => { await start(); clipboard(); await press(GLOAM.copy); assert.ok(alarm()!.textContent!.includes(ADDRESS)); assert.deepEqual(said(), []); assert.equal(navigations, 0); });
  it("never calls another account copied when an old copy finishes", async () => {
    const pending = deferred<void>(), writes: string[] = []; await start(); clipboard(() => pending.promise);
    await press(GLOAM.copy); assert.equal(button(GLOAM.copying)!.getAttribute("aria-busy"), "true");
    await page.become({ agent: NEXT_ADDRESS }); await act(async () => pending.resolve());
    assert.deepEqual(said(), []); assert.notEqual(button(GLOAM.copy)!.getAttribute("aria-busy"), "true");
    clipboard(async (value) => { writes.push(value); }); await press(GLOAM.copy); assert.deepEqual(writes, [NEXT_ADDRESS]); assert.equal(navigations, 0);
  });

  it("shows relay conditions, public-chain limits, beta fees and recipient checks together", async () => {
    await start(); const text = page.container.textContent!;
    assert.match(text, /Hide my wallet enabled and its relay available/);
    assert.match(text, /owning wallet, balance and trades remain visible on chain/);
    assert.match(text, /amounts and times, which can still link them/);
    assert.match(text, /This funding route does not make the agent private/);
    assert.match(text, /Gloam is in beta/);
    assert.match(text, /Review its fees/);
    assert.match(text, /credits only the USDG that arrives/);
    assert.match(text, /Check the full recipient address before confirming/);
    assert.match(text, /Robinhood Chain mainnet and USDG/);
    assert.match(text, /USDG sent on another network does not fund this agent/);
    for (const k of ["title", "body", "public", "beta", "steps", "unchanged"] as const) assert.ok(text.includes(GLOAM[k]), k);
  });
});

describe("its words", () => {
  it("are the same on a phone, whose app is made from the old catalogue", () => {
    assert.deepEqual(Object.keys(GLOAM).map((k) => `fund.gloam.${k}`).sort(), Object.keys(EN).filter((k) => k.startsWith("fund.gloam.")).sort());
    for (const [k, words] of Object.entries(GLOAM)) assert.equal(words, EN[`fund.gloam.${k}` as keyof typeof EN], k);
  });
  it("keeps fund.* English there until the whole funding screen is translated", () => {
    for (const [tag, table] of Object.entries(CATALOGUES)) assert.deepEqual(Object.keys(table ?? {}).filter((key) => key.startsWith("fund.")), [], tag);
  });
});
