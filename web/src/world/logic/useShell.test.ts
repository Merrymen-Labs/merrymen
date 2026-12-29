/**
 * EVERY PAGE IS HANDED THE SAME OWNER, run through the one hook that holds who
 * is signed in (useShell). The clocks, the account read, the owner state and
 * the owner-only reads are the real ones; a test puts the server together.
 *
 * 2026-11-18: a paper owner stopped their agent for a new signature and never
 * signed. The feed still named the agent and the book was on file, and yet
 * every page said "Create your merryman". What is said on the pages is in
 * places/home/standing.test.ts; which state it is, is decided here.
 */
import { DAY, GRANT, ME, NOW, json, open, sec, type Server } from "../stand-in";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { act } from "react";
import { REAL_LABEL, SIMULATED_LABEL } from "@merrymen/core";
import type { Shell } from "./useShell";

type Page = Awaited<ReturnType<typeof open>>;
let o: Shell;
const at = async (path: string, server: Server, look: (p: Page) => void | Promise<void>, how: { solana?: boolean; perps?: boolean; wide?: boolean } = {}) => {
  // Only now: what the hook asks of the window has to be there before it is loaded.
  const { useShell } = await import("./useShell"); const House = ({ solana, perps }: { solana: boolean; perps: boolean }) => { o = useShell({ solana, perps }); return null; };
  const p = await open(path, server, { ...how, app: House }); try { await look(p); } finally { await p.done(); }
};
const hako = { name: "hako merry", nameSource: "settings", slug: "hako-merry", strategy: null, basket: [] };
const figures = { book: "paper", equityUsdg: 1000, equityAt: 1_795_550_640, held: false, pnlUsdg: 0, pnlAt: 1_795_550_640, underReview: false, pnlEstimated: false };
const own = (body: unknown, status = 200): Server["answer"] => (url) => (url === "/api/agents/hako-merry/own" ? json(body, status) : /^\/api\/agents\/[^/]+\/own$/.test(url) ? json({ error: "Agent not found" }, 404) : null);
const book = own({ recentTrades: [], activityRead: true, topTrades: [], topTradesRead: true, figuresRead: true, figures }), refused = own({ error: "Agent not found" }, 404);
/** Stopped, and then "Start over" took the record away as well. */
const removed: Server = { status: { exists: false }, feed: { agent: hako }, answer: book }, held: Server = { ...removed, status: { exists: false, stored: true } };
const asked = (p: Page, url: string) => p.sent.filter((s) => s.url === url).length;
const perpsWallet = (answer: () => Response): Server["answer"] => (url, init) => (url === "/api/grants?wallet=perps" ? answer() : book!(url, init));
const PERPS = () => json({ exists: true, tenant: ME.toLowerCase(), grant: { smartAccount: `0x${"3".repeat(40)}`, chainId: 4663, purpose: "perps", caps: { perTradeUsdg: 1, dailyUsdg: 1 } } });

describe("an owner who stopped their agent", () => {
  it("is known by its name, and by what the owner-only read says it was worth", () => at("/home", removed, (p) => {
    assert.deepEqual({ kind: o.owner.kind, name: o.stoppedAgent?.name, slug: o.stoppedAgent?.slug, href: o.stoppedAgent?.restart.href }, { kind: "stopped-removed", name: "hako merry", slug: "hako-merry", href: "/create" });
    assert.equal(o.ownerChecking, false); assert.equal(o.mine, null, "there is no live grant, so there is no running agent");
    assert.ok(asked(p, "/api/agents/hako-merry/own") >= 1); assert.equal(o.stoppedBook?.figures?.equityUsdg, 1000);
  }));
  it("also when the record is kept for a renewal", () => at("/market", held, () => { assert.equal(o.owner.kind, "stopped-stored"); assert.equal(o.stoppedAgent?.slug, "hako-merry"); }));
  it("a figure that was refused is none, and never a guessed one", () => at("/home", { ...held, answer: refused }, () => { assert.equal(o.stoppedAgent?.slug, "hako-merry"); assert.equal(o.stoppedBook, null); }));
  it("signed again, wherever that was: the account is read at once, and nothing of the stopped one is left", () => at("/grant", held, async (p) => {
    assert.equal(o.stoppedAgent?.slug, "hako-merry");
    p.now({ feed: { agent: hako }, status: { workerAliveAt: null } }); await act(async () => { o.refreshAccount(); }); await p.settle();
    assert.equal(o.stoppedAgent, null); assert.equal(o.owner.kind, "live"); assert.equal(o.mine?.slug, "hako-merry");
  }));
});

describe("whoever is not told that their agent is stopped", () => {
  const nobody = (more: Partial<Server> = {}): Server => ({ status: { exists: false }, answer: refused, ...more });
  it("a brand-new login: it has a name and no book, and the read that tells the two apart is asked", () => at("/home", nobody({ feed: { agent: { ...hako, name: "Robin", slug: "y8vq3k2m" } } }), (p) => {
    // POST /api/auth/privy gives every new login a slug, and the feed calls it by the default name.
    assert.equal(asked(p, "/api/agents/y8vq3k2m/own"), 1); assert.equal(o.stoppedAgent, null); assert.equal(o.owner.kind, "none"); assert.equal(o.ownerChecking, false); assert.equal(asked(p, "/api/grants?wallet=perps"), 0, "nobody new is asked about a Perps wallet");
  }, { perps: true }));
  it("an account the feed has no name for", () => at("/home", nobody({ feed: { agent: null } }), (p) => { assert.equal(o.owner.kind, "none"); assert.equal(asked(p, "/api/grants?wallet=perps"), 0); }, { perps: true }));
  it("somebody with an old book who trades Perps now: that wallet is asked, and holds a grant", () => at("/home", { ...removed, answer: perpsWallet(PERPS) }, (p) => { assert.equal(asked(p, "/api/grants?wallet=perps"), 1); assert.equal(o.stoppedAgent, null); assert.equal(o.owner.kind, "perps-only"); }, { perps: true }));
  it("but a record kept for a renewal is stopped beside a live Perps wallet too", () => at("/home", { ...held, answer: perpsWallet(PERPS) }, (p) => { assert.equal(o.owner.kind, "stopped-stored"); assert.equal(asked(p, "/api/grants?wallet=perps"), 0, "nothing for that wallet to decide"); }, { perps: true }));
  it("with no Perps wallet they are stopped, and while that can't be read nothing is claimed", async () => {
    await at("/home", { ...removed, answer: perpsWallet(() => json({ exists: false, tenant: ME.toLowerCase() })) }, () => assert.equal(o.owner.kind, "stopped-removed"), { perps: true });
    await at("/home", { ...removed, answer: perpsWallet(() => json({ error: "down" }, 503)) }, () => { assert.equal(o.stoppedAgent, null); assert.equal(o.ownerChecking, false); }, { perps: true });
  });
  it("a feed that was answered for another login names nobody here, and nobody's book is asked for", () => at("/home", { ...removed, feed: { agent: hako, tenant: `0x${"2".repeat(40)}` } }, (p) => {
    assert.equal(o.stoppedAgent, null); assert.equal(o.ownerFeedReady, false); assert.equal(asked(p, "/api/agents/hako-merry/own"), 0); assert.equal(asked(p, "/api/grants?wallet=perps"), 0);
  }, { perps: true }));
  it("before the feed has answered nobody knows, and neither is said", () => at("/home", { ...removed, answer: (url, init) => (url === "/api/feed" ? new Promise<Response>(() => {}) : book!(url, init)) }, () => { assert.equal(o.stoppedAgent, null); assert.equal(o.ownerChecking, true); }));
  it("a feed that failed from the start: a newcomer keeps the way in, a kept record waits for its name", async () => {
    // An outage must not hold somebody new on "one moment" for as long as it lasts.
    await at("/home", { ...removed, feed: null }, () => { assert.equal(o.owner.kind, "none"); assert.equal(o.ownerChecking, false); });
    await at("/home", { ...held, feed: null }, () => { assert.equal(o.stoppedAgent, null); assert.equal(o.ownerChecking, true); });
  });
  it("nobody signed in, and somebody's own machine", async () => {
    await at("/home", { session: { hosted: true, address: null }, feed: { tenant: null, agent: null } }, (p) => { assert.equal(o.owner.kind, "none"); assert.equal(o.mine, null); assert.ok(!p.sent.some((s) => /\/own$|wallet=perps/.test(s.url))); }, { perps: true });
    await at("/home", { session: { hosted: false, address: null }, status: { exists: false }, feed: { agent: null } }, () => { assert.equal(o.owner.kind, "none"); assert.equal(o.ownerChecking, false); }, { perps: true });
  });
});

describe("one verdict for the whole house", () => {
  it("whether the money is real is decided by the account's balance on the chain, never by the book", async () => {
    // An account with 0 USDG once showed "Available cash $964": the practice book's balance, under the label for real money.
    const practice = { equity: [{ equity_usdg: 1964, cash_usdg: 964, vault_usdg: 0, at: new Date(NOW - 60_000).toISOString().slice(0, 19).replace("T", " ") }] };
    await at("/home", { status: { mode: "paper", liveBlocker: "no-cash", balances: { ethWei: "0", cashUsdg: "0", vaultUsdg: "0" } }, feed: practice }, () => { assert.equal(o.autonomy.simulated, true); assert.equal(o.autonomy.moneyLabel, SIMULATED_LABEL); assert.equal(o.mine?.autonomy, o.autonomy, "every page gets this one"); });
    await at("/home", {}, () => { assert.equal(o.autonomy.simulated, false); assert.equal(o.autonomy.moneyLabel, REAL_LABEL); });
    const src = readFileSync(new URL("./useShell.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, " ");
    assert.doesNotMatch(src, /realCashUsd:\s*[^,\n]*glance/); assert.equal((src.match(/autonomyOf\(/g) ?? []).length, 2, "one for the agent there is, one for an empty house");
  });
  it("a worker the server calls silent is not running, whatever it said last", () => at("/home", { status: { workerStale: true, workerAliveAt: sec(NOW) - 6 * 3_600 } }, () => { assert.equal(o.autonomy.state, "not-running"); assert.match(o.autonomy.reason ?? "", /has not reported since/); assert.equal(o.agentDown, "stopped", "so its bot is not offered as something that answers"); }));
  it("a permission that ends soon says in how many days", () => at("/home", { status: { grant: { ...GRANT, expiresAt: sec(NOW + 2 * DAY) } } }, () => assert.equal(o.autonomy.expiresSoon?.days, 2)));
  it("what the worker last said was missing is old once somebody has signed anew, and a renewal keeps its network", async () => {
    await at("/home", { status: { mode: "idle", liveBlocker: "wrong-chain" } }, () => { assert.equal(o.blockerPredatesGrant, false); assert.equal(o.resignHref, "/grant?chain=4663#resign"); });
    await at("/home", { status: { mode: "idle", liveBlocker: "wrong-chain", workerAliveAt: sec(NOW) - 120, grant: { ...GRANT, grantedAt: sec(NOW) - 60 } } }, () => assert.equal(o.blockerPredatesGrant, true));
    await at("/home", { status: { mode: "idle", liveBlocker: "dead-policy" } }, () => assert.equal(o.resignHref, "/grant#resign"));
  });
  it("while the books are checked: no change of a day, where the money is, and a hold that is its own reason", () => at("/home", { status: { recovery: { state: "history-only", tradingPaused: true, history: "available", memory: "unknown", checkedAt: sec(NOW) - 60, lastVerifiedHeartbeatAt: null } } }, () => {
    assert.ok(o.recovery); assert.equal(o.mine?.chg24, null); assert.equal(o.mine?.recoveryFunds?.cash, "Cash on chain: $11.40."); assert.equal(o.agentDown, "recovery"); assert.equal(o.autonomy.needsOwnerAction, false);
  }));
  it("the way to Perps is offered where this service has them, never beside the Solana desk, never under an address that names no wallet anybody can read", async () => {
    const offered = async (path: string, how: { solana?: boolean; perps?: boolean }) => { let was: boolean | null = null; await at(path, {}, () => { was = o.modeOffered; }, how); return was; };
    assert.equal(await offered("/home", { perps: true }), true); assert.equal(await offered("/perps", { perps: true }), true); assert.equal(await offered("/home", {}), false);
    assert.equal(await offered("/solana", { solana: true, perps: true }), false); assert.equal(await offered("/withdraw?wallet=perps", { perps: true }), true); assert.equal(await offered("/withdraw?wallet=somebody", { perps: true }), false);
  });
  it("a page that opens an agent says what its curve is, and whether the deposits in it are proven", () => {
    // Raw equity steps up when somebody pays in, so drawn as a line it shows a gain nobody made (read-agent.ts).
    const src = readFileSync(new URL("./useShell.ts", import.meta.url), "utf8"); assert.match(src, /curveKind:"growth"/); assert.match(src, /contributionsEvidenced/);
  });
});
