/**
 * WHO IS ASKED FOR IN THE FIRST MOMENT is who will stand there. A body is two hundred thousand letters on the line: one that
 * nobody will see holds up the one everybody waits for.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { lookOf } from "../look";

/** A public address, as the server writes it. */
const at = (i: number) => i.toString(16).padStart(16, "0"), all = Array.from({ length: 60 }, (_, i) => at(i + 1)), grown = (body: string) => all.find((a) => lookOf(a).body === body)!;
const THEIRS = grown("wren"), CHOSEN = lookOf(grown("john")), PRACTICE = grown("robin");

test("on a stranger's first page: the last real trade, the look its owner chose, and that body alone", async () => {
  const sent: string[] = [], json = (v: unknown) => new Response(JSON.stringify(v)), none = { getItem: () => null, setItem() {}, removeItem() {} }, had = globalThis.fetch;
  const put = (n: string, value: unknown) => Object.defineProperty(globalThis, n, { configurable: true, writable: true, value });
  put("window", { location: { pathname: "/home", hash: "", search: "" }, innerWidth: 390, innerHeight: 664, devicePixelRatio: 2, matchMedia: () => ({ matches: false }) }); put("WebGL2RenderingContext", class {}); put("localStorage", none); put("sessionStorage", none);
  globalThis.fetch = (async (u: string) => {
    sent.push(String(u)); if (String(u).startsWith("/api/theses")) return json({ source: "db", theses: [{ outcome: "simulated", action: "buy", slug: PRACTICE }, { outcome: "landed", action: "buy", slug: THEIRS }] });
    return String(u).startsWith("/api/look") ? json({ looks: { [THEIRS]: CHOSEN } }) : new Response(new ArrayBuffer(8));
  }) as typeof fetch;
  try {
    const { early } = await import("./early"); early(true); early(true); const until = Date.now() + 4000; while (Date.now() < until && !sent.some((u) => /-lite/.test(u))) await new Promise((ok) => setTimeout(ok, 10));
    const about = (what: RegExp) => sent.filter((u) => what.test(u)).length; assert.equal(about(/\/api\/theses/), 1); assert.equal(about(/\/api\/look/), 1); assert.equal(about(/moves/), 1); assert.equal(about(/john-lite/), 1, sent.join("\n")); assert.equal(about(/wren|robin/), 0, sent.join("\n"));
  } finally { globalThis.fetch = had; }
});
