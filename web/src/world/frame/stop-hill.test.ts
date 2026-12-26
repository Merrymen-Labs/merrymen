/**
 * THE STOP HILL, DRAWN AND PRESSED, with the real rope and the real stop of
 * everything behind it: what stands on it while a permission is being changed,
 * what a finger that was on its way can do there, and that everything of a
 * login is stopped by a second question and never by one touch.
 */
import "../kit/test-window";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { act, createElement as h, type ReactNode } from "react";
import type { AccountState } from "@/terminal/account-state";
import { json, testDom } from "@/terminal/test-dom";
import { key, pointer, tap } from "../kit/test-hand";
import { renewalBegins } from "../logic/renewal-on";
import { STOP } from "../logic/stop-words";
import { STOP_MARK, useStop, type Stop } from "../logic/useStop";
import { resetStopFenceForTest } from "../logic/useStopAll";
import { Speak } from "../words";
import { Framed, OwnerIs } from "./frame";
import { NowIs } from "./now";
import { StopHill } from "./stop-hill";

const ME = `0x${"a1".repeat(20)}`, THEM = `0x${"b2".repeat(20)}`, ACCOUNT = `0x${"c3".repeat(20)}`, KEY = `0x${"e5".repeat(20)}`, NEW_KEY = `0x${"f6".repeat(20)}`, START = 1_798_200_000_000;
const EVERYTHING = STOP.allMeans;
const live = (session = KEY, address: string | null = ME, hosted = true) => ({ session: { hosted, address }, status: { exists: true, ...(hosted ? { tenant: address } : {}), grant: { smartAccount: ACCOUNT, chainId: 4663, sessionKeyAddress: session, caps: { perTradeUsdg: 10, dailyUsdg: 50 } } } }) as unknown as AccountState;
const none = (address: string | null = ME, hosted = true) => ({ session: { hosted, address }, status: { exists: false, ...(hosted ? { tenant: address } : {}) } }) as unknown as AccountState;

let ui: ReturnType<typeof testDom>, rope: Stop, server: AccountState | null, sent: Record<string, unknown>[], refreshed: number, answer: () => Response | Promise<Response>;
let working = "live";
const realFetch = globalThis.fetch, refreshAccount = () => { refreshed++; };
/** What this site has at all. */
type Site = { solana?: boolean; perps?: boolean };

beforeEach(() => {
  ui = testDom(); mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: START }); resetStopFenceForTest();
  server = live(); sent = []; refreshed = 0; answer = () => json({ ok: true, replacement: true, state: "stopped" });
  const ink = new Proxy({} as Record<PropertyKey, unknown>, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { t[k] = v; return true; } });
  Object.defineProperty(ui.dom.window.HTMLCanvasElement.prototype, "getContext", { configurable: true, value: () => ink });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "DELETE") { sent.push(JSON.parse(String(init.body)) as Record<string, unknown>); return answer(); }
    return server ? json(String(input) === "/api/auth/session" ? server.session : server.status) : json({ error: "down" }, 503);
  }) as typeof fetch;
});
afterEach(async () => { await ui.close(); mock.timers.reset(); globalThis.fetch = realFetch; });

function House({ account }: { account: AccountState | null }) {
  rope = useStop({ account, refreshAccount });
  const shell = { account, accountFailed: account === null, autonomy: { state: working }, mine: account?.status.exists ? { name: "Robin" } : null, stoppedAgent: null, refreshAccount };
  return h(OwnerIs, { shell: shell as never, children: h(NowIs, { value: { stop: rope } as never }, h(StopHill)) });
}
const page = (account: AccountState | null, { solana = false, perps = false }: Site = {}): ReactNode => h(Speak, { tongue: null, children: h(Framed, { solana, perps, children: h(House, { account: account && structuredClone(account) }) }) });
const settle = () => act(async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); });
const show = async (account: AccountState | null, site: Site = {}) => { await ui.render(page(account, site)); await settle(); };
const pass = async (ms: number) => { await act(async () => { mock.timers.tick(ms); }); await settle(); };
const touch = async (what: () => void) => { await act(async () => { what(); }); await settle(); };
/** The permission page is at work until what this returns is called. */
const changing = async () => { let over!: () => void; await act(async () => { over = renewalBegins(); }); return () => touch(over); };

const hill = () => ui.container.querySelector<HTMLElement>(".fstop"), text = () => hill()?.querySelector(".fstop-in")?.textContent!.replace(/\s+/g, " ") ?? "", head = () => hill()?.querySelector("h2")?.textContent ?? "";
const board = () => hill()?.querySelector<HTMLElement>(".mw-stopnow") ?? null, deaf = () => board()?.getAttribute("aria-disabled") === "true";
const words = () => [...(hill()?.querySelectorAll("button, a") ?? [])].map((b) => b.textContent!.trim());
const word = (what: string) => { const el = [...(hill()?.querySelectorAll<HTMLElement>("button, a") ?? [])].find((b) => b.textContent!.trim() === what); assert.ok(el, `"${what}" is there; there are: ${words().join(" | ")}`); return el; };
const press = async (el: Element | null) => { assert.ok(el, "there is something to press"); await tap(ui.dom, el); await settle(); };
const ONE = (session = KEY) => ({ purpose: "permission-replacement", expectedTenant: ME, expectedAccount: ACCOUNT, expectedSession: session }), ALL = { purpose: "delete-agent", expectedTenant: ME };

describe("when nobody could read the account", () => {
  it("its page says so: no red board for one agent, everything of the login can be stopped, and it can be read again", async () => {
    server = null; ui.dom.window.history.replaceState(null, "", "/home#stop"); await show(null);
    assert.equal(head(), STOP.blind); assert.match(text(), /All of them can be stopped without it/); assert.equal(board(), null); assert.deepEqual(words(), [STOP.stopAll, STOP.again, STOP.allRight]);
    const before = refreshed; await press(word(STOP.again)); assert.equal(refreshed, before + 1); assert.deepEqual(sent, []);
  });
});

describe("selling first", () => {
  it("is offered only where a sale on a word is taken", async () => {
    for (const [state, there] of [["live", true], ["paper", true], ["idle", false], ["blocked", false], ["not-running", false], ["checking", false]] as const) {
      working = state; await show(live()); await touch(rope.start); assert.equal(words().includes(STOP.sellFirst), there, state); await press(word(STOP.keepGoing));
    }
    working = "live";
  });
});

describe("while a permission is being changed", () => {
  it("the touched rope says so: no red board, everything can be stopped all the same, and there is a quiet way back", async () => {
    await show(live()); const over = await changing();
    await touch(rope.start);
    assert.equal(head(), STOP.renewing); assert.equal(board(), null); assert.deepEqual(words(), [STOP.stopAll, STOP.allRight]); assert.doesNotMatch(text(), /only/, "nothing is stopped by this one, so it says nothing about what it stops");
    await press(word(STOP.allRight)); assert.equal(hill(), null);
    await over(); await show(live(NEW_KEY)); await pass(60_000);
    assert.equal(hill(), null, "put away is put away"); assert.deepEqual(sent, []);
  });

  it("when that is through it is the question by itself, and for a second and a half the red board hears nothing", async () => {
    await show(live()); const over = await changing(); await touch(rope.start);
    await over();
    assert.equal(head(), "Stop Robin?"); assert.match(text(), /I buy nothing and sell nothing after this/); assert.deepEqual(words(), [STOP.now, STOP.keepGoing, STOP.sellFirst]);
    assert.ok(deaf()); await press(board()); await pass(1_400); await press(board()); assert.deepEqual(sent, []);
    // A finger that came down too early says nothing when it is lifted either.
    await pointer(ui.dom, board()!, "pointerdown"); await pass(100); assert.equal(deaf(), false);
    await pointer(ui.dom, board()!, "pointerup"); await pointer(ui.dom, board()!, "click"); await settle(); assert.deepEqual([sent, rope.phase], [[], "idle"]);
    await press(board()); assert.deepEqual([sent, rope.phase], [[ONE()], "accepted"]);
  });

  it("the old permission is gone and the new one is not read yet: it goes on saying so, and then asks about the new one", async () => {
    await show(live()); const over = await changing(); await touch(rope.start);
    await show(none()); assert.equal(head(), STOP.renewing);
    await over(); assert.equal(head(), STOP.renewing); assert.equal(board(), null);
    server = live(NEW_KEY); await show(server); assert.equal(head(), "Stop Robin?"); assert.ok(deaf());
    await pass(1_500); await press(board()); assert.deepEqual(sent, [ONE(NEW_KEY)]);
  });

  it("nothing is live after it: the hill goes, and does not come back with the next permission", async () => {
    await show(live()); const over = await changing(); await touch(rope.start); await over();
    await show(none()); assert.equal(hill(), null); await show(live(NEW_KEY)); assert.equal(hill(), null);
  });

  it("opened by its address, also while there is nothing to stop for a moment; the way back leaves the address", async () => {
    ui.dom.window.history.replaceState(null, "", "/home#stop");
    const over = await changing(); await show(none()); assert.equal(head(), STOP.renewing); assert.equal(board(), null);
    await press(word(STOP.allRight)); assert.equal(hill(), null); assert.equal(ui.dom.window.location.hash, ""); await over();
  });

  it("an earlier stop nobody answered for: that stays said, and Try again comes when it can be heard", async () => {
    localStorage.setItem(STOP_MARK, JSON.stringify({ account: ACCOUNT, session: KEY, chainId: 4663, at: START - 86_400_000, login: ME }));
    await show(live()); assert.equal(head(), STOP.unknown); assert.deepEqual(words(), [STOP.again, STOP.keepGoing]); assert.equal(deaf(), false);
    await key(ui.dom, ui.dom.window.document.body, "keydown", "Escape"); assert.equal(hill(), null);
    const over = await changing(); assert.equal(hill(), null, "what was put away stays away"); await touch(rope.start);
    assert.equal(head(), STOP.unknown); assert.match(text(), /being changed right now/); assert.equal(board(), null); assert.deepEqual(words(), [STOP.stopAll, STOP.allRight]);
    // The other question, not taken, leads back to this one: it still has no answer.
    await press(word(STOP.stopAll)); assert.equal(head(), STOP.allAsk); await press(word(STOP.keepGoing)); assert.equal(head(), STOP.unknown); assert.ok(localStorage.getItem(STOP_MARK));
    await over(); assert.deepEqual(words(), [STOP.again, STOP.keepGoing]); assert.ok(deaf()); await pass(1_500); await press(board()); assert.deepEqual(sent, [ONE()]);
  });

  it("a count that is running is drawn as ever", async () => {
    await show(live()); await touch(rope.start); const over = await changing();
    assert.match(head(), /^Stopping Robin in 5\.$/); assert.equal(deaf(), false); await press(board()); assert.deepEqual(sent, [ONE()]); await over();
  });

  it("it is said aloud, once for each thing it says", async () => {
    const aloud = () => ui.container.querySelector("p.mw-sr[role=status]")!.textContent; await show(live()); const over = await changing(); await touch(rope.start); await pass(100);
    assert.equal(aloud(), STOP.renewing); await over(); await pass(100); assert.equal(aloud(), `Stop Robin? ${STOP.what}`);
  });
});

describe("everything of this login", () => {
  /** The rope, then the word for all of them, then long enough to read it. */
  const second = async (site: Site = { perps: true }, account: AccountState | null = live()) => { await show(account, site); await touch(rope.start); await press(word(STOP.stopAll)); };
  const all = (sentence = { ok: true } as object, status = 200) => { answer = () => json(sentence, status); };

  it("beside Perps, or Solana alone, the count says what it stops and offers the rest; where there is neither it doesn't", async () => {
    for (const site of [{ perps: true }, { solana: true }, { perps: true, solana: true }]) {
      await ui.remount(page(live(), site)); await touch(rope.start); assert.match(text(), /This stops Robin only\. Stop all of mine$/); await touch(rope.keepGoing);
    }
    await ui.remount(page(live())); await touch(rope.start); assert.doesNotMatch(text(), /only/); assert.ok(!words().includes(STOP.stopAll));
  });

  it("the word ends the count and sends nothing; what ends, what is lost and whose it is stand there whole, above a board that is deaf at first", async () => {
    await second({ solana: true });
    assert.deepEqual([rope.phase, sent], ["idle", []]); assert.equal(head(), STOP.allAsk); assert.ok(text().includes(EVERYTHING)); assert.ok(text().includes(ME)); assert.deepEqual(words(), [STOP.allNow, STOP.keepGoing]);
    // The second half of a double tap lands where the board has just come up.
    assert.ok(deaf()); await press(board()); await pass(1_400); assert.ok(deaf()); await pass(60_000); assert.deepEqual(sent, [], "and it never goes by itself");
  });

  it("the second press sends it once, for that login; the service's answer stands there until it is read", async () => {
    let yes!: (r: Response) => void; answer = () => new Promise((r) => { yes = r; });
    await second(); await pass(1_500); const it = board()!; await press(it); assert.equal(head(), STOP.sending); assert.deepEqual(words(), []);
    await tap(ui.dom, it); await key(ui.dom, ui.dom.window.document.body, "keydown", "Escape"); assert.equal(head(), STOP.sending, "nothing closes it while it is on its way"); assert.deepEqual(sent, [ALL]);
    await touch(() => yes(json({ ok: true })));
    assert.equal(head(), "Stop request accepted for Spot, Perps and Solana. Existing assets remain in their accounts."); assert.deepEqual([words(), refreshed], [[STOP.allRight], 1]);
    await show(none(), { perps: true }); await pass(60_000); assert.match(head(), /^Stop request accepted/);
    await press(word(STOP.allRight)); assert.equal(hill(), null); assert.equal(sent.length, 1);
  });

  it("Keep going, and Escape, send nothing, and the hill is gone", async () => {
    for (const no of [() => press(word(STOP.keepGoing)), async () => { await key(ui.dom, ui.dom.window.document.body, "keydown", "Escape"); }]) { await second(); await no(); assert.equal(hill(), null); await pass(60_000); }
    assert.deepEqual([sent, rope.phase], [[], "idle"]);
  });

  it("an answer that got lost, or a refusal: said in full, and it can be asked again, with the whole question before it", async () => {
    for (const [no, says] of [[() => { throw new Error("offline"); }, /^The stop response was not received, so it is not known whether it reached the server\./], [() => json({ error: "Perps could not be stopped. Spot and Solana were stopped." }, 502), /^Perps could not be stopped\. Spot and Solana were stopped\.$/]] as const) {
      answer = no; sent = []; await second(); await pass(1_500); await press(board()); assert.match(head(), says); assert.deepEqual(words(), [STOP.stopAll, STOP.allRight]);
      all(); await press(word(STOP.stopAll)); assert.ok(text().includes(EVERYTHING)); assert.ok(deaf()); await pass(1_500); await press(board()); assert.match(head(), /^Stop request accepted/); assert.equal(sent.length, 2);
      await press(word(STOP.allRight));
    }
  });

  it("while a permission is being changed it works too, and on a site that has nothing else", async () => {
    all(); await show(live()); const over = await changing(); await touch(rope.start); await press(word(STOP.stopAll)); assert.equal(head(), STOP.allAsk); await pass(1_500); await press(board()); assert.deepEqual(sent, [ALL]); await over();
    assert.match(head(), /^Stop request accepted/, "the change that ends meanwhile takes no answer away");
  });

  it("the account could not be read: it asks who is signed in by itself, and says so while it does not know", async () => {
    all(); server = null; localStorage.setItem("merrymen.grant.v1", JSON.stringify({ smartAccount: ACCOUNT, chainId: 4663, sessionKeyAddress: KEY, owner: ME, serialized: "x" }));
    await show(null, { perps: true }); await touch(rope.start); await press(word(STOP.stopAll)); assert.equal(head(), STOP.allFailed); assert.equal(board(), null); assert.deepEqual(words(), [STOP.allCheck, STOP.keepGoing]);
    server = live(); await press(word(STOP.allCheck)); assert.equal(head(), STOP.allAsk); assert.equal(board(), null, "it never opens the question by itself"); await press(word(STOP.stopAll)); await pass(1_500); await press(board()); assert.deepEqual(sent, [ALL]);
  });

  it("nobody is signed in: there is nothing to send from here", async () => {
    server = none(null); localStorage.setItem("merrymen.grant.v1", JSON.stringify({ smartAccount: ACCOUNT, chainId: 4663, sessionKeyAddress: KEY, owner: ME, serialized: "x" }));
    await show(null, { perps: true }); await touch(rope.start); await press(word(STOP.stopAll)); assert.equal(head(), STOP.allOut); assert.deepEqual(words(), [STOP.allRight]);
  });

  it("somebody else signs in while the question stands: it is closed, and a press is about the new login only after its own question", async () => {
    all(); await second(); await show(live(KEY, THEM), { perps: true }); assert.equal(board(), null); assert.equal(head(), STOP.allAsk); assert.ok(!text().includes(ME));
    await press(word(STOP.stopAll)); assert.ok(text().includes(THEM)); await pass(1_500); await press(board()); assert.deepEqual(sent, [{ ...ALL, expectedTenant: THEM }]);
  });

  it("the rope touched while it stands: the count takes its place. What is on its way stays until it is answered", async () => {
    await second(); await touch(rope.start); assert.match(head(), /^Stopping Robin in 5\.$/); await touch(rope.keepGoing); assert.equal(hill(), null, "and the other question does not come back");
    let yes!: (r: Response) => void; answer = () => new Promise((r) => { yes = r; });
    await second(); await pass(1_500); await press(board()); await touch(rope.start); assert.equal(head(), STOP.sending); await touch(() => yes(json({ ok: true }))); assert.match(head(), /^Stop request accepted/);
  });

  it("an install of one's own names no login, and says what it is about", async () => {
    all(); await second({ perps: true }, live(KEY, null, false)); assert.equal(head(), STOP.allAskHere); assert.ok(text().includes(STOP.allMeansHere)); assert.doesNotMatch(text(), /Signed in as/); await pass(1_500); await press(board()); assert.deepEqual(sent, [{ purpose: "delete-agent" }]);
  });

  it("whoever comes with a keyboard is led to the question, and back to where they were", async () => {
    await show(live(), { perps: true }); const before = ui.dom.window.document.body.appendChild(ui.dom.window.document.createElement("button")); before.focus();
    await touch(rope.start); await press(word(STOP.stopAll)); const at = ui.dom.window.document.activeElement!; assert.ok(at.contains(board())); assert.equal(ui.dom.window.document.getElementById(at.getAttribute("aria-describedby")!)!.textContent, EVERYTHING);
    await press(word(STOP.keepGoing)); assert.equal(ui.dom.window.document.activeElement, before);
  });
});
