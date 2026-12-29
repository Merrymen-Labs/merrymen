/** A public answer as bytes: written once, readable in every browser, and honest about its age. */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { gunzipSync } from "node:zlib";
import { get } from "node:http";
import { test } from "node:test";
import nextConfig, { JSON_ROUTES } from "../../next.config.mjs";
import type { Shared } from "./shared-answer";
import { ownJson, sharedJson, unreadJson } from "./shared-json";

const CACHE = "public, max-age=5, s-maxage=5";
const fresh = <T,>(value: T, ageMs = 0): Shared<T> & { value: T } => ({ value, ageMs, state: "fresh" });
const long = () => ({ rows: Array.from({ length: 400 }, (_, i) => ({ id: i, words: "the same words again" })) });
const API = new URL("../app/api/", import.meta.url), WEB = new URL("../", import.meta.url);
const code = (dir: URL) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f)).map((f) => [f, readFileSync(new URL(f.split("/").map(encodeURIComponent).join("/"), dir), "utf8")] as const);

/** What is sent goes through Next's own hands here, in the order of a real answer: its pressing, the headers of the config, and what it lets through of a route's own. */
async function asSent(answer: () => Response | Promise<Response>, type: string | null, accept: string) {
  const load = createRequire(import.meta.url), { sendResponse } = load("next/dist/server/send-response"), { NodeNextRequest, NodeNextResponse } = load("next/dist/server/base-http/node"), press = load("next/dist/compiled/compression")();
  const server = createServer((req, res) => { press(req, res, () => {}); if (type) res.setHeader("Content-Type", type); void Promise.resolve(answer()).then((a) => sendResponse(new NodeNextRequest(req), new NodeNextResponse(res), a)); });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    return await new Promise<{ encoding: string | undefined; sent: Buffer }>((ok, no) => get({ port: (server.address() as AddressInfo).port, headers: { "accept-encoding": accept } }, (res) => { const parts: Buffer[] = []; res.on("data", (d: Buffer) => parts.push(d)).on("end", () => ok({ encoding: res.headers["content-encoding"], sent: Buffer.concat(parts) })).on("error", no); }).on("error", no));
  } finally { server.close(); }
}

test("what reaches a browser is what was written, and a tenth of its size", async () => {
  const value = long(), text = Buffer.from(JSON.stringify(value));
  const got = await asSent(() => sharedJson(fresh(value), CACHE), "application/json", "gzip, deflate, br, zstd");
  assert.equal(got.encoding, "gzip", "said by the header, or every browser reads rubbish");
  assert.ok(got.sent.length < text.length / 10, `${got.sent.length} of ${text.length}`);
  assert.deepEqual(gunzipSync(got.sent), text);
  const plain = await asSent(() => sharedJson(fresh(value), CACHE), "application/json", "identity");
  assert.equal(plain.encoding, undefined);
  assert.deepEqual(plain.sent, text);
  // Without the config's word it is sent whole. That is dear, but it can be read.
  const whole = await asSent(() => ownJson(value), null, "gzip, deflate, br, zstd");
  assert.equal(whole.encoding, undefined);
  assert.deepEqual(whole.sent, text);
});

test("no route presses its own answer: Next takes the word that says so off again", async () => {
  const pressed = await asSent(() => new Response("x".repeat(2_000), { headers: { "Content-Encoding": "br", "Content-Type": "application/json" } }), "application/json", "br");
  assert.notEqual(pressed.encoding, "br", "Next lets the header through now: then this rule may be looked at again");
  assert.deepEqual(code(WEB).filter(([, s]) => /["'`]content-encoding["'`]\s*[:,]/i.test(s)).map(([f]) => f), []);
});

test("every route that hands out a shared answer is named in the config, and only routes that speak nothing but JSON", async () => {
  const matches = (path: string) => JSON_ROUTES.some((r) => new RegExp(`^${r.replace(/:[a-z]+/g, "[^/]+")}$`).test(path));
  const routes = code(API).filter(([f]) => f.endsWith("route.ts")).map(([f, s]) => [`/api/${f.replace(/\/?route\.ts$/, "")}`, s] as const);
  const shared = routes.filter(([, s]) => /from "@\/lib\/(shared-json|public-board|theses-memo)"/.test(s));
  assert.ok(shared.length >= 8, `${shared.length} found`);
  assert.deepEqual(shared.filter(([path]) => !matches(path)).map(([path]) => path), []);
  for (const r of JSON_ROUTES) assert.ok(routes.some(([path]) => new RegExp(`^${r.replace(/:[a-z]+/g, "[^/]+")}$`).test(path)), `${r} is no route`);
  assert.deepEqual(routes.filter(([path, s]) => matches(path) && /["'`]content-type["'`]\s*[:,]\s*(?!["'`]application\/json)/i.test(s)).map(([path]) => path), []);
  const said = (await nextConfig.headers!()).filter((h) => h.headers.some((x) => x.key === "Content-Type"));
  assert.deepEqual(said.map((h) => h.source), JSON_ROUTES);
  assert.equal(nextConfig.compress ?? true, true, "nothing else presses them");
});

test("a thousand askers cost one writing", async () => {
  let written = 0;
  const value = { ...long(), toJSON() { written += 1; return { rows: "x".repeat(5_000) }; } };
  await Promise.all(Array.from({ length: 1_000 }, () => Promise.resolve(sharedJson(fresh(value), CACHE))));
  assert.equal(written, 1);
});

test("it says how old it is, and a late one is stored by nobody", async () => {
  const value = { rows: [1] };
  assert.equal((await sharedJson(fresh(value), CACHE)).headers.get("age"), null);
  assert.equal((await sharedJson(fresh(value, 3_400), CACHE)).headers.get("age"), "3");
  const late = await sharedJson({ value, ageMs: 300_900, state: "old" }, CACHE);
  assert.equal(late.headers.get("cache-control"), "no-store");
  assert.deepEqual(await late.json(), { rows: [1], readAgoS: 300 });
  assert.deepEqual(await (await sharedJson(fresh(value), CACHE)).json(), { rows: [1] }, "the answer itself was not changed by it");
  const unread = await sharedJson({ value, ageMs: 0, state: "unread" }, CACHE);
  assert.equal(unread.headers.get("cache-control"), "no-store");
});

test("one person's answer may be stored by nobody", async () => {
  assert.equal(ownJson(long(), 200).headers.get("cache-control"), "private, no-store");
});

test("nothing to say is a 503 with a word for the page, a sentence for the reader and a time to ask again", async () => {
  const res = unreadJson("market-unread", "The market could not be read.");
  assert.equal(res.status, 503);
  assert.equal(res.headers.get("retry-after"), "5");
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), { error: "The market could not be read.", code: "market-unread" });
});
