import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { linkOf, ownWords } from "./own-words";

const row = (o: Record<string, unknown> = {}) => ({ description: "", twitter: "", telegram: "", website: "", logo: "", bare: false, ...o });

describe("a link in a coin is named by where it leads", () => {
  it("on X and Telegram with the account, elsewhere with the whole host", () => {
    assert.deepEqual(linkOf("https://x.com/wisp_coin?s=21"), { kind: "x", shown: "x.com/wisp_coin", href: "https://x.com/wisp_coin?s=21" });
    assert.deepEqual([linkOf("https://twitter.com/wisp")!.kind, linkOf("https://t.me/+AbC-1")!.shown, linkOf("https://www.wisp.fun/about/us")!.shown], ["x", "t.me/+AbC-1", "www.wisp.fun"]);
    // The field may have been called "twitter": what counts is the address.
    assert.equal(ownWords(row({ twitter: "https://claim-your-wisp.example.com/x.com" }))!.links[0]!.kind, "site");
    assert.equal(linkOf("https://x.com.claim.example.com/wisp")!.shown, "x.com.claim.example.com"); assert.equal(linkOf("https://x.com.claim.example.com/wisp")!.kind, "site");
  });
  it("letters that only look like others are written as what they are", () => assert.match(linkOf("https://\u0445.com/wisp")!.shown, /^xn--/));
  it("an account that is no plain word is not written out", () => assert.equal(linkOf("https://x.com/%F0%9F%98%80%20free")!.shown, "x.com"));
  it("whatever is not https, has a name before the host, or leads to no real host is no link", () => {
    for (const no of ["http://x.com/wisp", "javascript:alert(1)", "data:text/html,hi", "//x.com/wisp", "/money", "@wisp", "x.com/wisp", "https://", "https://x.com@wisp.example.com/", "https://a:b@wisp.example.com/", "https://localhost/a", "https://127.0.0.1/a", "https://[::1]/a", "https://wisp", "", null, 7]) assert.equal(linkOf(no), null, String(no));
  });
});

describe("what a maker wrote", () => {
  it("is theirs, without letters that hide or turn the line", () => assert.equal(ownWords(row({ description: " A light\u202E in\u0000 the\nmarsh " }))!.says, "A light in the marsh"));
  it("nothing is said to be missing when the chain did not answer", () => { assert.equal(ownWords(row()), null); assert.equal(ownWords({}), null); });
  it("silence is a claim, and only the server makes it", () => assert.deepEqual(ownWords(row({ bare: true, logo: "ipfs://a" })), { says: null, links: [], silent: true }));
  it("a picture alone says that the words were read, and says no more", () => assert.deepEqual(ownWords(row({ logo: "ipfs://a" })), { says: null, links: [], silent: false }));
  it("one address is one link, wherever it was written", () => assert.equal(ownWords(row({ website: "https://x.com/wisp", twitter: "https://x.com/wisp" }))!.links.length, 1));
});
