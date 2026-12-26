import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { mayHaveGone, NOTHING_LEFT } from "./may-have-gone";

const CLIENT = readFileSync(new URL("../../lib/recover-client.ts", import.meta.url), "utf8");
const ENGINE = readFileSync(new URL("../../../../worker/src/recover.ts", import.meta.url), "utf8");
/** Where the sweep to the owner's address is sent; a vault's own step, earlier, only moves coins into the account. */
const SEND = "const userOpHash = await client.sendUserOperation(";
const thrown = (source: string, words: string) =>
  [...source.matchAll(/(?:throw new (?:Error|Unheard)\(\s*(?:body\.error \?\? )?|const fail = [^{]*\{\s*throw new Error\(\s*)["`]/g)]
    .filter((m) => source.startsWith(words, m.index + m[0].length)).map((m) => m.index);

describe("nothing was sent, or I don't know", () => {
  it("every known sentence is thrown before the send, or is the chain's own no", () => {
    assert.equal(ENGINE.split(SEND).length, 2, "one place sends to the owner's address");
    const send = ENGINE.indexOf(SEND);
    for (const words of NOTHING_LEFT) {
      const inEngine = thrown(ENGINE, words), inClient = thrown(CLIENT, words);
      assert.ok(inEngine.length + inClient.length > 0, `nothing throws "${words}" any more`);
      for (const at of inEngine) assert.equal(at < send, !words.startsWith("recovery UserOp reverted"), words);
      // The ticket is asked for before the engine is called, so it is before any send.
      for (const _ of inClient) assert.ok(CLIENT.indexOf("await getRecoveryTicket(w);") < CLIENT.indexOf("return recoverFunds({"));
      assert.equal(mayHaveGone(new Error(`${words}0xabc`)), false, words);
      assert.equal(mayHaveGone(`${words}0xabc`), false, "and as the server's answer");
    }
  });

  it("a first step without an answer is not the last one without an answer", () => {
    assert.equal(mayHaveGone(new Error("a first step was sent, operation 0xabc, and no answer has come yet. Nothing has left your account and nothing else was sent.")), false);
    assert.equal(mayHaveGone(new Error("the recovery was sent, operation 0xabc, and no answer has come yet. Look at the destination before you try again.")), true);
    assert.ok(ENGINE.includes("`the recovery was sent, operation ${") && ENGINE.indexOf("`the recovery was sent, operation ${") > ENGINE.indexOf(SEND));
  });

  it("anything else is not known: a lost connection, a wait that ran out, an answer without words", () => {
    for (const e of [new TypeError("Failed to fetch"), new Error("Timed out while waiting for User Operation"), new Error("HTTP request failed."), undefined, null, "", "recovery failed."]) {
      assert.equal(mayHaveGone(e), true, String(e));
    }
  });
});
