/**
 * TAKING THE MONEY OUT: WHEN A PRESS IS DEAD, AND WHAT IT DOES.
 *
 * A page gets by name what each press does and when it does nothing, and works none of it out for itself. The conditions stand
 * here in full, so the hook cannot lose one unnoticed, and the pages that take money out are held to the names. What those
 * pages do with money is places/money/{out,no-signin}.test.ts, places/money/huts/perps-out.test.ts and
 * worker/src/recovery-*.test.ts.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

const HOOK = readFileSync(new URL("./useRecover.ts", import.meta.url), "utf8");
const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const named = (name: string) => {
  const found = new RegExp(`\\n  const ${name} = ([^;]*);\\n`).exec(HOOK);
  assert.ok(found, `${name} is there`);
  assert.match(HOOK, new RegExp(`\\n  return \\{[\\s\\S]*\\b${name},`), `${name} is handed to the drawing`);
  return flat(found[1]!);
};

describe("what a page gets by name", () => {
  it("both presses: this browser does the work, or the install's own server does, and never both", () => {
    assert.equal(named("check"), "() => void (clientSide ? checkInBrowser() : checkPasted())");
    assert.equal(named("recover"), "() => void (clientSide ? sweepInBrowser() : sweep())");
  });

  it("when each is dead: while anything is under way; and nothing is sent without a way to send it and a whole address", () => {
    assert.equal(named("checkBlocked"), "busy !== null");
    assert.equal(named("recoverBlocked"), "busy !== null || !canSubmit || !isAddr(to)");
  });

  it("when an address is not one yet", () => assert.equal(named("addressUnfinished"), "to.trim().length > 0 && !isAddr(to)"));

  it("the four pictures, in their order: closed, reading, the result, the form", () => {
    assert.match(flat(HOOK), /!open \? "closed" : loadingCtx \|\| !savedKnown \? "reading" : result \? "result" : "form";/);
  });
});

describe("the pages that take money out", () => {
  const HERE = new URL("../places/money/", import.meta.url), pages = ["", "huts/"].flatMap((d) => readdirSync(new URL(d || "./", HERE)).filter((f) => f.endsWith(".tsx")).map((f) => d + f));
  const code = (f: string) => readFileSync(new URL(f, HERE), "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|\s)\/\/.*$/gm, "$1");
  /** What is drawn with one press, tag by tag. */
  const tags = (source: string, press: string) => [...source.matchAll(/<[A-Z]\w*\b(?:[^<>]|=>|<\/?[a-z])*?>/g)].map((m) => m[0]).filter((t) => t.includes(press));

  it("press only through the names, and never past them", () => {
    const users = pages.filter((f) => /\buseRecover\(/.test(code(f))); assert.deepEqual(users.sort(), ["huts/perps-out.tsx", "out.tsx"]);
    for (const f of pages) assert.doesNotMatch(code(f), /\b(checkInBrowser|sweepInBrowser|checkPasted)\b|\br\.sweep\b/, f);
  });
  it("a look is asked for with a press that is dead while one is under way", () => {
    const looks = pages.flatMap((f) => tags(code(f), "={r.check}").map((t) => [f, t] as const)); assert.ok(looks.length >= 3, String(looks.length));
    for (const [f, tag] of looks) assert.match(tag, /busy=\{r\.checkBlocked\}/, `${f}: ${tag}`);
  });
  it("the bow's question is opened by one press, and that one is dead with the hook's reason and with the page's own", () => {
    const asks = pages.flatMap((f) => tags(code(f), "onPress={r.recover}").map((t) => [f, t] as const)); assert.equal(asks.length, 1); assert.equal(asks[0]![0], "out-say.tsx");
    assert.match(asks[0]![1], /disabled=\{why !== null \|\| r\.recoverBlocked\}/);
  });
});
