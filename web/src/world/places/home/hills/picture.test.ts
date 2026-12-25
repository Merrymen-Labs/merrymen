import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/** The hook speaks as the old window did. Whatever it can say has a sentence of the agent's own, or an owner would read "the picture didn't come out" where the truth is that the sale cannot be proven. */
test("every reason why there is no picture of a sale has its own words", () => {
  const hook = readFileSync(new URL("../../../logic/usePnlCard.ts", import.meta.url), "utf8"), said = hook.match(/"(?:The image|This trade|A verified|Could not|Image)[^"]*"/g) ?? [];
  const times = new Map<string, number>(); for (const s of said) times.set(s, (times.get(s) ?? 0) + 1);
  assert.ok(times.size >= 10, "the sentences were found"); for (const [s, n] of times) assert.ok(n >= 2, `${s} is said, and is in the list of reasons`);
});
