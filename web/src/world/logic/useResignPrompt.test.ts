/**
 * The question after an update, pressed through the old drawing: asked once for
 * each login, never forgotten, and it signs nothing itself. Who is asked at all
 * is held next door, in terminal/resign-prompt-state.test.ts.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createElement } from "react";
import { WALL_CHANGED_AT } from "@merrymen/core";
import { ResignPrompt } from "@/terminal/ResignPrompt";
import { testDom } from "@/terminal/test-dom";

const MINE = "0xAAAA000000000000000000000000000000000001";
const THEIRS = "0xBBBB000000000000000000000000000000000002";
const OLD = WALL_CHANGED_AT - 86_400;
const HREF = "https://app.example.test/#resign";
const mark = (tenant: string) => `merrymen.resign.wall.v${WALL_CHANGED_AT}:${tenant.toLowerCase()}`;
/** A permission whose owner key is saved in this browser, and one whose owner is a sign-in. */
const KEY_OWNED = { smartAccount: "0x1111111111111111111111111111111111111111", chainId: 4663, demoOwnerPrivateKey: "test-key-not-real" };
const SIGN_IN_OWNED = { smartAccount: KEY_OWNED.smartAccount, chainId: 4663, binding: { version: "privy-did-owner-v1" } };

let ui: ReturnType<typeof testDom>;
let requests: number;
const realFetch = globalThis.fetch;

beforeEach(() => {
  ui = testDom();
  requests = 0;
  globalThis.fetch = (async () => { requests++; throw new Error("the question asks no server"); }) as typeof fetch;
  // jsdom draws <dialog> but cannot open one.
  Object.assign(ui.dom.window.HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); },
    close(this: HTMLDialogElement) { this.removeAttribute("open"); },
  });
});
afterEach(async () => {
  await ui.close();
  globalThis.fetch = realFetch;
});

type Props = Parameters<typeof ResignPrompt>[0];
const view = (over: Partial<Props> = {}) => createElement(ResignPrompt, { exists: true, grantedAt: OLD, tenant: MINE, href: HREF, ...over });
const save = (grant: object) => ui.dom.window.localStorage.setItem("merrymen.grant.v1", JSON.stringify(grant));
const asking = () => ui.container.querySelector("dialog")?.hasAttribute("open") ?? false;
const strip = () => Boolean(ui.container.querySelector("aside.resign-strip"));

describe("a permission signed before the last update", () => {
  it("is asked about once, and a quiet line stays, also after a reload", async () => {
    save(KEY_OWNED);
    await ui.render(view());
    assert.equal(asking(), true);
    assert.equal(strip(), false);
    assert.match(ui.container.textContent!, /first revokes the old permissions on-chain, which requires network fees/, "what it costs, before they go");
    await ui.click("Not now");
    assert.equal(asking(), false);
    assert.equal(strip(), true);
    assert.equal(ui.dom.window.localStorage.getItem(mark(MINE)), "yes");
    await ui.remount(view());
    assert.equal(asking(), false, "never twice for one update");
    assert.equal(strip(), true, "and never forgotten");
  });

  it("one login's answer is not another's", async () => {
    save(KEY_OWNED);
    await ui.render(view());
    await ui.click("Not now");
    await ui.remount(view({ tenant: THEIRS }));
    assert.equal(asking(), true);
  });

  it("goes to the one place that signs, and asks nobody anything on the way", async () => {
    save(KEY_OWNED);
    await ui.render(view());
    await ui.click("Re-sign my permission →");
    assert.equal(ui.dom.window.location.href, HREF);
    assert.equal(requests, 0);
    assert.equal(ui.dom.window.localStorage.getItem(mark(MINE)), null, "leaving for it is not an answer to the question");
  });

  it("asks again rather than keep quiet when this browser cannot say whether it asked", async () => {
    save(KEY_OWNED);
    const real = ui.dom.window.localStorage;
    Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: {
      getItem: (key: string) => { if (key.startsWith("merrymen.resign.")) throw new Error("blocked"); return real.getItem(key); },
      setItem: () => { throw new Error("blocked"); },
    } });
    await ui.render(view());
    assert.equal(asking(), true);
    await ui.click("Not now");
    assert.equal(asking(), false, "and can still be closed");
    assert.equal(strip(), true);
  });

  it("falls silent the moment the permission is new", async () => {
    save(KEY_OWNED);
    await ui.render(view());
    assert.equal(asking(), true);
    await ui.render(view({ grantedAt: WALL_CHANGED_AT + 1 }));
    assert.equal(ui.container.innerHTML, "");
  });
});

describe("who is left alone", () => {
  it("a browser that could not sign: no key here, or a sign-in that is not connected", async () => {
    await ui.render(view());
    assert.equal(ui.container.innerHTML, "");
    save(SIGN_IN_OWNED);
    await ui.remount(view());
    assert.equal(ui.container.innerHTML, "");
  });

  it("somebody without an agent, and somebody we have not read yet", async () => {
    save(KEY_OWNED);
    for (const over of [{ exists: false }, { exists: null }, { grantedAt: null }]) {
      await ui.remount(view(over));
      assert.equal(ui.container.innerHTML, "");
    }
  });
});
