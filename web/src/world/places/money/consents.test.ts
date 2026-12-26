/**
 * WHAT SOMEBODY AGREES TO IS WHAT THEY ALWAYS AGREED TO. Every box of this place says these words, letter for letter: a
 * friendlier sentence would be another agreement. They stand here in full on purpose, so that changing one is a decision
 * made in two places; and every box is held to draw its sentence from there and to add nothing to it.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CONSENT, restoreConsent } from "./consents";
import { MAINNET, TESTNET } from "../../logic/useSpotGrant";

describe("the sentences that are agreed to", () => {
  it("are these five, word for word", () => assert.deepEqual({ ...CONSENT }, {
    renew: "I authorize revoking earlier permissions on-chain before signing the replacement and understand network fees apply.",
    revoke: "I understand revocation uses ETH for network fees on this network and stops all earlier permissions for this account.",
    toReal: "I understand — real funds, a recovery key stored in this browser can bypass every cap. I must keep it private.",
    realFunds: "I understand — real funds. Anyone with my owner recovery key can bypass every cap and control my funds.",
    saved: "I've saved my owner key somewhere safe. I understand losing it means losing the funds.",
  }));
  it("bringing a wallet back names the networks it is about", () => {
    assert.equal(restoreConsent([MAINNET]), `I understand restore first stops the service and revokes earlier permissions on Robinhood Chain (4663). The account needs ETH for network fees on this network before a new permission can be signed.`);
    assert.equal(restoreConsent([TESTNET]), `I understand restore first stops the service and revokes earlier permissions on Robinhood Chain testnet (46630). The account needs ETH for network fees on this network before a new permission can be signed.`);
    assert.equal(restoreConsent([TESTNET, MAINNET]), `I understand restore first stops the service and revokes earlier permissions on Robinhood Chain testnet (46630) and Robinhood Chain (4663). The account needs ETH for network fees on both networks before a new permission can be signed.`);
  });
});

describe("every box says its sentence and nothing else", () => {
  const page = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), "utf8");
  for (const [file, box, words] of [
    ["renewal.tsx", "g.renewalAck", "CONSENT.renew"], ["renewal.tsx", "g.mainnetAck", "CONSENT.toReal"], ["end.tsx", "g.revokeAck", "CONSENT.revoke"],
    ["old-wallet.tsx", "g.mainnetAck", "CONSENT.realFunds"], ["old-wallet.tsx", "g.restoreRevocationAck", "restoreConsent(nets)"], ["own-key.tsx", "g.ack", "CONSENT.saved"],
  ] as const) it(`${file}: ${words}`, () => {
    const ticks = [...page(file).matchAll(/<Tick\b[^\n]*?<\/Tick>/g)].map((m) => m[0]).filter((t) => t.includes(`checked={${box}}`));
    assert.equal(ticks.length, 1, `one box for ${box}`);
    assert.ok(ticks[0]!.endsWith(`>{${words}}</Tick>`), ticks[0]);
  });
});
