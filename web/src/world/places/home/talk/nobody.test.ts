/** WHOEVER HAS NO AGENT YET IS HEARD TOO: the horn and the quill of the row lead to the one who would be theirs, and an owner's to their own. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { open, type Server } from "../../../stand-in";

const OUT: Server = { session: { hosted: true, address: null } }, IN: Server = { status: { exists: false } };
const at = (p: Awaited<ReturnType<typeof open>>) => window.location.pathname + window.location.hash;

describe("the horn and the quill of somebody without an agent", () => {
  for (const [who, server] of [["signed out", OUT], ["signed in", IN]] as const) it(`${who}: the quill leads to where anything can be asked`, async () => {
    const p = await open("/home", server); try { await p.settle(); await p.tap(/^Write/); assert.equal(at(p), "/create#ask"); } finally { await p.done(); }
  });
  it("an owner's quill leads to their own agent", async () => { const p = await open("/home"); try { await p.settle(); await p.tap(/^Write/); assert.equal(at(p), "/agent"); } finally { await p.done(); } });
  it("the talk without anybody to talk to offers both: one of their own, and an answer before that", async () => {
    const p = await open("/agent", OUT); try { await p.settle(); const links = [...p.container.querySelectorAll<HTMLAnchorElement>(".t-nobody a")].map((a) => [a.textContent, a.getAttribute("href")]); assert.deepEqual(links, [["Make yours", "/create"], ["Ask anything first", "/create#ask"]]); } finally { await p.done(); }
  });
});
