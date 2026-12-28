/**
 * A PART TAKEN OUT, PLAYED THROUGH: one sentence, one read-back, one bow, and four different ends. Above all what never
 * happens: nothing goes twice, and nothing that is not free can even be written.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { engine, found, MOSS, TO, USDG } from "./stand-in-engine";
import { privy } from "./stand-in-privy";
import { chain } from "./stand-in-part";
import { BOX, FEED, GRANT, ME, NOW, booked, open, settle, type Standing } from "./stand-in";

type Page = Awaited<ReturnType<typeof open>>; const has = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`); }, hasNot = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(!p.text().includes(w), `"${w}" is in: ${p.text()}`); };
const part = async (s: Standing, look: (p: Page) => void | Promise<void>, o: Parameters<typeof open>[2] & { at?: string; user?: object; set?: () => void } = {}) => {
  engine.reset(); chain.reset(); o.set?.(); privy.set({ wallet: ME, user: (o.user ?? {}) as never }); const p = await open(o.at ?? "/withdraw", s, o); await settle(14); try { await look(p); } finally { await p.done(); }
};
const SLIP = `merrymen.part.sent.${BOX.toLowerCase()}`, MINE = ME.slice(2).match(/.{4}/g)!, bow = async (p: Page, usd: string) => { await p.tap("Read it back to me"); await settle(6); await p.tap(`Send ${usd}`); await settle(14); };
const slip = (p: Page) => JSON.parse(p.dom.window.localStorage.getItem(SLIP) ?? "null") as { at: string; tries: unknown[]; sentMs: number } | null;

describe("a part of the money", () => {
  it("one sentence with all that can go in it, and everything beside it; nothing is signed for it", () => part({}, (p) => {
    has(p, "Take $11.40 out to my wallet.", "Up to $11.40 can go right now."); assert.equal(p.find("Everything")?.getAttribute("href"), "/withdraw#all"); hasNot(p, "on hold", "Everything I can send"); assert.deepEqual([chain.signed, engine.sends.length], [0, 0]);
  }));
  it("a sum, read back with the wallet in full, one bow: exactly that arrives, and the agent carries on", () => part({}, async (p) => {
    await p.write("How many dollars", "4.05"); has(p, "Take $4.05 out to my wallet."); await p.tap("Read it back to me"); await settle(6); has(p, "This goes", "$4.05", ...MINE, "The network fee comes out of the ETH in the account.", "Robin keeps running, and your permission stays as it is.", "This is real. It can't be undone."); assert.equal(chain.signed, 0);
    await p.tap("Send $4.05"); await settle(14); assert.deepEqual(chain.sent, [{ usd6: 4_050_000n, to: ME, paid: false }]); assert.deepEqual([chain.signed, engine.sends.length, slip(p)], [1, 0, null]); has(p, "Arrived.", "You took $4.05 out. I carry on with the rest.", ...MINE);
  }));
  it("where Merrymen pays, it says so before, and a sum too small for that is told apart", () => part({}, async (p) => {
    await p.write("How many dollars", "0.5"); has(p, "Merrymen pays the network fee from about one dollar up."); await p.write("How many dollars", "5"); await p.tap("Read it back to me"); await settle(6); has(p, "Merrymen pays the network fee."); await p.tap("Send $5"); await settle(14); assert.deepEqual(chain.sent.map((s) => s.paid), [true]);
  }, { set: () => { chain.ether = 0n; engine.look = async () => found({ gasWei: 0n, balances: [USDG], nativeRecoverableWei: 0n, nativeReserveWei: 0n, feePaidTo: [ME] }); } }));
  it("the house did not pay after all: nothing was sent, and the ETH in the account may pay instead", () => part({}, async (p) => {
    await p.write("How many dollars", "5"); await bow(p, "$5"); has(p, "Nothing was sent.", "The network fee wasn't paid this time."); assert.equal(chain.signed, 0); await p.tap("Pay it with the ETH in here"); await settle(8); await p.tap("Read it back to me"); await settle(6); has(p, "The network fee comes out of the ETH in the account."); await p.tap("Send $5"); await settle(14); assert.deepEqual(chain.sent.map((s) => s.paid), [false]);
  }, { set: () => { chain.fee = new Error("today's fees are used up"); engine.look = async () => found({ feePaidTo: [ME] }); } }));
  it("more than can go: how much can, where the rest is, and three ways on", () => part({}, async (p) => {
    has(p, "Up to $3.40 can go right now.", "$8 more is on hold for orders under way."); await p.write("How many dollars", "10"); has(p, "Only $3.40 can go right now.", "The rest is in coins, and in vaults you own."); assert.ok(p.find("Ask Robin to sell first")); assert.ok(p.find("Everything"));
    assert.ok(!p.find("Read it back to me")); await p.tap("Take $3.40"); has(p, "Take $3.40 out to my wallet."); await bow(p, "$3.40"); assert.deepEqual(chain.sent.map((s) => s.usd6), [3_400_000n]);
  }, { set: () => { chain.held = 8_000_000n; } }));
  it("asking the agent to sell only writes the wish: nothing is sold or sent by it", () => { const drafts: string[] = []; return part({ shell: { setChatDraft: (d: string) => drafts.push(d) } }, async (p) => { await p.write("How many dollars", "50"); await p.tap("Ask Robin to sell first"); assert.deepEqual(drafts, ["Please sell enough of what you hold, so that I can take $50 out."]); assert.equal(p.dom.window.location.pathname, "/agent"); assert.deepEqual([chain.signed, chain.sent.length], [0, 0]); }); });
  it("what is on hold could not be read: no sum can be written, and nobody calls it nought", () => part({}, (p) => { has(p, "I can't read just now how many dollars can go"); assert.ok(p.find("Look again")); assert.ok(!p.find("Read it back to me")); hasNot(p, "$0", "$11.40"); assert.ok(p.find("Or take everything out")); }, { set: () => { chain.held = null; } }));
  it("the agent bought while they read: nothing is signed, and what can go now is said", () => part({}, async (p) => { await p.write("How many dollars", "9"); await bow(p, "$9"); has(p, "Nothing was sent.", "The dollars moved while you were reading.", "Up to $2 can go right now."); assert.deepEqual([chain.signed, chain.sent.length], [0, 0]); }, { set: () => { chain.whileBuilt = () => { chain.cash = 2_000_000n; }; } }));
});

describe("another wallet", () => {
  it("is written out, read back by its last four, with one warning, and never offered from a list", () => part({}, async (p) => {
    await p.tap("Another wallet"); assert.equal(p.find(/^Send it to 0x/), null); await p.write("An address on Robinhood Chain that you control", TO.slice(0, 20)); has(p, "That isn't a full address yet."); await p.write("An address on Robinhood Chain that you control", TO); has(p, "That is a full address.", "If this is an exchange, ask them first: do you take USDG on Robinhood Chain?");
    await p.write("How many dollars", "2"); await p.tap("Read it back to me"); await settle(6); has(p, "It ends in 1111."); await p.tap("Send $2"); await settle(14); assert.deepEqual(chain.sent.map((s) => s.to), [TO]);
  }));
  it("the address of the account itself or of a coin is none", () => part({}, async (p) => { await p.tap("Another wallet"); for (const [a, why] of [[BOX.toLowerCase(), "That is where the money already is."], [USDG.address, "That is the address of a coin, not of a wallet."], [MOSS, "That is the address of a coin, not of a wallet."]] as const) { await p.write("An address on Robinhood Chain that you control", a); has(p, why); await p.tap("Read it back to me"); hasNot(p, "This goes"); } }));
  it("the wallet that comes with an email cannot pass coins on, so it is not offered: they write their own", () => part({}, (p) => { has(p, "Take $11.40 out to another wallet."); assert.ok(!p.find("To my wallet instead")); hasNot(p, ...[ME.slice(2, 6)]); }, { user: { email: { address: "a@example.test" } } }));
});

describe("how it ended", () => {
  it("on its way, over a reload, and then arrived: it is asked after and never sent again", () => part({}, async (p) => {
    await p.write("How many dollars", "4"); await bow(p, "$4"); has(p, "On its way.", "$4 to my wallet."); hasNot(p, "Arrived"); const kept = p.dom.window.localStorage.getItem(SLIP)!; assert.equal(JSON.parse(kept).tries.length, 1);
    const q = await open("/withdraw", {}, { before: (w) => w.localStorage.setItem(SLIP, kept) }); await settle(14); try { has(q, "On its way.", "$4 to my wallet."); assert.ok(!q.find("Read it back to me")); assert.equal(chain.signed, 1); } finally { await q.done(); }
    chain.blocks(); const r = await open("/withdraw", {}, { before: (w) => w.localStorage.setItem(SLIP, kept) }); await settle(14); try { has(r, "Arrived.", "You took $4 out."); assert.equal(chain.signed, 1); assert.equal(slip(r), null); } finally { await r.done(); }
  }, { set: () => { chain.holds = true; } }));
  it("the chain turned it back: it did not go, nothing was taken, and what can go now", () => part({}, async (p) => {
    await p.write("How many dollars", "9"); await bow(p, "$9"); chain.cash = 1_000_000n; const kept = p.dom.window.localStorage.getItem(SLIP)!; chain.blocks();
    const q = await open("/withdraw", {}, { before: (w) => w.localStorage.setItem(SLIP, kept) }); await settle(20); try { has(q, "It did not go. Nothing was taken.", "Up to $1 can go right now."); assert.equal(chain.sent.length, 0); } finally { await q.done(); }
  }, { set: () => { chain.holds = true; } }));
  it("nobody hears: that is its own sentence, and nothing more can be sent meanwhile", () => part({}, async (p) => {
    await p.write("How many dollars", "4"); await bow(p, "$4"); const kept = p.dom.window.localStorage.getItem(SLIP)!; chain.deaf = true;
    const q = await open("/withdraw", {}, { before: (w) => w.localStorage.setItem(SLIP, kept) }); await settle(14); try { has(q, "I could not hear how it ended.", "Until I know, nothing more is sent."); assert.ok(!q.find("Read it back to me")); } finally { await q.done(); }
  }, { set: () => { chain.holds = true; } }));
  it("nobody carried it: it did not go, and one more try takes the same place, so only one of the two can go", () => part({}, async (p) => {
    await p.write("How many dollars", "4"); await bow(p, "$4"); const s = slip(p)!; const old = chain.waiting.splice(0); chain.holds = false;
    const q = await open("/withdraw", {}, { before: (w) => w.localStorage.setItem(SLIP, JSON.stringify({ ...s, sentMs: s.sentMs - 16 * 60_000 })) }); await settle(20);
    try { has(q, "It did not go. Nothing was taken.", "If you send again, only one of the two can go."); await q.tap("Try again"); await settle(8); await q.write("How many dollars", "3"); await bow(q, "$3"); for (const land of old) land(); assert.deepEqual(chain.sent.map((x) => x.usd6), [3_000_000n]); has(q, "Arrived.", "You took $3 out."); } finally { await q.done(); }
  }, { set: () => { chain.holds = true; } }));
});

describe("seen from another page", () => {
  const sent = (sentMs = NOW) => JSON.stringify({ account: BOX, at: "4", block: "1", sentMs, tries: [{ hash: `0x${"1".repeat(64)}`, usd6: "4000000", to: ME }] });
  const on = async (at: string, kept: string, look: (p: Page) => void | Promise<void>, set: () => void = () => {}) => { engine.reset(); chain.reset(); privy.set({ wallet: ME, user: {} as never }); set(); const p = await open(at, {}, { before: (w) => w.localStorage.setItem(SLIP, kept) }); await settle(10); try { await look(p); } finally { await p.done(); } };
  const took = (success: boolean, hash = "1") => () => { chain.took.set(4n, { hash: `0x${hash.repeat(64)}`, success, tx: `0x${"2".repeat(64)}`, atMs: NOW }); chain.at = 5n; };
  it("the page it was sent from was closed: the front says it is on its way, and once it arrived it is theirs", async () => {
    await on("/money", sent(), (p) => { has(p, "On its way out: $4."); assert.equal(p.find("Look")?.getAttribute("href"), "/withdraw"); assert.ok(slip(p)); });
    await on("/money", sent(), (p) => { has(p, "You took $4 out at"); hasNot(p, "On its way out"); assert.equal(slip(p), null); }, took(true));
    await on("/money", sent(), (p) => has(p, "I could not hear how it ended."), () => { chain.deaf = true; });
  });
  it("it did not go: the front says so, and the page it was sent from still tells why", async () => {
    await on("/money", sent(), (p) => { has(p, "This did not go out: $4."); hasNot(p, "You took"); assert.ok(slip(p)); }, took(false));
    await on("/withdraw", sent(), (p) => { has(p, "It did not go. Nothing was taken.", "The chain turned it back"); assert.equal(slip(p), null); }, took(false));
  });
  it("one that nobody carried and that went after all is told, and one that never went is not brought up again", async () => {
    await on("/withdraw", sent(0), (p) => { has(p, "Arrived.", "You took $4 out."); }, took(true));
    await on("/withdraw", sent(0), (p) => { has(p, "Take $11.40 out to my wallet."); hasNot(p, "It did not go"); assert.ok(slip(p), "its place is still open"); });
  });
});

describe("what is read back", () => {
  it("stands still: money that comes in meanwhile does not change the sum", () => part({}, async (p) => { await p.tap("Read it back to me"); await settle(6); chain.cash = 50_000_000n; await p.tap("Send $11.40"); await settle(14); assert.deepEqual(chain.sent.map((s) => s.usd6), [11_400_000n]); }));
  it("a page opened in the middle begins with the sentence", () => part({}, (p) => { has(p, "Take $11.40 out to my wallet."); hasNot(p, "This goes"); }, { at: "/withdraw#read" }));
  it("a wallet that was linked, and not signed in with, is read back by its end too; the one signed in with comes first", async () => {
    await part({}, async (p) => { has(p, "to my wallet."); await p.write("How many dollars", "2"); await p.tap("Read it back to me"); await settle(6); has(p, `It ends in ${TO.slice(-4)}.`); hasNot(p, "If this is an exchange"); }, { user: { email: { address: "a@example.test" } }, set: () => { engine.look = async () => found({ feePaidTo: [TO] }); } });
    await part({}, async (p) => { await p.write("How many dollars", "2"); await bow(p, "$2"); assert.deepEqual(chain.sent.map((s) => s.to), [ME]); }, { set: () => { engine.look = async () => found({ feePaidTo: [TO, ME] }); } });
  });
});

describe("who is offered it", () => {
  const bag = "Everything I can send from here.";
  it("everything stays as it is at its own address, and while everything is leaving no part goes beside it", async () => { await part({}, (p) => has(p, bag, "Where is it going?"), { at: "/withdraw#all" }); await part({}, (p) => { has(p, bag); assert.ok(!p.find("Read it back to me")); }, { before: (w) => w.localStorage.setItem(`merrymen.out.sent.${BOX.toLowerCase()}`, JSON.stringify({ at: Date.now(), to: TO })) }); });
  it("not without dollars, not on the test network, not after a stop, and not with a bare key", async () => {
    await part({}, (p) => has(p, bag), { set: () => { engine.look = async () => found({ balances: [{ symbol: "MOSS", address: MOSS, decimals: 18, amount: "5" }] }); } });
    await part({ status: { grant: { ...GRANT, chainId: 46630 } } }, (p) => hasNot(p, "out to my wallet"));
    await part({ status: { exists: false, grant: undefined }, stopped: { figures: { book: "live", equityUsdg: 21.4, equityAt: 1 } } }, (p) => hasNot(p, "out to my wallet"));
  });
  it("the front says it at once, takes it off the worth that was counted before, and asks nobody whether it was them", () => part({}, async (p) => {
    await p.write("How many dollars", "4"); await bow(p, "$4"); const kept = p.dom.window.sessionStorage.getItem("merrymen.money.sent")!;
    const q = await open("/money", { news: { moved: { usd: 4, way: "out", atMs: Date.now() } } }, { before: (w) => w.sessionStorage.setItem("merrymen.money.sent", kept) }); await settle(6); try { has(q, "You took $4 out at", "$17.40"); hasNot(q, "If that wasn't you", "$21.40"); } finally { await q.done(); }
    // Counted once more since, while an order is open: what a return is measured at stays old, and the money is not taken off a second time.
    const r = await open("/money", { equity: 17.4, feed: { equity: [...FEED.equity, { equity_usdg: 17.4, at: booked(NOW + 60_000) }] } }, { before: (w) => w.sessionStorage.setItem("merrymen.money.sent", kept) }); await settle(6); try { has(r, "You took $4 out at", "$17.40"); hasNot(r, "$13.40"); } finally { await r.done(); }
  }));
});
