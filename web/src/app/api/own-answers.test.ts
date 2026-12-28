/**
 * WHAT IS SAID TO ONE PERSON IS KEPT BY NOBODY, asked through the real routes: an owner's own answer, what a visitor gets at
 * the same address, and a question that is refused. These routes have one way to answer (route-guard.ts, ownAnswer), so a
 * branch that is written later says it too. /api/alpha is held to it by alpha/gate.test.ts.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, mock, test } from "node:test";
import { openTestInstall, OWNER_A, type TestInstall } from "@/lib/route-testing";
import * as session from "./auth/session/route";
import * as circle from "./circle/route";
import * as deposits from "./deposits/route";
import * as depositPrice from "./deposits/price/route";
import * as follow from "./follow/route";
import * as holder from "./holder/route";
import * as ceiling from "./orders/ceiling/route";
import * as news from "./news/route";
import * as orders from "./orders/route";
import * as scoreboard from "./scoreboard/route";
import * as settings from "./settings/route";
import * as telegram from "./telegram/route";
import * as tier from "./tier/route";
import * as tour from "./tour/route";
import * as xProof from "./x-proof/route";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Handlers = Partial<Record<Method, (req: Request) => Promise<Response>>>;
/** Each route, and what an owner asks it that it answers with 200. */
const ROUTES: [string, Handlers, string][] = [
  ["auth/session", session, ""], ["circle", circle, ""], ["deposits", deposits, ""], ["deposits/price", depositPrice, "?source=eth-base&amount=1"], ["follow", follow, ""], ["holder", holder, `?holder=0x${"4d".repeat(20)}`], ["news", news, ""], ["orders", orders, ""], ["orders/ceiling", ceiling, ""],
  ["scoreboard", scoreboard, ""], ["settings", settings, ""], ["settings", settings, "?wallet=perps"], ["telegram", telegram, ""], ["tier", tier, ""], ["tour", tour, ""], ["x-proof", xProof, "?handle=merrymen"],
];
let it: TestInstall;
before(async () => {
  it = await openTestInstall(["MERRYMEN_PERPS", "MERRYMEN_RELAY_KEY"]); it.hosted(true);
  mock.method(console, "warn", () => {}); mock.method(console, "error", () => {}); mock.method(globalThis, "fetch", async () => { throw new Error("no network in this test"); });
});
after(() => { mock.restoreAll(); it.close(); });

for (const [name, handlers, query] of ROUTES) {
  test(`/api/${name}${query.replace(/0x\w+/, "0x…")}: whatever it says, and to whom, is kept by nobody`, async () => {
    const mine = await handlers.GET!(it.request(`/api/${name}${query}`, OWNER_A)); assert.equal(mine.status, 200, JSON.stringify(await mine.json())); assert.equal(mine.headers.get("cache-control"), "private, no-store");
    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"] as const) for (const as of [OWNER_A, null]) for (const body of method === "GET" ? [undefined] : ["{}", "not JSON"]) {
      const res = await handlers[method]?.(it.request(`/api/${name}`, as, { method, body })); if (!res) continue;
      assert.equal(res.headers.get("cache-control"), "private, no-store", `${method} ${as ? "by an owner" : "by a visitor"}, ${body ?? "no body"}: ${res.status}`);
    }
  });
}

test("and there is no other way to answer in them", () => {
  for (const [name] of ROUTES) assert.doesNotMatch(readFileSync(new URL(`./${name}/route.ts`, import.meta.url), "utf8"), /\bResponse(?:\.json|\.redirect)?\(|NextResponse\.\w+\(/, name);
});
