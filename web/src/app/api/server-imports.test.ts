/**
 * NOTHING THAT ONLY RUNS IN A BROWSER STANDS BEHIND A ROUTE. Next refuses to build a site whose route reaches, over any
 * number of files, a file that uses React's state and effects. The type check and every other test are silent about it:
 * only the build says so, minutes after a push. Here it takes a second, and the way that leads there is named.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

const WEB = fileURLToPath(new URL("../../../", import.meta.url)), REPO = join(WEB, "..");
const routes = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? routes(join(dir, e.name)) : /^route\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
/** What React gives to a browser only. */
const BROWSER = /import\s*\{[^}]*\b(?:useState|useEffect|useLayoutEffect|useInsertionEffect|useReducer|useRef|useSyncExternalStore|useTransition|useDeferredValue|useImperativeHandle|useOptimistic|useActionState)\b[^}]*\}\s*from\s*["']react["']/;

it("no route reaches a file that needs a browser", async () => {
  const { build } = createRequire(createRequire(import.meta.url).resolve("tsx"))("esbuild") as typeof import("esbuild");
  const entries = routes(join(WEB, "src/app"));
  assert.ok(entries.length > 50, `${entries.length} routes found`);
  const { metafile } = await build({ entryPoints: entries, bundle: true, write: false, metafile: true, packages: "external", platform: "node", format: "esm", outdir: "nowhere", tsconfig: join(WEB, "tsconfig.json"), absWorkingDir: REPO, logLevel: "silent" });
  assert.ok(["packages/core/src/index.ts", "worker/src/grant-store.ts"].every((f) => f in metafile.inputs), "our own packages are looked at too");
  const from = new Map<string, string>();
  for (const [file, x] of Object.entries(metafile.inputs)) for (const i of x.imports) if (!i.external && !from.has(i.path)) from.set(i.path, file);
  const way = (file: string): string => { const seen = [file]; for (let at = from.get(file); at && !seen.includes(at); at = from.get(at)) seen.push(at); return seen.reverse().map((f) => relative("web/src", f)).join(" > "); };
  const wrong = Object.keys(metafile.inputs).filter((f) => { const text = readFileSync(join(REPO, f), "utf8"); return BROWSER.test(text) || /^\s*["']use client["']/.test(text); });
  assert.deepEqual(wrong.map(way), []);
});
