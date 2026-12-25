/** WHAT SOMEBODY AGREES TO IS WHAT THEY ALWAYS AGREED TO. Every box of this place says the words of the page it comes from, letter for letter; a friendlier sentence would be another agreement. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CONSENT, restoreConsent } from "./consents";
import { MAINNET, TESTNET } from "../../logic/useSpotGrant";

const PAGE = readFileSync(new URL("../../../terminal/screens/Wallet.tsx", import.meta.url), "utf8").replace(/&apos;|&rsquo;/g, "'").replace(/\s+/g, " ");
describe("the sentences that are agreed to", () => {
  for (const [name, words] of Object.entries(CONSENT)) it(`${name} is the old one, word for word`, () => assert.ok(PAGE.includes(words), `"${words}" is not on the old page`));
  it("bringing a wallet back names the networks it is about", () => {
    assert.match(PAGE, /I understand restore first stops the service and revokes earlier permissions on \{restoreNetworks\.map\(network => network === MAINNET \? "Robinhood Chain \(4663\)" : "Robinhood Chain testnet \(46630\)"\)\.join\(" and "\)\}\. The account needs ETH for network fees on \{restoreNetworks\.length > 1 \? "both networks" : "this network"\} before a new permission can be signed\./);
    assert.equal(restoreConsent([MAINNET]), `I understand restore first stops the service and revokes earlier permissions on Robinhood Chain (4663). The account needs ETH for network fees on this network before a new permission can be signed.`);
    assert.equal(restoreConsent([TESTNET, MAINNET]), `I understand restore first stops the service and revokes earlier permissions on Robinhood Chain testnet (46630) and Robinhood Chain (4663). The account needs ETH for network fees on both networks before a new permission can be signed.`);
  });
});
