/**
 * WHOEVER IS SENT TO SETTINGS FINDS WHAT THEY WERE SENT FOR.
 *
 * An owner was told launchpad buying was "on the dashboard" and answered "I
 * don't see launchpad setting anywhere?": the message and the page each had
 * their own name for it. The page has been drawn anew since, and the bot, the
 * command line, the notices, the web's own refusals and the documents name its
 * places in many files. So every "Settings → New coins → “Brand new launches”"
 * in them is held against the page itself: the first name is one of the things
 * there, the second is a line under that very thing.
 *
 * A name that fails here is not the page's any more. Say it as the page does
 * (web/src/world/places/settings/words.ts), don't add it to this file.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

const PAGE = "../../web/src/world/places/settings/";
/** By a name put together here, so that the worker's type check does not walk into the web app's drawings. */
const page = (file: string) => import(new URL(`${PAGE}${file}`, import.meta.url).href);
const { SETTINGS } = (await page("words.ts")) as { SETTINGS: Record<string, string> };
const { LINES, ROPES, THING_IDS } = (await page("table.ts")) as { LINES: Record<string, { thing: string }>; ROPES: { experts: readonly string[] }; THING_IDS: readonly string[] };

/** What a thing is called on the page, in a wide window and in a small one. “For experts” is the way to everything that hangs behind it. */
const THINGS = new Map([...THING_IDS, "experts"].flatMap((id) => [SETTINGS[id], SETTINGS[`${id}Short`]].filter((n): n is string => !!n).map((n) => [n, id] as const)));
/** What is pressed under a line, where that has a name of its own. */
const PRESSED: Readonly<Record<string, readonly string[]>> = { hunt: ["hunt_bow", "hunt_try"] };
/** What a line is called: its name, the words on its own switch, or what is pressed there. */
const namesOf = (line: string) => [`${line}_n`, `${line}_l`, `${line}_on`, ...(PRESSED[line] ?? [])].map((k) => SETTINGS[k]).filter((n): n is string => !!n);
const under = (thing: string) => Object.keys(LINES).filter((line) => (thing === "experts" ? ROPES.experts.includes(LINES[line]!.thing) : LINES[line]!.thing === thing)).flatMap(namesOf);

const WHERE = ["worker/src", "cli", "packages/core/src", "web/src/lib", "web/src/mcp", "web/src/app", "web/src/terminal", "web/src/world", "README.md", "strategies/README.md", "docs/mcp", "docs/fomo.md", "docs/perps.md", "docs/telegram-web-creation.md", "docs/tg-groups.md", "docs/x-posting.md", "plugins"];
/**
 * The catalogue is part of what the phones' apps carry, so its places stay as
 * those apps call them (ios-native/Signing/sources.json holds the file). What
 * the bot says of a setting's place comes from worker/src/setting-places.ts.
 */
const THEIRS = new Set(["packages/core/src/settings-catalog.ts"]);
const ROOT = new URL("../../", import.meta.url);
/** Without comments: those are for us, and some tell what a place used to be called. */
const visible = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[\s;{(,])\/\/[^\n]*/g, "$1").replace(/["'`]\s*\+\s*["'`]/g, "").replace(/\\u2192/g, "→").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const SAID = execFileSync("git", ["ls-files", "-z", "-co", "--exclude-standard", "--", ...WHERE], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 })
  .split("\0").filter((f) => /\.(tsx?|mjs|js|md)$/.test(f) && !/\.test\.|^web\/.*\.md$|^web\/src\/lib\/messages\//.test(f) && !THEIRS.has(f) && existsSync(new URL(f, ROOT)))
  .flatMap((file) => [...visible(readFileSync(new URL(file, ROOT), "utf8")).matchAll(/Settings → /g)].map((m) => ({ file, rest: m.input!.slice(m.index + m[0].length, m.index + m[0].length + 120), before: m.input!.slice(Math.max(0, m.index - 120), m.index) })))
  // ChatGPT has Settings of its own.
  .filter(({ before }) => !/ChatGPT[^.]{0,40}$/.test(before));

/** What is wrong with a place as it is named, or null. The line stands after the thing, or before it: “Leave fast” in Settings → New coins. */
export function wrong(rest: string, before = ""): string | null {
  const thing = [...THINGS.keys()].sort((a, b) => b.length - a.length).find((n) => rest.startsWith(n) && !/^[\p{L}\d]/u.test(rest.slice(n.length)));
  if (!thing) return `no thing there is called like the start of "${rest.slice(0, 40)}"`;
  const line = /^ → “([^”]+)”/.exec(rest.slice(thing.length))?.[1];
  if (/^ → (?!“)/.test(rest.slice(thing.length))) return `"${rest.slice(0, 60)}" names a line without its quotes`;
  const first = /“([^“”]+)”[^“”.!?;]{0,40}\b(?:in|under) $/.exec(before)?.[1];
  const lost = [line, first].find((name) => name !== undefined && !name.includes("${") && !under(THINGS.get(thing)!).includes(name));
  return lost === undefined ? null : `under "${thing}" no line is called "${lost}"`;
}

describe("a sentence that sends an owner to Settings", () => {
  it("names a thing that hangs there, and a line under that thing", () => {
    assert.ok(SAID.length > 20, `found ${SAID.length} of them`);
    assert.deepEqual(SAID.flatMap(({ file, rest, before }) => { const why = wrong(rest, before); return why ? [`${file}: ${why}`] : []; }), []);
  });

  it("is refused where the page has no such place, or has it elsewhere", () => {
    for (const good of ["New coins → “Brand new launches”. The button", "Telegram now.", "Telegram and X", "Real money → “Trade with real money”", "Perps, so nobody"]) assert.equal(wrong(good), null, good);
    for (const bad of ["Custom tokens & discovery", "Trading mode → x", "Telegrams", "What I buy → “Brand new launches”", "New coins → Brand new launches", "New coins → “launchpad buying”"]) assert.ok(wrong(bad), bad);
    assert.equal(wrong("New coins.", "“Trade with real money” on, and turn on “Leave fast” in "), null);
    assert.ok(wrong("What I buy.", "Turn on “Leave fast” in "));
    assert.ok(wrong("Telegram.", "“Launchpad mode” is switched off in "));
  });
});
