import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";
import { NextResponse } from "next/server";
import { thesesMemo, THESES_CACHE_CONTROL } from "@/lib/theses-memo";
import type { ReadThesesOptions } from "@/lib/read-theses";
import { sharedJson } from "@/lib/shared-json";
import { walletNotSupported } from "@/lib/route-guard";

function handler(readTheses: (options?: ReadThesesOptions) => Promise<unknown>) {
  const source = readFileSync(new URL("./route.ts", import.meta.url), "utf8");
  const javascript = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports: Partial<typeof import("./route")> = {};
  const require = (name: string) => {
    if (name === "next/server") return { NextResponse };
    if (name === "@/lib/route-guard") return { walletNotSupported };
    if (name === "@/lib/read-theses") return { readTheses };
    if (name === "@/lib/shared-json") return { sharedJson };
    if (name === "@/lib/theses-memo") return { thesesMemo, THESES_CACHE_CONTROL };
    throw new Error(`Unexpected route dependency: ${name}`);
  };
  new Function("require", "module", "exports", javascript)(require, { exports }, exports);
  assert.ok(exports.GET);
  return exports.GET;
}

test("activity and enriched feed keep separate single-flight memos and the same freshness contract", async () => {
  const calls: (ReadThesesOptions | undefined)[] = [];
  const GET = handler(async (opts) => {
    calls.push(opts);
    return { source: "sqlite", theses: [{ postId: "same", realizedPct: opts?.figures === false ? null : 25 }], tradesComplete: true };
  });
  const request = new Request("https://example.test/api/theses?view=activity");
  const [full, activity] = await Promise.all([GET(new Request("https://app.merrymen.dev/api/theses")), GET(request)]);
  assert.equal(full.headers.get("cache-control"), THESES_CACHE_CONTROL);
  assert.equal(activity.headers.get("cache-control"), THESES_CACHE_CONTROL);
  assert.equal((await full.json()).theses[0].realizedPct, 25);
  const body = await activity.json();
  assert.equal(body.figuresIncluded, false);
  assert.equal(body.theses[0].realizedPct, null);
  assert.equal(body.theses[0].postId, "same");
  assert.deepEqual(calls, [undefined, { figures: false }]);
  await Promise.all([GET(new Request("https://app.merrymen.dev/api/theses")), GET(request)]);
  assert.equal(calls.length, 2, "one memo per response shape, no cross-contamination");
});

const post = (n: number) => ({ postId: `p${n}`, at: 1000 - n });

test("the newest real trades: as many as asked for, five when nobody says, twenty at most", async () => {
  const calls: (ReadThesesOptions | undefined)[] = [];
  const GET = handler(async (opts) => {
    calls.push(opts);
    return { source: "sqlite", theses: Array.from({ length: opts?.real ? 20 : 3 }, (_, n) => post(n)), tradesComplete: true };
  });
  const ask = async (query: string) => (await (await GET(new Request(`https://app.example.test/api/theses${query}`))).json()) as { theses: { postId: string }[]; tradesComplete: boolean; figuresIncluded?: boolean };
  const count = async (query: string) => (await ask(query)).theses.length;
  assert.deepEqual((await ask("?real=1&limit=2")).theses, [post(0), post(1)], "from the newest");
  assert.deepEqual([await count("?real=1"), await count("?real=1&limit=20"), await count("?real=1&limit=99")], [5, 20, 20]);
  for (const nonsense of ["", "0", "-3", "1.5", "5e1", "all", "1000", " 7"]) assert.equal(await count(`?real=1&limit=${encodeURIComponent(nonsense)}`), 5, `"${nonsense}"`);
  assert.equal((await ask("?real=1&limit=20")).tradesComplete, true);
  assert.equal((await ask("?real=1&limit=19")).tradesComplete, false, "cut to the number asked for is not all there are");
  assert.equal((await ask("?real=1")).figuresIncluded, false);
  assert.deepEqual(calls, [{ real: true, limit: 20 }], "one read for every number, and none of the others'");
  // Nothing else changes: not without the word, not for another word.
  assert.deepEqual([await count(""), await count("?limit=1"), await count("?real=0"), await count("?real=true")], [3, 3, 3, 3]);
  assert.deepEqual(calls, [{ real: true, limit: 20 }, undefined]);
});

test("real trades that could not be read are asked for again, and never said to be none", async () => {
  let reads = 0;
  const GET = handler(async () => (++reads, { source: "none", theses: [], tradesComplete: false }));
  const ask = async () => (await GET(new Request("https://app.example.test/api/theses?real=1"))).json();
  assert.deepEqual(await ask(), { source: "none", theses: [], tradesComplete: false, figuresIncluded: false });
  await ask();
  assert.equal(reads, 2);
});
