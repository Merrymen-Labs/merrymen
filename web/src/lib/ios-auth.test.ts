import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { IOS_AUTH_URL, iosAuthReturnUrl } from "./ios-auth";

describe("the way back from X into the iPhone app", () => {
  const app = "https://app.merrymen.dev", phone = "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MerrymenShell/1 (ios; 1.0.0; return)";
  it("is asked for by a build that can take it, on the real address alone", () => {
    assert.equal(iosAuthReturnUrl(app, phone), IOS_AUTH_URL);
    for (const [origin, agent] of [
      ["https://other.example", phone], [app, "Mozilla/5.0"], [app, phone.replace("; return", "")], [app, "x MerrymenShell/1 (android; 1.0.0; return)"], [app, "x MerrymenShell/10 (ios; 1.0.0; return)"],
    ]) assert.equal(iosAuthReturnUrl(origin!, agent!), undefined);
  });
  it("is an address that only our own app is given, so its page passes nothing on", () => {
    const page = readFileSync(new URL("../app/auth/ios/page.tsx", import.meta.url), "utf8");
    assert.doesNotMatch(page, /searchParams|redirect|privy_oauth|dev\.merrymen\.app:/);
  });
});
