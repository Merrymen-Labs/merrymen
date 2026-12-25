/**
 * A REFUSAL AN OWNER CANNOT ACT ON IS A DEAD END.
 *
 * A beta owner hit "this permission set is too wide to install" and could not
 * get out of it. The sentence told them to "remove some custom tokens, or turn
 * off a venue you are not using" — and on chain 4663 the largest removable item,
 * the class vault, CANNOT be turned off, because `sealedClassFactory` falls back
 * to the chain's own factory and the settings field can only override the
 * address, never clear it. So the one lever it named was the one lever they did
 * not have, and the screen offered them nothing to click.
 *
 * The remedy rides with the refusal, wherever it is raised or told, and it
 * leads to the coins that were ADDED BY THEIR ADDRESS: those are what the
 * signature carries. The list of what an agent buys is another list, and
 * shortening it makes no permission smaller. It has to work for somebody who
 * has no agent, too: they are refused BECAUSE they have no signable grant, so a
 * remedy behind one would be circular.
 */
import "../world/places/money/stand-in-privy";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { isWallTooWide, WALL_TOO_WIDE, wallShape, wallSignable } from "@merrymen/core";
import { buildCallPermissions } from "../../../packages/core/src/wall";
import { openHouse, OWNER_A, type House } from "../world/places/settings/stand-in";
import { open } from "../world/stand-in";

const WORLD = new URL("../world/", import.meta.url), ADDED = "/settings#token", LIST = "/settings#trading-basket";
/** The wall of an owner who added `n` coins, through the actual builder. */
const shape = (n: number) => wallShape(buildCallPermissions({ perTradeUsdg: 25, dailyUsdg: 100, maxDrawdownPct: 5 } as never, "0x05a198A677Fbcd8f5c168d397Fa7ef5eB6D65487", {
  extraTokens: Array.from({ length: n }, (_, i) => ({ symbol: `T${i}`, address: `0x${(i + 0x1000).toString(16).padStart(40, "0")}`, decimals: 18 })),
} as never) as never);

describe("the too-wide refusal carries its own remedy", () => {
  it("the marker is what surfaces key on, not a sentence fragment", () => {
    // Matching on prose is how a remedy quietly stops appearing the day somebody
    // rewords the copy.
    assert.ok(isWallTooWide(`${WALL_TOO_WIDE}: installing it would need about 15,980,519 gas`));
    assert.equal(isWallTooWide("couldn't reach the server to re-arm this wallet."), false);
    assert.equal(isWallTooWide(null), false);
    assert.equal(isWallTooWide(undefined), false);
  });

  it("A REAL REFUSAL IS RECOGNISED BY IT — the two are not allowed to drift", () => {
    const refused = wallSignable(shape(40), { deploying: true });
    assert.equal(refused.ok, false);
    if (!refused.ok) assert.ok(isWallTooWide(refused.why), "the product's own message must match");
  });

  it("it is the added coins that make it too wide, and it says how many have to go", () => {
    const refused = wallSignable(shape(40), { deploying: true, basket: { count: 40, shapeWith: shape } });
    assert.equal(refused.ok, false);
    if (refused.ok) return;
    assert.ok(refused.maxTokens !== null && refused.removeAtLeast === 40 - refused.maxTokens);
    assert.match(refused.why, new RegExp(`Remove at least ${refused.removeAtLeast} custom tokens?, then sign again`));
    assert.equal(wallSignable(shape(refused.maxTokens!), { deploying: true }).ok, true, "and that many is enough");
  });

  it("WHAT IS SIGNED TAKES THOSE COINS, and nowhere the list of what the agent buys", () => {
    for (const hook of ["useSpotGrant", "useCreate"]) {
      const src = readFileSync(new URL(`logic/${hook}.ts`, WORLD), "utf8"), given = [...src.matchAll(/extraTokens:\s*([^\n]*)/g)].map((m) => m[1]!);
      assert.ok(given.length, hook); for (const g of given) { assert.match(g, /^(customTokens|freshTokens|\[\.\.\.\(\(settings\.values\.customTokens)/, `${hook}: ${g.slice(0, 60)}`); assert.doesNotMatch(g, /basket/i); }
    }
  });
});

describe("wherever it can be raised, the way out stands beside it", () => {
  const drawings = (readdirSync(WORLD, { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx") && readFileSync(new URL(f, WORLD), "utf8").includes("isWallTooWide(")).sort();
  it("making one, starting again, renewing, bringing an old one back, and what an assistant set up", () => {
    assert.deepEqual(drawings, ["places/first/yes.tsx", "places/home/start-deal.tsx", "places/money/old-wallet.tsx", "places/money/renewal.tsx", "places/outside/Setup.tsx"]);
  });
  for (const f of drawings) it(f, () => {
    // Four panels once raised it and two had the way out; counting those two missed the rest. So each is held on its own.
    for (const [, near] of readFileSync(new URL(f, WORLD), "utf8").matchAll(/isWallTooWide\([\w.]+\)([^\n]{0,160})/g)) assert.match(near!, /href="\/settings#token"/, `${f} must lead to the coins that were added`);
  });
});

describe("wherever an agent says that its permission covers too much", () => {
  for (const at of ["/home", "/agent", "/money", "/grant"]) it(at, async () => {
    const p = await open(at, { status: { mode: "idle", liveBlocker: "grant-too-wide" } });
    try {
      const doors = [...p.container.querySelectorAll<HTMLAnchorElement>(".fhill a[href^='/settings']")].map((a) => a.getAttribute("href"));
      assert.ok(doors.includes(ADDED), `${at}: ${doors.join(" ")} in ${p.hill()}`); assert.ok(!doors.includes(LIST), `${at} leads to the list, which changes nothing about it`);
    } finally { await p.done(); }
  });
});

describe("and what stands there works without an agent", () => {
  let house: House; before(async () => { house = await openHouse(); }); after(() => house.close());
  const COINS = ["CATE", "DOGE"].map((symbol, i) => ({ symbol, address: `0x${"0".repeat(38)}c${i + 1}`, decimals: 18 }));
  it("each coin that was added can be taken off, and then the signature carries one less", async () => {
    await house.store(OWNER_A, { strategy: "even-keel", customTokens: COINS, basketSymbols: ["AAPL", "CATE"] });
    const p = await house.open(ADDED, { none: true });
    try {
      await p.press("Take CATE off"); await p.press("Keep"); assert.deepEqual(p.puts(), [{ customTokens: [COINS[1]], basketSymbols: ["AAPL"], owner: OWNER_A }]);
      assert.deepEqual((await house.stored()).customTokens, [COINS[1]]);
    } finally { await p.done(); }
  });
  it("while taking it off the list alone leaves the permission as wide as it was", async () => {
    await house.store(OWNER_A, { strategy: "even-keel", customTokens: COINS, basketSymbols: ["AAPL", "CATE"] });
    const p = await house.open(LIST, { none: true });
    try { await p.press(/^Take out CATE/); await p.press("Keep"); assert.deepEqual((await house.stored()).customTokens, COINS); } finally { await p.done(); }
  });
});
