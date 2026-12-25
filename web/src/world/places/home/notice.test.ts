/**
 * WHAT MERRYMEN SAYS TO EVERYBODY, as it is drawn: the operator's words as words, never as markup, and only while they
 * are current. The one sentence every visitor reads during an incident, so it has to say all that was written, and to
 * everybody. When it is asked for, kept and put away is the hook's (logic/useServiceNotice.test.ts).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { json, open, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { HOME } from "./words";

const home = sayOf(HOME), NOTICE = { title: "We are finishing a recovery", body: "Orders wait until it is done.\nWe will update this notice when trading resumes.", updatedAt: "2026-10-05T18:00:00.000Z", tradingPaused: true, links: [{ label: "Your account", href: "https://app.merrymen.dev/you" }] }, SCRIPT = "<script>alert(1)</script>";
const told = (notice: unknown, server: Server = {}): Server => ({ ...server, answer: (url) => (url === "/api/service-notice" ? json({ notice }) : null) });
async function at(address: string, server: Server, look: (p: Awaited<ReturnType<typeof open>>) => void | Promise<void>) { const p = await open(address, server); try { await look(p); } finally { await p.done(); } }

describe("Home says what Merrymen says", () => {
  it("whole: the title and all of the text", () => at("/home", told(NOTICE), (p) => { assert.ok(p.hill().includes(home("nNotice", { title: NOTICE.title })), p.hill()); assert.ok(p.hill().includes(NOTICE.body.replace("\n", " ")), p.hill()); }));
  it("as words: markup in it is shown as its characters", () => at("/home", told({ ...NOTICE, title: SCRIPT, body: SCRIPT }), (p) => { assert.equal(p.container.querySelector("script"), null); assert.equal(p.hill().split(SCRIPT).length - 1, 2, p.hill()); }));
  it("until it is put away", () => at("/home", told(NOTICE), async (p) => { await p.tap(home("nAway")); await new Promise((r) => setTimeout(r, 480)); await p.settle(); assert.ok(!p.hill().includes(NOTICE.title), p.hill()); }));
  it("and when it was last changed", { todo: "the note names no time" }, () => at("/home", told(NOTICE), (p) => { assert.ok(p.container.querySelector(`time[datetime="${NOTICE.updatedAt}"]`), p.hill()); }));
  it("with the way it points to, in the same tab", { todo: "the note leaves its links out" }, () => at("/home", told(NOTICE), (p) => { const a = p.find("Your account"); assert.equal(a?.getAttribute("href"), NOTICE.links[0]!.href); assert.equal(a?.getAttribute("target"), null); }));
});

describe("everybody is told, wherever they are", () => {
  const out: Server = { session: { hosted: true, address: null } }, none: Server = { status: { exists: false } };
  for (const [who, server, place] of [["an owner about to add money", {}, "/deposit"], ["somebody who is only looking", out, "/home"], ["somebody about to make an agent", out, "/create"], ["somebody who has no agent yet", none, "/home"]] as const)
    it(who, { todo: "only the Home of somebody who has an agent says it" }, () => at(place, told(NOTICE, server), (p) => { assert.ok(p.text().includes(NOTICE.title), p.text()); }));
});
