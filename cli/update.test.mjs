/**
 * `merrymen update` NEVER INSTALLS SOMETHING OLDER THAN WHAT IT RUNS FROM.
 *
 * `latest` on npm can be behind an install made from GitHub or from a checkout.
 * It used to stop the band, install npm's older version over the newer one and
 * print "upgraded.". Now it compares first, and stops nothing it need not stop.
 *
 * The real command runs here, against stand-ins for npm and pkill. Its PATH
 * holds nothing but them: the real pkill, which would stop a band running on
 * this machine, cannot be found.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const HERE = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
const [major, minor, patch] = HERE.split(".").map(Number);

/** Run `merrymen update` while npm answers `onNpm` (null: npm cannot answer). */
function update(onNpm) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "mm-update-"));
  try {
    const bin = path.join(tmp, "bin"), log = path.join(tmp, "calls");
    mkdirSync(bin);
    const put = (name, body) => { writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`); chmodSync(path.join(bin, name), 0o755); };
    put("npm", `echo "npm $*" >> "${log}"\ncase "$1" in view) ${onNpm === null ? "exit 1" : `echo "${onNpm}"`} ;; esac`);
    put("pkill", `echo "pkill" >> "${log}"`);
    symlinkSync("/bin/sh", path.join(bin, "sh"));
    const r = spawnSync(process.execPath, [path.join(ROOT, "cli", "bin.mjs"), "update"], {
      cwd: tmp, encoding: "utf8", timeout: 60_000, env: { PATH: bin, HOME: tmp, MERRYMEN_HOME: path.join(tmp, "home"), NO_COLOR: "1" },
    });
    return { out: `${r.stdout}${r.stderr}`, calls: existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [] };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const skip = process.platform === "win32" && "the stand-ins are shell scripts";

test("npm has something newer: the band is stopped, then it is installed", { skip }, () => {
  for (const newer of [`${major}.${minor}.${patch + 1}`, `${major}.${minor + 1}.0`, `${major + 1}.0.0`, `${major}.${minor + 100}.0`]) {
    const { out, calls } = update(newer);
    assert.deepEqual(calls, ["npm view merrymen version", "pkill", "npm install -g merrymen@latest"], newer);
    assert.match(out, /upgraded\./);
  }
});

test("npm has the same version or an older one: nothing is stopped and nothing is installed", { skip }, () => {
  for (const [offered, why] of [[HERE, "the same"], [`${major}.${Math.max(0, minor - 1)}.99`, "older"], ["0.0.1", "much older"]]) {
    const { out, calls } = update(offered);
    assert.deepEqual(calls, ["npm view merrymen version"], why);
    assert.ok(out.includes(`npm has ${offered}; you already run ${HERE}. Nothing was stopped or changed.`), out);
    assert.doesNotMatch(out, /upgraded/);
  }
});

test("npm cannot be asked, or answers with something that is no version: nothing is touched, and it says so", { skip }, () => {
  for (const answer of [null, "", "not a version", "1.2"]) {
    const { out, calls } = update(answer);
    assert.deepEqual(calls, ["npm view merrymen version"], String(answer));
    assert.match(out, /couldn't compare this install with npm, so nothing was stopped or changed/);
  }
});
