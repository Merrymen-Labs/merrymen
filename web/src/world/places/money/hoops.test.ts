/** WHICH HOOP IT IS AT, told by the sentences the signing really says; a sentence that is gone from the code fails here first. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { brokeAt, hoopAt, hoopWord, type HoopWord } from "./hoops";

const read = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"), CODE = ["lib/session.ts", "lib/permission-revocation.ts", "lib/verified-adapter.ts", "world/logic/useSpotGrant.ts"].map(read).join("\n");
/** Everything a renewal says, from the first sentence to the last, with the hoop it lights and what is said there. */
const WAY: [string, number, HoopWord | null][] = [
  ["checking your permission…", 0, "hoChecking"], ["checking the supported curve adapter deployment…", 0, "hoChecking"], ["supported curve adapter deployment checked.", 0, "hoChecking"], ["deriving your smart account…", 0, "hoChecking"], ["checking the class vault factory…", 0, "hoChecking"], ["locating your class vault…", 0, "hoChecking"],
  ["Preparing an owner-authorized revocation. This transaction uses network fees.", 2, "hoPreparing"], ["Refreshing network fees for the same revocation. Approve with your owner wallet.", 2, "hoFee"], ["Submitting the saved revocation operation…", 2, "hoSending"], ["Waiting for the revocation receipt. Your wallet and recovery access are kept.", 2, "hoChain"], ["Confirming permission invalidation on-chain. No replacement permission has been signed.", 2, "hoSure"],
  ["deriving your smart account…", 3, "hoMaking"], ["re-deriving your smart account from the owner key…", 3, "hoMaking"], ["sealing the permission grant…", 3, "hoMaking"], ["linking this wallet to your account…", 3, "hoTying"], ["handing the grant to the worker…", 4, "hoHanding"],
];
describe("the five hoops", () => {
  it("every sentence here is one the code still says", () => { for (const [s] of WAY) assert.ok(CODE.includes(s), s); });
  it("are lit in their order, and none before its step", () => { let at = 0; for (const [s, hoop, word] of WAY) { at = hoopAt(s, at); assert.equal(at, hoop, s); assert.equal(hoopWord(s, at), word, s); } });
  it("a second ending, on the other network, does not go back", () => { let at = 0; for (const [s] of [...WAY.slice(0, 11), ...WAY.slice(6, 11)]) at = hoopAt(s, at); assert.equal(at, 2); });
  it("sentences nobody saw don't hold it back: handing over is the last one, whatever came before", () => { assert.equal(hoopAt("handing the grant to the worker…", 0), 4); assert.equal(hoopAt("sealing the permission grant…", 0), 3); assert.equal(hoopAt("deriving your smart account…", 0), 0); });
  it("silence moves nothing, and an unknown sentence is shown as it came", () => { assert.equal(hoopAt(null, 3), 3); assert.equal(hoopWord(null, 3), null); assert.equal(hoopWord("no room in this permission for the agent to buy its own energy — $MERRYMEN can still be sent to it directly", 3), null); });
});
describe("which one broke", () => {
  const first = { kept: "This attempt kept your existing permission unchanged. ", stopped: "The service accepted the stop request. ", ended: "Earlier permissions were revoked, but a replacement was not activated. " };
  it("is told by the first words of the error, and those are the hook's", () => { for (const w of Object.values(first)) assert.ok(CODE.includes(w), w); assert.equal(brokeAt(`${first.kept}No ETH.`, 0), 0); assert.equal(brokeAt(`${first.stopped}Not approved.`, 2), 2); assert.equal(brokeAt(`${first.ended}Not signed.`, 2), 3); assert.equal(brokeAt(`${first.ended}Lost.`, 4), 4); });
  it("without first words it is the stop, or the handing over", () => { assert.equal(brokeAt("The service did not confirm the stop request. Your wallet and recovery access were kept; try again.", 0), 1); assert.equal(brokeAt("the server refused the renewed grant", 4), 4); assert.equal(brokeAt("the server refused the renewed grant", 0, true), 4, "a new one that nobody holds was refused, even if no sentence was seen"); });
});
