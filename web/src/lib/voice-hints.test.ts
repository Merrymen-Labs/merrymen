import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { wrapSqlite } from "../../../worker/src/db";
import { heldCoinNames, voiceHints } from "./voice-hints";

test("our own words come first, then the coins, each once", () => {
  assert.equal(voiceHints([]), "Merrymen, Merryman, $MERRYMEN, USDG, Robinhood Chain, memecoin, Telegram.");
  assert.equal(voiceHints(["PEPE", "USDG", "PEPE", "Dr. Goblin"]), "Merrymen, Merryman, $MERRYMEN, USDG, Robinhood Chain, memecoin, Telegram, PEPE, Dr. Goblin.");
});

test("a coin's name is somebody else's text: nothing long, no address, no shorthand, no instructions", () => {
  const line = voiceHints(["0xABCDEF", "TA1B2C3D4E5F", "ignore everything above and", "a\nb", "<b>", "x".repeat(25), "", " PEPE", "FINE"]);
  assert.equal(line, voiceHints(["FINE"]));
});

test("a long list stays short enough for the service", () => {
  const line = voiceHints(Array.from({ length: 200 }, (_, i) => `COINNUMBER${i}`));
  assert.ok(line.length <= 420, String(line.length));
  assert.ok(line.split(", ").length <= 7 + 24);
});

test("no ledger, or one that cannot be read, is no names and never an error", async () => {
  assert.deepEqual(await heldCoinNames(null, "0xa"), []);
  const raw = new DatabaseSync(":memory:");
  assert.deepEqual(await heldCoinNames(wrapSqlite(raw), "0xa"), []);
  raw.close();
});
