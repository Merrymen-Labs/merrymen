/**
 * The lookup page stands outside the terminal, so nothing around it supplies
 * the colours. It once sat on a class that no sheet defines: every var() in
 * lookup.css was empty, and the button and the address box could not be seen.
 */
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("the lookup page sits on the class that defines the colours it uses", () => {
  const host = /<div className="([^"]*\bmm-lookup)">/.exec(read("./LookupClient.tsx"));
  assert.ok(host, "found the page's outer element");
  assert.ok(host[1]!.split(" ").includes("terminal-host"));
  const terminal = read("../../terminal/terminal.css");
  const palette = /\n\.terminal-host \{\n {2}--bg[^}]*\}/.exec(terminal)?.[0] ?? "";
  const own = read("../../styles/lookup.css");
  const missing = [...new Set([...own.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]!))].filter((v) => !palette.includes(`${v}:`));
  assert.deepEqual(missing, []);
});
