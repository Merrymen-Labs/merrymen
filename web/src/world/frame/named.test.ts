/**
 * WHAT THE PAGE NAMES IS WHAT IT WILL NEED. Next writes down for every `import()` which pieces it brings, under the file it
 * stands in and the address it asks for. Move one of them and the page would quietly name nothing: so each is looked up here.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { ENGINE, lists, MAKING, PLACES, SCENERY, scripts, STRANGER } from "./named";

const SRC = path.resolve(__dirname, "../..");
test("every piece that is named is really asked for there", () => {
  for (const key of [ENGINE, STRANGER, MAKING, ...(["home", "market", "agents", "money", "settings"] as const).flatMap((p) => [...PLACES(p), ...SCENERY[p]])]) {
    const [file, at] = key.split(" -> ") as [string, string]; assert.ok(readFileSync(path.join(SRC, file), "utf8").includes(`import("${at}")`), key);
    assert.ok([".ts", ".tsx", "/index.tsx"].some((end) => existsSync(path.resolve(path.dirname(path.join(SRC, file)), at) + end)), key);
  }
});

const files = (...names: string[]) => ({ files: names.map((n) => `static/chunks/${n}`) });
const list = { [ENGINE]: files("three.js", "world.js"), [STRANGER]: files("visitor.js", "shared.js"), [MAKING]: files("first.js"), [PLACES("market")[0]!]: files("market.js", "shared.js", "market.css"), [SCENERY.market[0]!]: files("fair.js", "world.js"), "somewhere/else.ts -> ./far": files("far.js") };
const at = (...names: string[]) => names.map((n) => `/_next/static/chunks/${n}`);
test("the page comes before what draws it, and nothing is named twice", () => {
  assert.deepEqual(scripts({ route: "/(app)/markets", reactLoadableManifest: list }, true), at("market.js", "shared.js", "three.js", "world.js", "fair.js"));
  assert.deepEqual(scripts({ route: "/(app)/t/[token]", assetPrefix: "https://files.example.test", reactLoadableManifest: list }, false)[0], "https://files.example.test/_next/static/chunks/market.js");
});
test("a stranger's first page brings whoever traded last, and nobody else's does", () => {
  const home = { route: "/(app)/home", reactLoadableManifest: list };
  assert.deepEqual(scripts(home, true), at("visitor.js", "shared.js", "three.js", "world.js")); assert.deepEqual(scripts(home, false), at("three.js", "world.js")); assert.equal(lists(home, true).length, 1); assert.deepEqual(lists(home, false), []);
  assert.deepEqual(scripts({ ...home, route: "/(app)/create" }, true), at("first.js", "three.js", "world.js")); assert.deepEqual(lists({ ...home, route: "/(app)/create" }, true), []);
  assert.deepEqual(lists({ ...home, route: "/(app)" }, true).length, 1, "the bare address is Home as well");
});
test("where Next keeps no such list the page is as slow as before and nothing breaks", () => { assert.deepEqual(scripts(undefined, true), []); assert.deepEqual(scripts({ route: "/(app)/home" }, true), []); });
