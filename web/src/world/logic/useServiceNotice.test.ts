/**
 * WHAT MERRYMEN SAYS TO EVERYBODY WHILE SOMETHING IS WRONG: read every five minutes, kept while nobody answers, checked
 * again before it is shown, and put away for exactly the notice that was read. An outage is the worst moment for such a
 * sentence to vanish, and a corrected one has to reach whoever put the mistake away. How it is drawn is Home's
 * (places/home/notice.test.ts).
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { act, createElement as h } from "react";
import type { ServiceNotice } from "@/lib/service-notice";
import { json, testDom } from "@/terminal/test-dom";
import { useServiceNotice } from "./useServiceNotice";

const NOTICE: ServiceNotice = { title: "Trading is paused", body: "We are finishing a recovery.\nWe will update this notice when trading resumes.", updatedAt: "2026-10-05T18:00:00.000Z", tradingPaused: false, links: [{ label: "Your account", href: "https://app.merrymen.dev/you" }] };
/** The key the banner of the old look used: whoever has read a notice there is not told it twice here. */
const KEPT = "merrymen:service-notice:dismissed", FIVE_MINUTES = 5 * 60_000;
let ui: ReturnType<typeof testDom>, answer: () => Promise<Response>, asked: string[], says: ServiceNotice | null; const real = globalThis.fetch;
function Probe() { const { notice, putAway } = useServiceNotice(); says = notice?.it ?? null; return notice ? h("button", { onClick: putAway }, "Put away") : null; }
const drain = () => act(async () => { for (let i = 0; i < 50; i++) await Promise.resolve(); }), mount = async () => { await ui.remount(h(Probe)); await drain(); };
beforeEach(() => { ui = testDom(); asked = []; says = null; answer = async () => json({ notice: NOTICE }); globalThis.fetch = async (input) => { asked.push(String(input)); return answer(); }; });
afterEach(async () => { await ui.close(); globalThis.fetch = real; });

describe("the notice to everybody", () => {
  it("is asked for once, and nothing is said where there is none or where nobody answers", async () => {
    answer = async () => json({ notice: null }); await mount(); assert.deepEqual(asked, ["/api/service-notice"]); assert.equal(says, null);
    answer = async () => { throw new TypeError("fetch failed"); }; await mount(); assert.equal(says, null, "and no error in its place");
    answer = async () => json({ notice: NOTICE }); await mount(); assert.deepEqual(says, NOTICE);
  });
  it("is checked again here: a link that may not be there hides it, even if the route sent it", async () => {
    for (const href of ["javascript:alert(1)", "http://app.merrymen.dev/you", "https://evil.example/"]) { answer = async () => json({ notice: { ...NOTICE, links: [{ label: "Claim", href }] } }); await mount(); assert.equal(says, null, href); }
    answer = async () => json({ notice: { ...NOTICE, extra: "field" } }); await mount(); assert.equal(says, null, "an unknown field is refused here as it is at the env var");
  });
  it("an open tab asks again every five minutes: a failed read keeps it, null clears it", async () => {
    mock.timers.enable({ apis: ["setInterval"] }); const after = async (ms: number) => { mock.timers.tick(ms); await drain(); };
    try {
      await mount(); assert.ok(says); assert.equal(asked.length, 1);
      answer = async () => { throw new TypeError("fetch failed"); }; await after(FIVE_MINUTES - 1); assert.equal(asked.length, 1, "not before five minutes"); await after(1); assert.equal(asked.length, 2); assert.ok(says, "a read that failed keeps it");
      // A proxy's error page is not an answer either.
      answer = async () => new Response("<html>Bad gateway</html>", { status: 502, headers: { "content-type": "text/html" } }); await after(FIVE_MINUTES); assert.equal(asked.length, 3); assert.ok(says);
      answer = async () => json({ notice: { ...NOTICE, title: "Trading has resumed" } }); await after(FIVE_MINUTES); assert.equal(says?.title, "Trading has resumed", "an edit reaches a tab left open");
      answer = async () => json({ notice: null }); await after(FIVE_MINUTES); assert.equal(asked.length, 5); assert.equal(says, null, "the route answering null is an answer");
      await ui.remount(h("div")); await after(FIVE_MINUTES * 3); assert.equal(asked.length, 5, "gone, it stops asking");
    } finally { mock.timers.reset(); }
  });
  it("stays away for the same notice, also after a reload, and comes back after ANY edit", async () => {
    await mount(); await ui.click("Put away"); assert.equal(says, null); assert.ok(localStorage.getItem(KEPT), "it is remembered"); await mount(); assert.equal(says, null);
    for (const edit of [{ body: "We are finishing a recovery." }, { updatedAt: "2026-10-05T19:00:00.000Z" }, { tradingPaused: true }, { links: [] }] as Partial<ServiceNotice>[]) { answer = async () => json({ notice: { ...NOTICE, ...edit } }); await mount(); assert.ok(says, `an edit brings it back: ${JSON.stringify(edit)}`); }
  });
  it("is put away for this page where nothing can be kept", async () => {
    const storage = globalThis.localStorage; Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("blocked"); } });
    try { await mount(); assert.ok(says); await ui.click("Put away"); assert.equal(says, null); } finally { Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: storage }); }
  });
});
