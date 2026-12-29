/**
 * CLAIMS THIS PROJECT PUBLISHED AND HAD TO TAKE BACK.
 *
 * Each sentence below stood on merrymen.dev, in the app, in the worker's
 * messages or in the README, and was not true. They were corrected in December
 * 2026, some for the second time: an earlier "zero gas and zero fees" had been
 * fixed in one place and copied back from another. This test keeps the exact
 * claims out of everything an owner reads.
 *
 * It is a list of known false sentences, not a style guide. What is true, and
 * where the proof lives:
 *
 *  - On Robinhood Chain the account contract checks the size of a single buy,
 *    which contracts, tokens and calls are allowed, and the end date
 *    (packages/core/src/wall.ts, "SAY THE COST OUT LOUD"). The daily total, the
 *    number of trades and the loss stop are counted by the worker
 *    (worker/src/policy.ts).
 *  - Changing or renewing limits on the web first cancels the old permission on
 *    chain, and the agent's own account pays that network fee
 *    (web/src/lib/permission-revocation.ts).
 *  - Nothing in this repository sends email or phone notifications.
 *  - An agent works while its worker runs, which is not something a fixed
 *    sentence can promise.
 *
 * If one of these becomes true, delete its entry in the same change that makes
 * it so.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Where the words an owner reads come from. */
const SOURCES = [
  "README.md", "cli", "desktop", "site", "packages/core/src", "web/src", "web/public", "worker/src",
  "android-native/app/src/main", "android-native/play", "ios-native/Sources", "ios-native/Resources", "mobile/src",
  "plugins", "docs/plain-language-settings.md", "docs/owner-runbook-v4.md", "docs/announcements",
  "docs/onboarding-guide.md", "docs/perps.md", "docs/mcp", "package.json", "install.sh", "install.ps1", "gateway/PARTNER-API.md",
  "sdk/README.md", "strategies/README.md", "mobile/README.md", "mobile/app.json", "android-native/README.md", ".claude-plugin/marketplace.json",
];
const TEXT = /\.(md|mjs|js|ts|tsx|html|txt|json|kt|xml|swift|strings|sh|ps1|yml)$/;

/** Comments are for us, not for owners, and several explain why a claim was false. */
function visible(file, text) {
  if (/\.(mjs|js|ts|tsx|kt|swift)$/.test(file)) {
    text = text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[\s;{(,])\/\/[^\n]*/g, "$1");
  }
  return text
    .replace(/\\'/g, "'").replace(/&apos;|&rsquo;|&#39;|&#x27;|’/gi, "'").replace(/&nbsp;/g, " ")
    // Words broken by a tag or by a JSX space are still one sentence.
    .replace(/\{\s*["'`]\s*["'`]\s*\}/g, " ").replace(/<\/?[a-zA-Z][^<>]{0,200}>/g, "")
    // A sentence split over two string literals is still one sentence.
    .replace(/["'`]\s*\+\s*["'`]/g, "")
    .replace(/\s+/g, " ");
}

function sources() {
  return execFileSync("git", ["ls-files", "-z", "--", ...SOURCES], { cwd: REPO, encoding: "utf8", maxBuffer: 1 << 26 })
    .split("\0")
    // The iPhone app's bundles are made from files that are read here themselves (ios-native/Signing/build.mjs).
    .filter((f) => TEXT.test(f) && !/\.test\.|\/fixtures?\/|^ios-native\/Resources\/\w+\.js$/.test(f))
    .map((file) => ({ file, text: visible(file, readFileSync(join(REPO, file), "utf8")) }));
}

/**
 * `except`: files that must still hold the old words. Some read rows stored with
 * them; one is a message already sent, kept as it was under a dated correction.
 */
const CLAIMS = [
  { said: /never have to trust/i, why: "the daily total, the trade count and the loss stop rest on our software" },
  { said: /(?<!\b(?:not|never|no) )hard on-chain (limits|caps)/i, why: "only the size of a buy, what may be traded and the end date are checked on chain" },
  { said: /(?<!\b(?:not |solana\b[^.]{0,60}))\b(every|all|your|the daily|daily|the loss|drawdown)( of)?( your| three)? ?(caps?|limits?) (is |are )?(enforced|checked) (by the (account|smart) contract|on-chain|on chain)/i, why: "the daily total, the trade count and the loss stop are counted by the worker" },
  { said: /(?<!per-trade )caps?,? (are )?enforced by the account contract/i, why: "say which caps: the worker counts the day, the trades and the loss stop" },
  { said: /incapable of exceeding the caps|cannot exceed it even if our software is compromised/i, why: "a compromised worker could pass the daily total, the trade count and the loss stop" },
  { said: /the caps the (chain|account contract) (itself )?enforces(?!:)/i, why: "say which caps" },
  { said: /(daily (cap|limit)|drawdown limit|number of trades)(?![^.]{0,30}\bnot\b)[^.]{0,30} (in|allowed by) (your|the) (signature|signed key)/i, why: "the signature does not hold the day, the trade count or the loss stop", except: ["worker/src/idle-notice.ts", "worker/src/thesis-policy.ts"] },
  { said: /free(,| and) instant|(re-?sign(ing)?|renew(al|ing)?)(?![^.]{0,60}\b(not|same|practice|paper|perps)\b)[^.]{0,40}(is|, it is|\() ?free\b|\b(re-?sign|renew)\w* (for free|costs nothing)\b/i, why: "renewing first cancels the old permission on chain, and the agent's account pays that fee", except: ["web/src/lib/services/inactivity.ts", "docs/announcements/beta-why-not-trading.html"] },
  { said: /24\/7 (worker|loop)|\bworks Sherwood (24\/7|while you sleep)|never sleeps — tell it/i, why: "it works while its worker runs" },
  { said: /(?<!telegram[^.]{0,80})\bwe(?:'ll| will) (?:e-?mail you|let you know when)\b(?![^.]{0,80}telegram)/i, why: "nothing here sends email" },
  { said: /never controlled the funds|(wallet|it) was never your agent's owner|the key you were told to back up/i, why: "an agent made with X or email is owned by the wallet its owner signs in with, and no key was ever shown" },
  { said: /only charged on new profit|(merrymen|platform) charges a performance fee/i, why: "0.5% of each live trade is written down too, and neither fee is collected" },
  { said: /at least \\?\$100,000 in daily volume/i, why: "Trencher also takes a coin with $25,000 traded in the last hour" },
  { said: /(Merrymen|dashboard:?|web:?) (→ )?You →/i, why: "the tab is called Me" },
  { said: /\bprove the wall\b/i, why: "no screen an owner can open has that button" },
];

const files = sources();

test("the places an owner reads were found", () => {
  assert.ok(files.length > 400, `read ${files.length} files`);
  for (const must of ["README.md", "site/app/page.tsx", "packages/core/src/explain.ts", "worker/src/strategies/reasons.ts", "web/src/world/places/settings/words.ts", "web/src/world/places/home/words.ts", "web/src/world/places/money/words.ts", "android-native/app/src/main/java/dev/merrymen/app/ui/Commands.kt"]) {
    assert.ok(files.some((f) => f.file === must), must);
  }
});

for (const { said, why, except = [] } of CLAIMS) {
  test(`nobody is told ${said}: ${why}`, () => {
    const found = [];
    for (const { file, text } of files) {
      if (except.includes(file)) continue;
      const at = text.search(said);
      if (at >= 0) found.push(`${file}: …${text.slice(Math.max(0, at - 60), at + 100)}…`);
    }
    assert.deepEqual(found, [], why);
  });
}
