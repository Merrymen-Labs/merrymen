/** THE KEY ON ITS WAY from one page to the next: once, for a moment, and nowhere but in the memory of this tab. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it, mock } from "node:test";
import { giveKey, takeKey } from "./key-over";

it("is taken once", () => { giveKey("0xabc", 4663); assert.deepEqual(takeKey(), { key: "0xabc", chainId: 4663 }); assert.equal(takeKey(), null); });
it("is gone after a moment", () => { mock.timers.enable({ apis: ["Date"], now: 1_000_000 }); try { giveKey("0xabc", 4663); mock.timers.tick(10_000); assert.equal(takeKey(), null); } finally { mock.timers.reset(); } });
it("is never stored, never in an address, never sent", () => { const code = readFileSync(new URL("./key-over.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""); assert.doesNotMatch(code, /localStorage|sessionStorage|location|history|fetch|cookie|console/); });
