/**
 * A SAVED BOT AND NO CODE: "it comes on the next look" is a promise, and for an agent that nothing runs it is a promise of
 * a look that never comes. Why nobody picks the bot up is read off the owner's own account, never off a portfolio: a feed
 * that answered nothing, or one that still belongs to somebody else, may neither hide it nor speak for it.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { getSettingsStore } from "@merrymen/settings-store";
import { openTestInstall, OWNER_A, type TestInstall } from "@/lib/route-testing";
import { GRANT, json, NOW, open, sec, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { SETTINGS } from "./words";

const say = sayOf(SETTINGS), OTHER = `0x${"2".repeat(40)}`, BOT = { enabled: true, hasToken: true, connected: true, botUsername: "robin_bot", ownerId: null, allowlist: [], linkCode: null, linkPending: true, botElsewhere: false, listening: { state: "unknown", at: null }, tradingHeld: null, control: true };
let install: TestInstall, route: { GET: (r: Request) => Promise<Response> };
before(async () => { install = await openTestInstall(); route = await import("@/app/api/settings/route"); await getSettingsStore("spot").put(OWNER_A, { telegramBotToken: "123456:abcdefghijklmnopqrstuvwxyzabcdefghi", telegramEnabled: true } as never); }); after(() => install.close());
const server = (over: Server): Server => ({ session: { hosted: true, address: OWNER_A }, ...over, answer: (url, init) => ((init?.method ?? "GET") !== "GET" ? null : url === "/api/settings" ? route.GET(install.request(url, OWNER_A)) : url.startsWith("/api/telegram") && !url.includes("create") ? json(BOT) : null) });
async function bot(over: Server, look: (text: string) => void) { const p = await open("/settings#telegram", server(over)); try { look(p.text()); } finally { await p.done(); } }
const says = (word: "tg_notStarted" | "tg_recovery" | "tg_notRunning" | "tg_expired" | "tg_pickingUp") => say(word, { bot: "@robin_bot" }), ALL = ["tg_notStarted", "tg_recovery", "tg_notRunning", "tg_expired", "tg_pickingUp"] as const;
const only = (text: string, word: (typeof ALL)[number]) => { for (const w of ALL) assert.equal(text.includes(says(w)), w === word, `${w}: ${text}`); };

describe("why the bot has no code yet", () => {
  it("never started, and no books at all: that is what it says", () => bot({ status: { workerAliveAt: null }, feed: null }, (t) => only(t, "tg_notStarted")));
  it("held for a recovery, and a feed without a portfolio does not hide that", () => bot({ status: { recovery: { state: "history-only", tradingPaused: true, history: "available", memory: "unknown", checkedAt: sec(NOW) - 60, lastVerifiedHeartbeatAt: null } }, feed: { agent: null, equity: [], trades: [] } }, (t) => only(t, "tg_recovery")));
  it("gone silent, while the books that arrived are somebody else's: this owner's own account decides, and nothing of the other one is on the page", () => bot({ status: { workerAliveAt: 1_700_000_000, workerStale: true }, feed: { tenant: OTHER, agent: { name: "Other agent", slug: "other-agent", strategy: "custom", basket: [] } } }, (t) => { only(t, "tg_notRunning"); assert.doesNotMatch(t, /Other agent|other-agent/); }));
  it("the permission has run out", () => bot({ status: { grant: { ...GRANT, expiresAt: sec(NOW) - 60 } } }, (t) => only(t, "tg_expired")));
  it("a running one is waited for, and an account nobody could read claims nothing about it", async () => { await bot({}, (t) => only(t, "tg_pickingUp")); await bot({ status: null }, (t) => only(t, "tg_pickingUp")); });
});
