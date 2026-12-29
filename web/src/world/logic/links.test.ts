/**
 * EVERY ADDRESS THIS APP LEADS TO OPENS A PAGE OF ITS OWN, and what is named after its # is something that page knows.
 * Read off the source: a link to a piece that was renamed or taken away opens the front of a place and says nothing about it.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { askOf } from "../places/first/ask/address";
import { pageOf } from "../places/first/ask/book";
import { openOf, OLD, THING_IDS } from "../places/settings/table";
import { hereOf } from "./place";

const WORLD = join(dirname(fileURLToPath(import.meta.url)), ".."), APP = join(WORLD, "../app");
const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) && !/\.test\.|stand-in/.test(n) ? [p] : []; });
const source = new Map(files(WORLD).map((p) => [relative(WORLD, p), readFileSync(p, "utf8")]));
/** Each address with the files that lead there. What a template fills in is one word like any other. */
const led = new Map<string, string[]>();
for (const [name, text] of source) for (const m of text.matchAll(/["'`](\/[a-z][^"'`\s]*)["'`]/g)) { const to = m[1]!.replace(/\$\{[^}]*\}/g, "x"); if (/^[/a-z0-9#?=&-]+$/.test(to) && !/^\/(api|assets|_next|world|voice|sounds?|coins?|pictures?)\b/.test(to)) led.set(to, [...(led.get(to) ?? []), name]); }

const OURS = new Set(["/", "/home", "/app", "/agent", "/chat", "/create", "/markets", "/tokens", "/search", "/alpha", "/groupchat", "/feed", "/theses", "/leaders", "/leaderboard", "/scoreboard", "/money", "/deposit", "/withdraw", "/grant", "/limits", "/you", "/profile", "/settings", "/wardrobe", "/perps", "/solana"]);
/** Where a page of a place keeps its pieces. */
const HOMES = { home: "places/home/", market: "places/market/", agents: "places/agents/", money: "places/money/", settings: "places/settings/" } as const;

test("the source was read", () => { assert.ok(source.size > 100); assert.ok(led.size > 40, [...led.keys()].join(" ")); });
for (const [to, from] of [...led].sort()) test(`${to} is a page of ours`, () => {
  const url = new URL(to, "https://app.example.test"), path = url.pathname.replace(/\/+$/, "") || "/", open = url.hash.slice(1);
  const mine = OURS.has(path) || /^\/(t|a)\/./.test(path);
  if (!mine) { const dir = join(APP, ...path.split("/").filter(Boolean).map((s) => (s === "x" ? "[id]" : s))); assert.ok(existsSync(join(dir, "page.tsx")) || existsSync(join(dir, "route.ts")) || /^\/(t|a)$/.test(path), `${to}, from ${from.join(", ")}: no page at ${relative(WORLD, dir)}`); return; }
  const here = hereOf(url.pathname, url.hash, url.search, { solana: true, perps: true });
  assert.ok(path === "/" || path === "/home" || path === "/app" || here.place !== "home" || here.page !== "", `${to} falls back to Home`);
  if (!open || open.includes("x") && /^(x|ask-x|from-x|trade-x|wish-x|send-x)$/.test(open)) return;
  if (here.open === null) return; // a hill of its own
  if (here.place === "settings") { const at = openOf(here.open); assert.ok(at.line !== null || at.ask || (THING_IDS as readonly string[]).includes(here.open) || here.open in OLD, `${to}, from ${from.join(", ")}: Settings knows no ${here.open}`); return; }
  if (here.page === "create" && askOf(here.open) !== undefined) { assert.ok(here.open === "ask" || pageOf(askOf(here.open)) !== null, `${to}, from ${from.join(", ")}: the book has no such page`); return; }
  const dirs = here.page === "create" ? ["places/first/"] : [HOMES[here.place]];
  assert.ok([...source].some(([name, text]) => dirs.some((d) => name.startsWith(d)) && new RegExp(`["'\`]${here.open!.replace(/[-]/g, "\\-")}["'\`]|\\b${here.open}:`).test(text)), `${to}, from ${from.join(", ")}: nothing there is called ${here.open}`);
});
