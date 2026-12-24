/**
 * WHAT THE SITE OFFERS TO INSTALL (site/lib/downloads.ts).
 *
 * Both pages with a download button kept offering old builds long after the
 * builds were known to be unfit: a Windows app whose wallets sign a looser
 * permission, and a phone demo with made-up numbers beside a real app nobody
 * was pointed to. These hold the rules, not today's version numbers, so
 * publishing a new build means changing its entry and nothing here.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  ANDROID,
  FIRST_ANDROID_THAT_STOPS,
  NPM,
  TIGHTER_PERMISSION_SINCE,
  WINDOWS,
  androidOffer,
  npmWarning,
  older,
  windowsOffer,
} from "../lib/downloads";

const SITE = new URL("../", import.meta.url);

/** Every page and component of the site, as text. */
function pages(): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = [];
  for (const dir of ["app", "components"]) {
    for (const file of readdirSync(new URL(`${dir}/`, SITE), { recursive: true }) as string[]) {
      if (!/\.tsx?$/.test(file) || /\.test\.ts$/.test(file)) continue;
      out.push({ file: `${dir}/${file}`, text: readFileSync(new URL(`${dir}/${file}`, SITE), "utf8") });
    }
  }
  return out;
}

test("versions are compared as numbers, not as text", () => {
  assert.equal(older("0.9.5", "0.20.0"), true);
  assert.equal(older("0.20.0", "0.9.5"), false);
  assert.equal(older("0.20.0", "0.21.0"), true);
  assert.equal(older("0.21.0", "0.21.0"), false, "the first good version is good");
  assert.equal(older("1.0.0", "0.21.0"), false);
  assert.equal(older("0.21", "0.21.1"), true);
});

test("a Windows build is offered only if its wallets carry the tighter permission", () => {
  assert.equal(windowsOffer({ version: "0.1.7", carries: "0.19.1", size: "147 MB" }), null);
  assert.equal(windowsOffer({ version: "0.1.8", carries: "0.20.0", size: "147 MB" }), null, "a new shell around an old merrymen is still old");
  assert.deepEqual(windowsOffer({ version: "0.1.8", carries: "0.21.0", size: "150 MB" }), {
    version: "0.1.8",
    size: "150 MB",
    url: "https://github.com/millw14/merrymen/releases/download/desktop-v0.1.8/merrymen.Setup.0.1.8.exe",
  });
});

test("an Android build is offered only if its Stop button works", () => {
  assert.equal(androidOffer({ version: "0.4.1", size: "2.4 MB" }), null);
  assert.deepEqual(androidOffer({ version: "0.5.0", size: "2.5 MB" }), {
    version: "0.5.0",
    size: "2.5 MB",
    url: "https://github.com/millw14/merrymen/releases/download/android-v0.5.0/merrymen-0.5.0.apk",
  });
});

test("the npm warning lasts exactly as long as npm is behind", () => {
  const now = npmWarning({ version: "0.20.0", released: "2 August 2026" });
  assert.match(now ?? "", /version 0\.20\.0, from 2 August 2026/);
  assert.match(now ?? "", /practise/);
  assert.match(now ?? "", /don't put money in a wallet you sign with it/);
  assert.equal(npmWarning({ version: "0.21.0", released: "24 December 2026" }), null);
});

test("whatever the record says today, nothing below the floor is offered", () => {
  assert.equal(windowsOffer() === null, older(WINDOWS.carries, TIGHTER_PERMISSION_SINCE));
  assert.equal(androidOffer() === null, older(ANDROID.version, FIRST_ANDROID_THAT_STOPS));
  assert.equal(npmWarning() === null, !older(NPM.version, TIGHTER_PERMISSION_SINCE));
});

test("no page names a release file of its own: the record is the only place", () => {
  const all = pages();
  assert.ok(all.length > 20, `read ${all.length} files`);
  for (const { file, text } of all) {
    assert.ok(!/releases\/(download|latest)|\/releases["'`]/.test(text), `${file} links a release itself`);
    assert.ok(!/(?<!cmd)\.(exe|apk|dmg)\b/.test(text), `${file} names an installer`);
  }
});

test("the README's note about npm says what the record says, and goes when npm catches up", () => {
  const readme = readFileSync(new URL("../README.md", SITE), "utf8").replace(/\n> ?/g, " ").replace(/\s+/g, " ");
  const note = /\*\*npm is behind this page\.\*\*[^*]*/.exec(readme)?.[0];
  if (npmWarning() === null) return assert.equal(note, undefined, "npm caught up: take the note out of README.md");
  assert.ok(note?.includes(`give you ${NPM.version}, from ${NPM.released}.`), note ?? "README.md has no note about npm");
});

test("both pages that offer the phone app read the same record", () => {
  for (const file of ["app/page.tsx", "app/app/page.tsx"]) {
    assert.ok(readFileSync(new URL(file, SITE), "utf8").includes("androidOffer()"), file);
  }
});

test("the Node version on the site is the one the package asks for", () => {
  const engines = JSON.parse(readFileSync(new URL("../package.json", SITE), "utf8")).engines.node as string;
  const least = /\^(\d+\.\d+)\.\d+/.exec(engines)?.[1];
  assert.ok(least, engines);
  let named = 0;
  for (const { file, text } of pages()) {
    for (const [, said] of text.matchAll(/Node (\d+\.\d+)\+/g)) {
      named++;
      assert.equal(said, least, `${file} says Node ${said}+`);
    }
  }
  assert.ok(named >= 3, `found ${named}`);
});
