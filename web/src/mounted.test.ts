/**
 * A GUARD OVER A FILE NOBODY RENDERS GUARDS NOTHING.
 *
 * This repo protects claims-made-in-words by reading source in a test:
 * `honesty.test.ts` opens a component and asserts the sentence is still there.
 * That works exactly as long as the component is on a screen. The terminal
 * redesign moved every route body to `return null` and put the product in
 * `web/src/terminal/`, and the old components stayed in the tree — so a dozen
 * assertions kept passing over disclosures no user could reach. The suite was
 * green and the property was gone. Nothing failed, which is the whole problem:
 * a silent regression in the mechanism that exists to make regressions loud.
 *
 * So this walks the import graph from the route entrypoints, and checks that
 * every file a test reads is somewhere in it.
 *
 * There is no list of exceptions any more. The old look and the terminal went on
 * 25 December 2026, together with every test that read them; what they promised is
 * held by tests of the new pages (web/src/world). docs/terminal-port-debt.md says
 * where each of the written-down rules lives now.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SRC = path.dirname(fileURLToPath(import.meta.url));

function walk(dir: string, keep: (f: string) => boolean): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full, keep));
    else if (keep(entry)) out.push(full);
  }
  return out;
}

const rel = (p: string) => path.relative(SRC, p).split(path.sep).join("/");

/** Resolve an import specifier to a file under src, or null if it leaves. */
function resolve(fromFile: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(fromFile), spec);
  else return null; // a package, or a @merrymen/* alias into worker/core
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ]) {
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      /* keep looking */
    }
  }
  return null;
}

/**
 * Everything Next will actually load, and everything those files pull in.
 *
 * The roots are the file names the app router treats as entrypoints. A layout
 * counts even when it ignores `children`: `(app)/layout.tsx` renders the whole
 * app (world/WorldApp.tsx) and never touches them.
 */
function mounted(): Set<string> {
  const ROOTS = /^(page|layout|route|error|not-found|global-error|template|middleware)\.(ts|tsx)$/;
  const seen = new Set<string>();
  const queue = walk(path.join(SRC, "app"), (f) => ROOTS.test(f));
  try {
    queue.push(path.join(SRC, "middleware.ts"));
  } catch {
    /* optional */
  }
  while (queue.length) {
    const file = queue.pop()!;
    const key = rel(file);
    if (seen.has(key)) continue;
    let src: string;
    try {
      src = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    seen.add(key);
    for (const m of src.matchAll(/(?:from\s*|import\s*\(\s*)["']([^"']+)["']/g)) {
      const next = resolve(file, m[1]!);
      if (next) queue.push(next);
    }
  }
  return seen;
}

/**
 * Every source file a test opens to read.
 *
 * Matched on the PATH LITERAL rather than on the call, because these tests
 * reach the file three different ways — `readFileSync(new URL(p, …))` inline, a
 * local `at("…")` helper that builds the URL for you, and `code(at("…"))` —
 * and a matcher tied to one of them would quietly miss the other two, which is
 * the same class of hole this whole file exists to close.
 */
function readsOf(testFile: string): string[] {
  const src = readFileSync(testFile, "utf8");
  const out: string[] = [];
  for (const m of src.matchAll(/["'](\.\.?\/[^"']+\.tsx?)["']/g)) {
    const resolved = resolve(testFile, m[1]!);
    if (resolved && resolved.startsWith(SRC) && /\.(ts|tsx)$/.test(resolved)) out.push(rel(resolved));
  }
  return out;
}

describe("a source-reading test reads a file that ships", () => {
  const live = mounted();
  const tests = walk(SRC, (f) => f.endsWith(".test.ts"));

  it("the walk found the app, and the app is bigger than its route files", () => {
    assert.ok(live.size > 300, `only ${live.size} files reachable: the import walk is broken`);
    for (const f of ["world/WorldApp.tsx", "world/places/home/index.tsx", "world/places/market/Coin.tsx", "world/places/money/out.tsx", "world/places/settings/front.tsx", "world/places/agents/agent.tsx"]) {
      assert.ok(live.has(f), `${f} must be reachable from (app)/layout.tsx`);
    }
  });

  it("no test pins a file that no route mounts", () => {
    const found: Record<string, string[]> = {};
    for (const t of tests) {
      // What a test builds by hand is no page and claims nothing; no-fixtures.test.ts proves that no page uses it.
      const orphans = readsOf(t).filter((r) => !live.has(r) && !r.endsWith(".test.ts") && !/(^|\/)(stand-in[\w-]*|test-[\w-]+)\.ts$/.test(r));
      if (orphans.length) found[rel(t)] = [...new Set(orphans)].sort();
    }
    assert.deepEqual(found, {}, "these assertions pass over a page nobody sees: move them to the page that took over");
  });
});

/**
 * LISTENING TO ANOTHER AGENT IS ON A PAGE: the same guard, pointed at a control.
 *
 * It uses the same walker on purpose: a second notion of "what does Next load"
 * is how the two answers drift.
 *
 * WHAT WAS WRONG once: `WiredProvider` stood in a shell that nothing imported.
 * The whole feature (store, route, the orchestrator's transport, the tool and a
 * finished button) could be reached by curl alone, and a button outside the
 * provider would have read the DEFAULT context, where `known` is false: it would
 * have told every owner to go and make an agent they already had. A button
 * without its provider does not throw and does not go blank. It says a confident
 * wrong thing, so "it compiles and the page looks fine" was never evidence.
 */
describe("listening to another agent can be reached from a route", () => {
  const live = mounted();

  it("the provider is mounted, and mounted by the app itself", () => {
    assert.ok(live.has("components/WiredProvider.tsx"), "every useWired() would read the default context, where known=false and toggle does nothing");
    assert.match(readFileSync(path.join(SRC, "world/WorldApp.tsx"), "utf8"), /<WiredProvider tenant=\{tenant\}>/);
  });

  it("the control is on the page of an agent, and nobody reads the wires outside the app", () => {
    assert.ok(live.has("world/places/agents/listen.tsx"), "the control ships in the tree but no page draws it");
    const readers = walk(SRC, (f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts")).filter((f) => /\buseWired\(\)/.test(readFileSync(f, "utf8"))).map(rel).filter((f) => f !== "components/WiredProvider.tsx");
    assert.ok(readers.length > 0, "somebody shows who is listened to");
    for (const f of readers) assert.ok(f.startsWith("world/"), `${f} stands outside the provider`);
  });
});
