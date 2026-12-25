import assert from "node:assert/strict";
import { afterEach, it } from "node:test";

import { unreadJson } from "@/lib/shared-json";
import { readList } from "./coins-read";

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const answers = (r: () => Response | Promise<Response>) => { const asked: string[] = []; globalThis.fetch = (async (u: unknown) => { asked.push(String(u)); return r(); }) as typeof fetch; return asked; };

it("the server's own answer for a list that is only now being made is read as soon", async () => {
  const asked = answers(() => unreadJson("coins-unread", "The coins are still being looked up. Try again in a moment."));
  assert.deepEqual(await readList("discoveries"), { text: null, answered: true, soon: true });
  assert.deepEqual(asked, ["/api/discoveries"]);
});

it("every other refusal is a refusal, and no answer is none", async () => {
  answers(() => new Response("{}", { status: 503 }));
  assert.deepEqual(await readList("discoveries"), { text: null, answered: true });
  answers(() => new Response("<html>", { status: 502 }));
  assert.deepEqual(await readList("discoveries"), { text: null, answered: true });
  answers(() => { throw new TypeError("offline"); });
  assert.deepEqual(await readList("discoveries"), { text: null, answered: false });
});

it("a list comes as it was sent, and the other reads go their old way", async () => {
  answers(() => new Response("[1]"));
  assert.deepEqual(await readList("discoveries"), { text: "[1]", answered: true });
  const asked = answers(() => new Response("[2]"));
  assert.deepEqual(await readList("market"), { text: "[2]", answered: true });
  assert.deepEqual(asked, ["/api/market"]);
});
