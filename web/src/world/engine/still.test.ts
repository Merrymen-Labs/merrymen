/** The painted world stands still, but it keeps the same promises: whoever plays by a word is answered there too. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ToyNews } from "./api";
import { Painted } from "./still";

Object.assign(globalThis, { window: { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2 } });
const canvas = () => ({ width: 0, height: 0, getContext: () => null }) as unknown as HTMLCanvasElement;

test("where nobody can be drawn a word is still answered: first with what it feels like, then with what comes after", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); const w = new Painted(canvas()), news: ToyNews[] = [], stop = w.onToy((n) => { news.push(n); }); assert.equal(w.live, false);
  assert.equal(w.toy("tickle"), false, "before the page allows it"); w.toys("poke"); assert.equal(w.toy("throw"), false); assert.equal(w.toy("poke"), true); assert.deepEqual(news, [{ toy: "poke", is: "on", still: true }]); t.mock.timers.tick(3000); assert.deepEqual(news.at(-1), { toy: "poke", is: "over", still: true });
  // Something serious comes up: not one word more.
  w.toys("all"); w.toy("lift"); const n = news.length; w.toys(null); t.mock.timers.tick(9000); assert.equal(news.length, n); w.toys("all"); w.toy("stroke"); stop(); t.mock.timers.tick(9000); assert.equal(news.length, n + 1); w.dispose();
});
