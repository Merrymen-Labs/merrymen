/**
 * A PICTURE OF ONE SALE is the only thing in the app that carries an owner's dollars out of it. So it is made only where the
 * result is proven, asked for only by a press, kept in memory and never beside the wallet, handed on only once it has been
 * seen, and forgotten the moment its window closes. What goes wrong is said in the agent's own words, never in the server's.
 *
 * The whole app is open on the page of one sale; the server's answers are written down here.
 */
import { BOX, bought, FEED, json, ME, MIN, open, type Server } from "../../../stand-in";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act } from "react";
import { tap } from "../../../kit/test-hand";

const sale = (o: Record<string, unknown> = {}, id = 7) => bought(id, 12, 4 * MIN, "landed", { fill_side: "sell", symbol: "CASHCAT", fill_cash_usdg: 12.5, realized_pnl_usdg: 2.5, realized_vouched: true, reason: "Took the profit.", ...o });
const png = () => new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "content-type": "image/png" } });
const books = (...trades: Record<string, unknown>[]): Server => ({ feed: { ...FEED, trades } });
type Call = { url: string; init?: RequestInit };
type Page = Awaited<ReturnType<typeof open>>;
let p: Page | null, calls: Call[], made: Blob[], let_go: string[], printed: number, saved: { href: string; name: string }[], answer: (url: string, init?: RequestInit) => Response | Promise<Response>, slow: (() => void)[];
const real = { create: URL.createObjectURL, revoke: URL.revokeObjectURL, item: Object.getOwnPropertyDescriptor(globalThis, "ClipboardItem"), wait: globalThis.setTimeout };
beforeEach(() => {
  p = null; calls = []; made = []; let_go = []; printed = 0; saved = []; slow = []; answer = png;
  URL.createObjectURL = (b) => { made.push(b as Blob); return `blob:only-mine-${made.length}`; }; URL.revokeObjectURL = (u) => { let_go.push(u); };
  // The one long wait of twenty seconds is ended by hand; every other clock runs.
  globalThis.setTimeout = ((f: () => void, ms?: number, ...a: unknown[]) => (ms === 20_000 ? (slow.push(f), 0) : (real.wait as (...x: unknown[]) => unknown)(f, ms, ...a))) as typeof setTimeout;
});
afterEach(async () => { await p?.done(); globalThis.setTimeout = real.wait; URL.createObjectURL = real.create; URL.revokeObjectURL = real.revoke; if (real.item) Object.defineProperty(globalThis, "ClipboardItem", real.item); else Reflect.deleteProperty(globalThis, "ClipboardItem"); });

const sit = async (server: Server = books(sale()), at = "/home#trade-7") => (p = await open(at, { answer: (url, init) => { if (!url.startsWith("/api/pnl")) return null; calls.push({ url, init }); return answer(url, init) as Response; }, ...server }, { before: (w) => {
  const proto = (w as unknown as { HTMLDialogElement: { prototype: HTMLDialogElement } }).HTMLDialogElement.prototype;
  // jsdom has no windows of its own: open it, and put the keyboard on its first word as a browser does.
  proto.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); this.querySelector<HTMLElement>("button:not([disabled])")?.focus(); }; proto.close = function (this: HTMLDialogElement) { this.removeAttribute("open"); };
  (w as unknown as { print: () => void }).print = () => { printed++; };
  (w as unknown as { HTMLAnchorElement: { prototype: HTMLAnchorElement } }).HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) { saved.push({ href: this.href, name: this.download }); };
} }));
const box = () => document.querySelector("dialog"), picture = () => document.querySelector<HTMLImageElement>("dialog img"), words = () => (box()?.textContent ?? "").replace(/\s+/g, " ").trim(), said = () => box()?.querySelector('[role="status"].hl-pic-said')?.textContent ?? "", wrong = () => box()?.querySelector('[role="alert"], .mw-trouble')?.textContent ?? "";
const does = () => [...(box()?.querySelectorAll<HTMLElement>(".hl-pic-do button, .hl-pic-do a") ?? [])].map((b) => b.textContent!.trim()), word = (w: string) => [...(box()?.querySelectorAll<HTMLElement>("button, a") ?? [])].find((b) => b.textContent!.trim() === w);
const press = async (w: string) => { const b = word(w); assert.ok(b, `no "${w}" in: ${words()}`); await tap(p!.dom, b); await p!.settle(); };
const comes = async () => { assert.ok(picture(), words()); await act(async () => { picture()!.dispatchEvent(new p!.dom.window.Event("load")); }); };
const make = async () => { p!.find("Make a picture")?.focus(); await p!.tap("Make a picture"); };
/** What this browser can do: jsdom can neither share nor copy a picture. */
const can = (name: "share" | "canShare" | "clipboard", value: unknown) => Object.defineProperty(p!.dom.window.navigator, name, { configurable: true, value });
class Item { constructor(readonly items: Record<string, Blob>) {} }
const canCopy = (write: (i: Item[]) => Promise<void>, item: unknown = Item) => { Object.defineProperty(globalThis, "ClipboardItem", { configurable: true, writable: true, value: item }); can("clipboard", { write }); };
const kept = () => JSON.stringify([...Array(localStorage.length)].map((_, i) => localStorage.getItem(localStorage.key(i)!)));

describe("who may have a picture made", () => {
  it("only an owner, of a real sale whose result is proven, and nothing is asked for before the press", async () => {
    for (const o of [{ realized_vouched: false }, { realized_pnl_usdg: null }, { fill_cash_usdg: null }, { fill_cash_usdg: -1 }, { status: "paper" }, { status: "pending" }, { status: "refused" }, { status: "reverted" }, { fill_side: "buy" }, { symbol: null }]) { await p?.done(); await sit(books(sale(o))); assert.equal(p!.find("Make a picture"), null, JSON.stringify(o)); }
    await p?.done(); await sit(books(sale({ realized_pnl_usdg: -2.5 }))); assert.ok(p!.find("Make a picture"), "a loss as well as a gain"); assert.deepEqual(calls, []);
  });
  it("the public page of an agent offers none, not even its owner, and not even when the dollars are published", async () => {
    const sold = { id: "7", action: "sell", symbol: "CASHCAT", displayName: null, at: 1_800_000_000, paper: false, sizeUsdg: 12.5, realizedPnlUsdg: 2.5, realizedPnlBps: 2500 };
    const row = { slug: "robin", name: "Robin", handle: null, mode: "live", landed: 3, liveFills: 3, filledPaper: 0, pnlBps: 100, paperPnlBps: 0, curve: [], performance: null, how: null, beatAt: null, funded: true, contributionsEvidenced: true, publicBook: true, holdingsRead: true, holdings: [], growth: [], growthComplete: true, recentTrades: [sold], activityRead: true, topTrades: [sold], topTradesRead: true, theses: [], thesesRead: true };
    await sit({ ...books(sale()), answer: (url, init) => { if (url.startsWith("/api/pnl")) { calls.push({ url, init }); return png(); } return url === "/api/leaderboard" ? json({ source: "sqlite", agents: [row], retired: 0 }) : url.startsWith("/api/agents/") ? json(row) : null; } }, "/a/robin");
    assert.match(p!.hill(), /CASHCAT/); assert.equal(p!.find("Make a picture"), null); assert.deepEqual(calls, []);
  });
});

describe("the picture", () => {
  it("is asked for by its number in the books, for this owner alone, and is kept nowhere", async () => {
    await sit(books(sale({ symbol: "T3139F043B88", display_name: "Cash Cat / USDG" }))); const before = kept(); await make();
    assert.deepEqual(calls.map((c) => c.url), ["/api/pnl?trade=7"]); assert.equal(calls[0]!.init?.credentials, "same-origin"); assert.equal(calls[0]!.init?.cache, "no-store"); assert.equal(box()!.hasAttribute("open"), true); assert.match(words(), /If only a part was sold, it shows only that part\./); assert.equal(picture()!.getAttribute("src"), "blob:only-mine-1");
    // Nothing goes anywhere before it was seen.
    assert.deepEqual(does(), ["Close"]); await comes(); assert.deepEqual(does(), ["Save it", "Print it", "Close"]); assert.equal(picture()!.getAttribute("src"), "blob:only-mine-1");
    await press("Print it"); assert.equal(printed, 1); await press("Save it"); assert.equal(saved.length, 1); assert.equal(saved[0]!.href, "blob:only-mine-1"); assert.equal(saved[0]!.name, "CashCatUSDG-7-pnl.png"); assert.match(box()!.querySelector("h2")!.textContent!, /^A picture of the Cash Cat/, "a person's name for it, never the shorthand of its address"); assert.match(p!.hill(), /^Sold \$12\.50 of Cash Cat/); assert.doesNotMatch(p!.text(), /T3139F043B88/); assert.equal(calls.length, 1); assert.equal(kept(), before);
  });
  it("is shared only where this browser can share this very picture; whoever puts the sheet away has done nothing wrong", async () => {
    await sit(); const shared: ShareData[] = [], asked: ShareData[] = []; let ends = async () => {};
    can("share", (d: ShareData) => { shared.push(d); return ends(); }); can("canShare", (d: ShareData) => { asked.push(d); return false; }); await make(); await comes(); assert.equal(asked.at(-1)?.files?.[0]?.type, "image/png"); assert.equal(word("Share it"), undefined, "one that shares only links gets no dead word"); await press("Close");
    can("canShare", () => { throw new TypeError("no files"); }); await make(); await comes(); assert.equal(word("Share it"), undefined); await press("Close");
    can("canShare", (d: ShareData) => d.files?.length === 1 && d.files[0]!.type === "image/png"); await make(); assert.equal(word("Share it"), undefined, "not before it was seen"); await comes(); const n = calls.length; await press("Share it");
    const file = shared[0]!.files![0]!; assert.deepEqual([file.name, file.type, [...new Uint8Array(await file.arrayBuffer())]], ["CASHCAT-7-pnl.png", "image/png", [137, 80, 78, 71]]); assert.equal(calls.length, n, "no second picture is made"); assert.equal(said(), "");
    ends = async () => { throw new DOMException("Share canceled", "AbortError"); }; await press("Share it"); assert.equal(said(), "");
    ends = async () => { throw new DOMException("Permission denied by the platform", "NotAllowedError"); }; await press("Share it"); assert.equal(said(), "That didn't go out. Save it and send it from there."); assert.doesNotMatch(words(), /Permission denied/); assert.ok(word("Save it"));
  });
  it("inside our phone app it goes out by the phone's own sheet, and what that didn't take is said", async () => {
    await sit(); const asked: Record<string, unknown>[] = [], w = p!.dom.window, had = Object.getOwnPropertyDescriptor(globalThis, "FileReader"); let ok = true;
    Object.defineProperty(w.navigator, "userAgent", { configurable: true, value: "x MerrymenShell/1 (ios; 1.0.0)" }); (w as unknown as Record<string, unknown>).webkit = { messageHandlers: { merrymenShell: { postMessage: async (t: string) => { const q = JSON.parse(t) as Record<string, unknown>; if (q.ask === "share") asked.push(q); return JSON.stringify({ id: q.id, ok, why: "no" }); } } } };
    // jsdom reads only files of its own making.
    Object.defineProperty(globalThis, "FileReader", { configurable: true, writable: true, value: class { result = ""; onload = () => {}; readAsDataURL(f: File) { void f.arrayBuffer().then((b) => { this.result = `data:${f.type};base64,${Buffer.from(b).toString("base64")}`; this.onload(); }); } } });
    try {
      await make(); await comes(); await press("Share it"); assert.deepEqual(asked.map(({ id: _, ...q }) => q), [{ ask: "share", title: "CASHCAT P&L", picture: "data:image/png;base64,iVBORw==" }]); assert.equal(said(), ""); assert.ok(!word("Print it"), "a web view prints nothing");
      ok = false; await press("Share it"); assert.equal(said(), "That didn't go out. Save it and send it from there.");
    } finally { if (had) Object.defineProperty(globalThis, "FileReader", had); else Reflect.deleteProperty(globalThis, "FileReader"); }
  });
  it("a second press while the sheet is still open is no failure, and does not hide the sheet's own", async () => {
    await sit(); let sheet: ((e?: unknown) => void) | null = null, times = 0; can("canShare", () => true);
    // As a browser does it: one sheet at a time, and a second call is turned away.
    can("share", () => { times++; if (sheet) return Promise.reject(new DOMException("An earlier share has not yet completed.", "InvalidStateError")); return new Promise<void>((yes, no) => { sheet = (e) => { sheet = null; if (e) no(e); else yes(); }; }); });
    await make(); await comes(); await press("Share it"); await press("Share it"); assert.equal(times, 2); assert.equal(said(), ""); await act(async () => { sheet!(); }); assert.equal(said(), "");
    await press("Share it"); await press("Share it"); await act(async () => { sheet!(new DOMException("The share target failed.", "DataError")); }); assert.equal(said(), "That didn't go out. Save it and send it from there.");
  });
  it("is copied as the same picture, and what became of it is told in a line that stood there before", async () => {
    await sit(); const written: Item[][] = []; let ends = async () => {}; canCopy((i) => { written.push(i); return ends(); }); await make(); const line = box()!.querySelector(".hl-pic-said"); assert.ok(line); assert.equal(line.textContent, ""); assert.equal(word("Copy it"), undefined, "not before it was seen"); await comes();
    await press("Copy it"); assert.deepEqual(Object.keys(written[0]![0]!.items), ["image/png"]); assert.equal(written[0]![0]!.items["image/png"], made[0], "the same bytes, not asked for again"); assert.equal(calls.length, 1); assert.equal(said(), "Copied."); assert.equal(box()!.querySelector(".hl-pic-said"), line);
    ends = async () => { throw new DOMException("Write permission denied.", "NotAllowedError"); }; await press("Copy it"); assert.equal(said(), "That can't be copied here. Save it instead."); assert.doesNotMatch(words(), /Write permission/); ends = async () => {}; await press("Copy it"); assert.equal(said(), "Copied.");
    canCopy(async () => {}, class { constructor() { throw new TypeError("image/png is not supported"); } }); await press("Copy it"); assert.equal(said(), "That can't be copied here. Save it instead.", "a refusal at once is told too");
  });
  it("two quick presses end on what the newer one came to, also when the older one fails last", async () => {
    await sit(); const ends: ((e?: unknown) => void)[] = []; canCopy(() => new Promise<void>((yes, no) => { ends.push((e) => { if (e) no(e); else yes(); }); })); await make(); await comes(); await press("Copy it"); await press("Copy it"); assert.equal(ends.length, 2);
    await act(async () => { ends[1]!(); }); assert.equal(said(), "Copied."); await act(async () => { ends[0]!(new DOMException("Document is not focused.", "NotAllowedError")); }); assert.equal(said(), "Copied.");
  });
});

describe("closing it", () => {
  it("lets go of the picture and gives the keyboard back to the word it came from; Escape and a press beside it do the same", async () => {
    await sit(); await make(); assert.ok(box()!.contains(document.activeElement)); await press("Close"); assert.equal(box(), null); assert.deepEqual(let_go, ["blob:only-mine-1"]); assert.equal(calls[0]!.init?.signal?.aborted, true); assert.equal(document.activeElement?.textContent, "Make a picture");
    await make(); const e = new p!.dom.window.Event("cancel", { cancelable: true, bubbles: true }); await act(async () => { box()!.dispatchEvent(e); }); assert.equal(e.defaultPrevented, true); assert.equal(box(), null); assert.deepEqual(let_go, ["blob:only-mine-1", "blob:only-mine-2"]); assert.equal(p!.at(), "/home#trade-7", "it puts this window away, not the page under it");
    await make(); await act(async () => { box()!.click(); }); assert.equal(box(), null); assert.equal(let_go.length, 3);
  });
  it("while it is being made: the question is taken back, and a late answer brings nothing to life", async () => {
    let come: (r: Response) => void = () => {}; answer = () => new Promise<Response>((r) => { come = r; }); await sit(); await make(); assert.match(words(), /Making the picture\./); await press("Close"); assert.equal(calls[0]!.init?.signal?.aborted, true); await act(async () => { come(png()); }); assert.equal(box(), null); assert.equal(made.length, 0);
  });
  it("a sale that is no longer proven has no picture, and the window does not open again by itself when it is", async () => {
    await sit(); await make(); await comes(); const read = async (s: Server) => { p!.now(s); p!.later(2 * MIN); await act(async () => { document.dispatchEvent(new p!.dom.window.Event("visibilitychange")); }); await p!.settle(); };
    await read(books(sale({ realized_vouched: false }))); assert.equal(box(), null); assert.deepEqual(let_go, ["blob:only-mine-1"]); await read(books(sale())); assert.ok(p!.find("Make a picture")); assert.equal(box(), null); assert.equal(calls.length, 1);
  });
  it("whoever signs out, or in as somebody else, leaves neither the picture nor the sale behind", async () => {
    const other = `0x${"5".repeat(40)}`; for (const [who, next] of [["nobody", { session: { hosted: true, address: null } }], ["somebody else", { session: { hosted: true, address: other }, status: { exists: true, grant: { owner: other, smartAccount: BOX } }, feed: { ...FEED, tenant: other, agent: { ...FEED.agent, name: "Marian", slug: "marian" }, trades: [] } }]] as [string, Server][]) {
      await p?.done(); let_go = []; await sit(); assert.match(p!.hill(), /CASHCAT/); await make(); await comes(); p!.now(next); p!.later(2 * MIN); await act(async () => { document.dispatchEvent(new p!.dom.window.Event("visibilitychange")); }); await p!.settle(); await p!.settle();
      assert.equal(box(), null, who); assert.equal(let_go.length, 1, who); assert.doesNotMatch(p!.text(), /CASHCAT|\$12\.50/, who);
    }
    assert.ok(ME);
  });
});

describe("where there is none", () => {
  it("each reason has its own words, none of them the server's, and trying again can bring it", async () => {
    await sit(); const was: [() => Response | Promise<Response>, RegExp][] = [
      [() => new Response("<h1>private server details</h1>", { headers: { "content-type": "text/html" } }), /The picture didn't come out\./], [() => json({ error: "hidden tenant details" }, 404), /I don't find that sale any more\. Close this and open your trades again\./], [() => json({ error: "hidden tenant details" }, 401), /I don't find that sale any more/], [() => json({ error: "no basis" }, 409), /I can't prove this sale's result down to the cent, so I make no picture of it\./],
      [() => json({ error: "hidden" }, 503), /The picture didn't come out\./], [() => { throw new TypeError("internal network detail"); }, /The picture didn't arrive\. The line may be weak\./]];
    answer = was[0]![0]; await make(); for (const [i, [, words_]] of was.entries()) { assert.match(words(), words_, String(i)); assert.doesNotMatch(words(), /private|hidden|internal|no basis/); assert.equal(picture(), null); assert.deepEqual(does(), ["Close"]); assert.equal(made.length, 0); answer = was[i + 1]?.[0] ?? png; const n = calls.length; await press("Try again"); assert.equal(calls.length, n + 1); assert.equal(calls[n - 1]!.init?.signal?.aborted, true); }
    assert.ok(picture()); assert.deepEqual(does(), ["Close"], "the new one is waited for as well"); assert.equal(wrong(), "");
  });
  it("one that cannot be shown is taken away, with everything that would send it on", async () => {
    await sit(); await make(); await comes(); await act(async () => { picture()!.dispatchEvent(new p!.dom.window.Event("error")); }); assert.match(words(), /The picture didn't come out\./); assert.deepEqual(does(), ["Close"]); await press("Try again"); assert.deepEqual(let_go, ["blob:only-mine-1"]); assert.equal(picture()!.getAttribute("src"), "blob:only-mine-2"); assert.deepEqual(does(), ["Close"]);
  });
  it("nobody waits for ever", async () => {
    answer = (_, init) => new Promise((_yes, no) => { init!.signal!.addEventListener("abort", () => no(new DOMException("aborted", "AbortError")), { once: true }); }); await sit(); await make(); assert.equal(slow.length > 0, true); await act(async () => { slow.at(-1)!(); }); await p!.settle();
    assert.equal(calls[0]!.init?.signal?.aborted, true); assert.match(words(), /The picture didn't arrive\./); assert.ok(word("Try again"));
  });
});
