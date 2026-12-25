/**
 * The lookup page stands outside the app, so nothing around it supplies the
 * colours. It once sat on a class that no sheet defines: every var() in its
 * sheet was empty, and the button and the address box could not be seen.
 */
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Outside } from "../../world/places/outside/Outside";

(globalThis as unknown as { React: typeof React }).React = React;

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("the lookup page sits on the class that defines the colours it uses", () => {
  // The page's outermost element is the shell every page outside the app stands in.
  assert.match(read("./LookupClient.tsx"), /\n {2}return \(\n {4}<Outside title="What is in this account\?"/);
  const shell = renderToStaticMarkup(createElement(Outside, { title: "What is in this account?", who: "peer" }));
  const host = /^(?:<link[^>]*>)*<div class="([^"]*)"/.exec(shell);
  assert.ok(host, "found the page's outer element");
  assert.ok(host[1]!.split(" ").includes("mw"), "the shell carries the class of the palette");

  // Both sheets come with the page: the palette, and the shell's own.
  const page = read("./page.tsx");
  assert.match(page, /import "@\/world\/world\.css";/);
  assert.match(page, /import "@\/world\/places\/outside\/outside\.css";/);

  // Whatever the shell's sheet asks for is said in the palette, by the sheet itself, or by the shell as it is sent.
  const world = read("../../world/world.css");
  const palette = /\n\.mw\{[^}]*--ink:[^}]*\}/.exec(world)?.[0] ?? "";
  assert.ok(palette, "found the palette");
  const own = read("../../world/places/outside/outside.css");
  // The lantern's light is placed by the page only where somebody carries one.
  const lantern = renderToStaticMarkup(createElement(Outside, { title: "What is in this account?", who: "lantern" }));
  const said = new Set([...`${palette}${own}`.matchAll(/(--[a-z0-9-]+):/g), ...`${shell}${lantern}`.matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]!));
  const missing = [...new Set([...own.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]!))].filter((v) => !said.has(v));
  assert.deepEqual(missing, []);
});
