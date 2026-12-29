/**
 * NOBODY IS SENT TO A PLACE THAT ISN'T THERE.
 *
 * What the agent knows of the app, what Telegram answers, what the assistants are told, the refusals, the command line
 * and the documents name its pages in hundreds of sentences, far from the pages themselves. Every string of theirs is
 * read here (comments are for us) and held against the app of today: an address has to open a page, and what stands
 * behind its # has to be something that page opens; "Money → …" has to name a board that hangs there; and no name of
 * the old app may stand in a sentence. "Settings → …" is held in worker/src/settings-places.test.ts, and the words the
 * agent explains in packages/core/src/explain.test.ts.
 *
 * The website is read too. It has pages of its own, so there an address is one of the app's only with the app's name in
 * front of it; without, it has to be a page of the website, and what stands behind its # an id on that page.
 *
 * What fails here is a sentence to mend. The lists below grow only when a page learns to open something new.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";
import { isNetwork } from "@/lib/deposit-networks";
import { SETTINGS_CATALOG } from "@merrymen/core";
import { PLACE_IN_THE_APP } from "../../../../worker/src/setting-places";
import { askOf } from "../places/first/ask/address";
import { askedOf } from "../places/first/kept";
import { MONEY } from "../places/money/words";
import { lineForKey } from "../places/settings/find";
import { LINES, openOf } from "../places/settings/table";
import { SETTINGS } from "../places/settings/words";
import { hereOf } from "./place";

const ROOT = new URL("../../../../", import.meta.url), APP = new URL("web/src/app/", ROOT), SITE = new URL("site/app/", ROOT), read = (file: string) => readFileSync(new URL(file, ROOT), "utf8");
const CODE = ["worker/src", "cli", "packages/core/src", "web/src/lib", "web/src/mcp", "web/src/app", "web/src/terminal", "web/src/world", "site/app", "site/components"], PAPER = ["README.md", "strategies/README.md", "docs/mcp", "plugins"];
/** Read by nobody who has this app before them: the old look's book (the iPhone app takes a line from it), and a page that only tests open. */
const NOT_SAID = /\.test\.|\.d\.ts$|stand-in|test-dom|^web\/src\/lib\/messages\/|^web\/src\/terminal\/test-wallet\.ts$/;

/** One line for each sentence that sends somebody nowhere. */
const none = (lines: readonly string[]) => assert.ok(!lines.length, `${lines.length}:\n${lines.join("\n")}`);

/** ── WHAT IS SAID ───────────────────────────────────────────────────────────────────────────────────────────────── */
/** `link`: it is given to something that goes there (href, appLink), so it is an address even where it is one bare word. */
type Said = { file: string; line: number; text: string; link: boolean };
/** A hole in a sentence: the app's own address stays one, anything else is some word nobody here knows. */
const OURS = /^(?:esc\()?(?:d\.)?(?:appBase|dashboardBase|partnerAppOrigin)\(\)\)?$/, ON_SITE = /^site\//, OURS_HERE = /^worker\/src\/telegram\/(?:reads|notifier|energy-alert|tg-groups\/(?:handler|coins))\.ts$/;
const hole = (code: string, file: string) => (OURS.test(code) || (OURS_HERE.test(file) && /^(?:esc\()?base\b/.test(code)) || (ON_SITE.test(file) && /^(?:HOSTED_)?APP$/.test(code)) ? "https://app.merrymen.dev" : "·");
const goes = (node: ts.Node): boolean => { const up = node.parent; return (ts.isJsxAttribute(up) && up.name.getText() === "href") || (ts.isPropertyAssignment(up) && up.name.getText() === "href") || (ts.isCallExpression(up) && /(?:^|\.)(?:appLink|go)$/.test(up.expression.getText())); };
function saidIn(file: string): Said[] {
  if (file.endsWith(".md")) return read(file).split("\n").map((text, i) => ({ file, line: i + 1, text, link: false }));
  const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS), out: Said[] = [];
  // Answers nothing: forEachChild stops at the first child whose visit answers something.
  const add = (node: ts.Node, text: string): void => void out.push({ file, line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1, text: text.replace(/&amp;/g, "&").replace(/\s+/g, " "), link: goes(node) });
  const walk = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    // What people used to call a thing: words that find the entry, never said by us.
    if (ts.isPropertyAssignment(node) && node.name.getText() === "aliases") return;
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken && ts.isStringLiteralLike(node.left) && ts.isStringLiteralLike(node.right)) return add(node, node.left.text + node.right.text);
    if (ts.isStringLiteralLike(node)) return add(node, node.text);
    if (ts.isTemplateExpression(node)) { add(node, node.head.text + node.templateSpans.map((s) => hole(s.expression.getText().replace(/\s+/g, ""), file) + s.literal.text).join("")); for (const s of node.templateSpans) walk(s.expression); return; }
    if (ts.isJsxText(node)) return add(node, node.text);
    ts.forEachChild(node, walk);
  };
  walk(source); return out;
}
const FILES = execFileSync("git", ["ls-files", "-z", "-co", "--exclude-standard", "--", ...CODE, ...PAPER], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 }).split("\0")
  .filter((f) => (/\.(tsx?|mjs|js)$/.test(f) || (f.endsWith(".md") && !f.startsWith("web/"))) && !NOT_SAID.test(f) && existsSync(new URL(f, ROOT)));
const SAID = FILES.flatMap(saidIn);

/** ── AN ADDRESS ─────────────────────────────────────────────────────────────────────────────────────────────────── */
/** Is there a page file for it? A folder in brackets stands for any one word, one in round brackets for none. */
function routed(path: string, root = APP): boolean {
  const down = (dir: URL, rest: readonly string[]): boolean => {
    if (!rest.length && ["page.tsx", "route.ts", "route.tsx"].some((f) => existsSync(new URL(f, dir)))) return true;
    return readdirSync(dir, { withFileTypes: true }).some((d) => d.isDirectory() && (/^\(.+\)$/.test(d.name) ? down(new URL(`${d.name}/`, dir), rest) : rest.length > 0 && (d.name === rest[0] || /^\[.+\]$/.test(d.name)) && down(new URL(`${encodeURIComponent(d.name)}/`, dir), rest.slice(1))));
  };
  return down(root, path.split("/").filter(Boolean));
}
/** What a page opens by a #, and the file that reads it: a word that file has lost opens nothing any more. */
const PARTS: Record<string, { in: string; words: readonly string[] }> = {
  "market/": { in: "places/market/useMarket.ts", words: ["new", "stocks", "agents", "starred"] },
  "agents/talk": { in: "places/agents/talk.tsx", words: ["all", "who", "mine"] },
  "money/": { in: "places/money/index.tsx", words: ["energy", "more", "merrymen", "other-wallet"] },
  "home/chart": { in: "places/home/chart.tsx", words: ["sides"] },
  "money/in": { in: "places/money/add.tsx", words: ["send", "own", "usdg", "ether", "eth", "from-eth", "from-sol", "none-yet"] },
  "money/out": { in: "places/money/out.tsx", words: ["private", "where", "say", "all", "read"] },
  "money/permission": { in: "places/money/permission.tsx", words: ["resign", "renew", "limits"] },
  "money/account": { in: "places/money/account.tsx", words: ["keys", "old-wallet"] },
  "money/perps": { in: "places/money/huts/perps/hut.tsx", words: ["market", "stop-all", "numbers", "more", "activity", "permission", "no-deposit"] },
  "money/solana": { in: "places/money/huts/solana/hut.tsx", words: ["permission", "out", "key", "trades", "limits", "deposit", "auto"] },
};
/** Pages outside the drawn world that read their own #. */
const OUTSIDE: Record<string, { in: string; words: readonly string[] }> = { "/connect/app": { in: "web/src/app/connect/app/ConsentClient.tsx", words: ["request"] }, "/connect": { in: "web/src/app/connect/ConnectClient.tsx", words: ["token"] } };

/** What is wrong with an address of the app, or null. */
function lost(address: string): string | null {
  const [, path = "", search = "", hash = ""] = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(address)!, own = OUTSIDE[path];
  if (!routed(path)) return "no page has this address";
  if (own) return !hash || own.words.includes(hash.slice(1)) ? null : `nothing there opens at ${hash}`;
  const here = hereOf(path, hash, search, { solana: true, perps: true });
  if (here.page === "no-such-wallet") return "it names an account there is not";
  if (here.place === "home" && here.page === "" && !["/", "/home", "/app"].includes(path)) return hash ? `nothing there opens at ${hash}` : null;
  if (!here.open) return null;
  const at = `${here.place}/${here.page}`, o = openOf(here.open);
  const opens = at === "settings/" ? o.ask || o.line !== null || o.thing !== "me" || here.open === "me" : at === "home/create" ? askedOf(here.open) !== null || askOf(here.open) !== undefined : at === "money/account" && PARTS["money/"]!.words.slice(2).includes(here.open) ? true : at === "money/in" && here.open.startsWith("send-") ? here.open === "send-x" || isNetwork(here.open.slice(5)) : PARTS[at]?.words.includes(here.open);
  return opens ? null : `nothing there opens at #${here.open}`;
}
/** What is wrong with an address of the website, or null. */
function lostOnSite(address: string): string | null {
  const [, path = "", hash = ""] = /^([^?#]*)(?:\?[^#]*)?(#.*)?$/.exec(address)!;
  if (!routed(path, SITE)) return "no page of the website has this address";
  return !hash || read(`site/app${path.replace(/\/$/, "")}/page.tsx`).includes(`id="${hash.slice(1)}"`) ? null : `nothing there has the id ${hash.slice(1)}`;
}
// A word nobody here knows can be anything where one is due (/t/·, #trade-·), and says nothing where it is all there is (#·).
const whole = (path: string, search = "", hash = ""): string => `${path.replace(/·/g, "x")}${search.replace(/·/g, "x")}${hash === "#·" ? "" : hash.replace(/·/g, "x")}`;
/** Those with the app's own name in front. */
const named = (text: string): string[] => [...text.matchAll(/(?:https:\/\/app\.merrymen\.dev|(?:http:\/\/)?localhost:3100)((?:\/(?:[\w-]+|·))*)(\?[\w=&%.·-]+)?(#[\w·-]+)?/g)].filter((m) => !/^\.\w/.test(text.slice(m.index + m[0].length)) /* a file, not a page */).map((m) => whole(m[1] || "/", m[2], m[3]));
/** The addresses in a sentence: with our own name in front, with a # or an account behind, or given to something that goes there. */
function addressesIn({ text, link }: Pick<Said, "text" | "link">): string[] {
  if (link && !text.startsWith("http")) { if (/\.\w+$/.test(text)) return []; const m = /^(\/(?:[\w-]+(?:\/(?:[\w-]+|·))*)?)(\?[^#]*)?(#.*)?$/.exec(text); return m ? [whole(m[1]!, m[2], m[3])] : []; }
  const bare = [...text.matchAll(/(?<![\w./:}%)\]·-])(\/[a-z][a-z-]*(?:\/(?:[\w-]+|·))*)(\?[\w=&%.·-]+)?(#[\w·-]+)?/g)].filter((m) => m[3] || /[?&](?:wallet|for)=/.test(m[2] ?? "")).map((m) => whole(m[1]!, m[2], m[3]));
  return [...named(text), ...bare].filter((a) => !/^\/(?:api|mcp)\//.test(a));
}

test("every address in a sentence, a link or a document opens its page, and the part of it that stands behind the #", () => {
  const all = SAID.flatMap((s) => addressesIn(s).map((address) => ({ ...s, address, sites: ON_SITE.test(s.file) && !named(s.text).includes(address) })));
  const kinds = new Set(all.map((a) => a.address)); assert.ok(all.length > 400 && kinds.size > 90, `${all.length} addresses read, ${kinds.size} different ones`);
  for (const f of ["worker/src/telegram/kill-confirm.ts", "cli/bin.mjs", "packages/core/src/explain.ts", "web/src/lib/live-blocker.ts", "web/src/mcp/tools/agents.ts", "README.md", "site/app/page.tsx", "site/app/docs/page.tsx", "site/components/Footer.tsx"]) assert.ok(all.some((a) => a.file === f), `none read in ${f}`);
  none(all.flatMap((a) => { const why = a.sites ? lostOnSite(a.address) : lost(a.address); return why ? [`${a.file}:${a.line} ${a.address}: ${why}`] : []; }));
});

test("a # is known here only as long as the page's own file reads it", () => {
  for (const [at, { in: file, words }] of [...Object.entries(PARTS).map(([k, v]) => [k, { ...v, in: `web/src/world/${v.in}` }] as const), ...Object.entries(OUTSIDE)]) {
    const code = read(file); for (const w of words) assert.ok(new RegExp(`"${w}"|[{ ]${w}:`).test(code), `${at}: ${file} has no word for #${w}`);
  }
});

test("an address that leads nowhere is found, and so is a part no page opens", () => {
  for (const good of ["/", "/home#trade-7", "/home#start", "/grant?chain=4663#resign", "/grant#permission-security", "/settings#trencher-mode", "/settings?x=x#proposal", "/create#ask-lose", "/create#number", "/t/0xabc", "/a/x", "/you#merrymen", "/withdraw?wallet=perps", "/create?for=perps", "/lookup", "/connect/setup/x", "/connect/app#request", "/limits"]) assert.equal(lost(good), null, good);
  for (const bad of ["/deposit#send-moon", "/wallet", "/explore", "/desk", "/grant/new", "/grant#security", "/settings#custom-tokens", "/settings#advanced", "/home#wallet", "/markets#trending-now", "/perps#desk", "/perps?wallet=solana", "/create#wallet", "/you#withdraw", "/connect/app#x"]) assert.ok(lost(bad), bad);
  assert.deepEqual(addressesIn({ text: "open https://app.merrymen.dev/grant#resign, or go to /settings#telegram. See https://example.org/a/b#c and docs/x.md#y", link: false }), ["/grant#resign", "/settings#telegram"]);
  for (const good of ["/", "/docs#wallet", "/#install", "/#features", "/privacy"]) assert.equal(lostOnSite(good), null, good);
  for (const bad of ["/grant", "/settings#telegram", "/docs#wallets", "/#nowhere"]) assert.ok(lostOnSite(bad), bad);
  assert.deepEqual(addressesIn({ text: "https://app.merrymen.dev/create#ask", link: true }), ["/create#ask"]); assert.deepEqual(addressesIn({ text: "https://example.org/a", link: true }), []);
  assert.deepEqual(addressesIn({ text: "/deposit", link: true }), ["/deposit"]); assert.deepEqual(addressesIn({ text: "/t/·", link: true }), ["/t/x"]); assert.deepEqual(addressesIn({ text: "open https://app.merrymen.dev/wallet) now", link: false }), ["/wallet"]);
});

/** ── A WORD WITH A SLASH ────────────────────────────────────────────────────────────────────────────────────────── */
/** What the bot answers to: read from where it takes a command apart. */
const COMMANDS = new Set(["worker/src/telegram/interpreter.ts", "worker/src/telegram/service.ts"].flatMap((f) => [...read(f).matchAll(/case "([a-z_]+)":|name === "([a-z_]+)"/g)].map((m) => m[1] ?? m[2]!)));
/** And what others answer to: an assistant with our plugins in it by their names and the names of their skills. */
const SKILLS = readdirSync(new URL("plugins/", ROOT)).flatMap((p) => { const skills = new URL(`plugins/${p}/skills/`, ROOT); return [p, ...(existsSync(skills) ? readdirSync(skills) : [])]; });
const THEIRS = new Set([...SKILLS, "newbot", "setprivacy", "setjoingroups" /* BotFather */, "plugin", "reload-plugins", "mcps", "loop" /* assistants' own */, "health" /* a server of the research */, "urls" /* "links/urls" */]);
test("a bare /word in a sentence is a page of the app or a command of the bot", () => {
  assert.ok(COMMANDS.size > 60, `${COMMANDS.size} commands read`);
  const all = SAID.filter((s) => !s.link && /\s/.test(s.text.trim())).flatMap((s) => [...s.text.matchAll(/(?:^|[\s(“"'‘>*`])\/([a-z][a-z_-]{1,30})(?![\w/$-]|[.:]\w)(?=$|[\s).,;:!?"'”’<*`#])/g)].map((m) => ({ ...s, word: m[1]! })));
  assert.ok(all.length > 300, `${all.length} of them read`);
  none(all.filter(({ file, word }) => !COMMANDS.has(word) && !THEIRS.has(word) && lost(`/${word}`) && !(ON_SITE.test(file) && !lostOnSite(`/${word}`)) && !file.startsWith("site/app/api/") /* the desk for builders names what the partner API answers to */).map((s) => `${s.file}:${s.line} /${s.word}`));
});

/** ── MONEY → … ──────────────────────────────────────────────────────────────────────────────────────────────────── */
const boards = (...files: string[]) => files.flatMap((f) => [...read(`web/src/world/places/money/${f}`).matchAll(/say\((?:\w+ [!=]==? "\w*" \? )?"(\w+)"/g)].map((m) => (MONEY as Record<string, string>)[m[1]!] ?? "")).filter((w) => w && w.length < 40);
const ON_MONEY = boards("front.tsx", "more.tsx"), ON_ACCOUNT = boards("account.tsx");
/** What is wrong with a way through Money as it is named, or null. */
function wrongOnMoney(rest: string): string | null {
  const named = (names: readonly string[], s: string) => [...names].sort((a, b) => b.length - a.length).find((n) => s.replace(/^“/, "").startsWith(n) && !/^[\p{L}\d]/u.test(s.replace(/^“/, "").slice(n.length)));
  const first = named(ON_MONEY, rest); if (!first) return `nothing on Money is called like the start of "${rest.slice(0, 40)}"`;
  const then = /^”? → (.*)/.exec(rest.replace(/^“/, "").slice(first.length))?.[1]; if (then === undefined) return null;
  return named(first === MONEY.account ? ON_ACCOUNT : ON_MONEY, then) ? null : `nothing under "${first}" is called like the start of "${then.slice(0, 40)}"`;
}
test("“Money → …” names a board that hangs there", () => {
  const all = SAID.flatMap((s) => [...s.text.matchAll(/Money → /g)].map((m) => ({ ...s, rest: s.text.slice(m.index + m[0].length) }))); assert.ok(all.length > 3, `${all.length} of them read`);
  none(all.flatMap((s) => { const why = wrongOnMoney(s.rest); return why ? [`${s.file}:${s.line} ${why}`] : []; }));
  for (const good of [`${MONEY.add} on the web`, `“${MONEY.out}”.`, `${MONEY.account} → ${MONEY.keys}`]) assert.equal(wrongOnMoney(good), null, good);
  for (const bad of ["Permission", "Wallet & permissions", "Withdraw", `${MONEY.account} → Security`]) assert.ok(wrongOnMoney(bad), bad);
});

/** ── NAMES OF THE OLD APP ───────────────────────────────────────────────────────────────────────────────────────── */
/** What was called so, and what is there now. */
const GONE: readonly (readonly [RegExp, string])[] = [
  [/\bwallet (?:&|and) permissions\b/i, "Money, or the permission page (/grant)"],
  [/\bwallet (?:page|screen|panel|tab)\b/i, "Money; keys are at /you#keys"],
  [/\b(?:the|your) (?:me|you) (?:page|tab|screen)\b/i, "My account (/you)"],
  [/\bwithdraw (?:page|screen)\b/i, "Money → Take money out (/withdraw)"],
  [/\bexplore (?:page|tab|screen)\b|\b(?:in|on|under|open) Explore\b/, "Market (/markets)"],
  [/\bfeed (?:page|tab|screen)\b|\bboard (?:page|tab|screen)\b/i, "Agents: Just now (/feed), Ranking (/leaders)"],
  [/\bdashboard\b/i, "the app, or the place itself"],
  [/\bperps (?:desk|panel)\b|\bperpetuals? (?:desk|panel)\b/i, "the Perps page (/perps)"],
  [/\bkill all agents\b|\bstop all agents\b/i, "“Stop all of mine” (/grant#permission-security)"],
  [/\badvanced settings\b|\bcustom tokens & discovery\b|\btell your agent\b/i, "a line in Settings"],
  [/\blet trencher trade for real\b/i, "“Real money in the hunt”, Settings → New coins"],
  [/\bscout (?:mode|budget)\b/i, "“Coins nobody can price” and the budget under it, Settings → New coins"],
  [/\bturn(?:ed|ing)? (?:on )?“?Live trading\b|\bswitch(?:ed|ing)? (?:on )?“?Live trading\b/, "“Trade with real money”, Settings → Real money"],
  [/\brevoke on-chain\b/i, "“End it on the chain” (/grant#permission-security)"],
];
/** Where an old name may stand, and why. */
const MAY: readonly (readonly [file: RegExp, name: RegExp, why: string])[] = [
  [/^packages\/core\/src\/(settings-catalog|token)\.ts$|^web\/src\/lib\/chat-commands\.ts$/, /./, "the phones' apps are built from these files and call their own pages so; for this app the bot says setting-places.ts and the chat command-words.ts"],
  [/^web\/src\/world\/logic\/command-words\.ts$/, /./, "the sentence of the shared list that it replaces"],
  [/^packages\/core\/src\/explain\.ts$/, /wallet page|scout mode/i, "the entry that tells what the old pages are called now"],
  [/^web\/src\/world\/places\/settings\/words\.ts$/, /./, "old names that find a line in the search"],
  [/^web\/src\/lib\/agent-chat\.ts$/, /wallet screen|dashboard/i, "told to the model as a place that is not there; and the name of a kind of setting"],
  [/^worker\/src\/(index|orchestrator|fomo-child|chain-gap-booking|telegram-hold)\.ts$/, /scout budget|dashboard/i, "lines for whoever runs the server, and the name of a kind of setting"],
  [/^worker\/src\/telegram\/(service|settings-chat|interpreter)\.ts$|^worker\/src\/telegram\/tg-groups\/(coins|desk)\.ts$/, /dashboard/i, "the name of a kind of setting, and what the model is told about it"],
  [/^packages\/core\/src\/site-scan\.ts$/, /dashboard/i, "a word on other people's sites"],
  [/^site\/components\/PrivacyPolicyDoc\.tsx$/, /wallet & permissions|wallet screen|dashboard/i, "the privacy policy: only the owner changes its words"],
  [/^cli\/(build|pack|prepublish|publish)[\w-]*\.mjs$/, /dashboard/i, "lines for whoever builds the package"],
];
/** The old name in a sentence, or null. Somebody else's dashboard (Pimlico's, Groq's) is no page of ours, and the website's page that shows what an account holds has had the address /dashboard for long. */
const oldName = (text: string): { name: string; now: string } | null => { for (const [name, now] of GONE) { const m = name.exec(text.replace(/dashboard\.\w+\.\w+|^\/dashboard$/g, "").replace(/\b(?:Pimlico|Privy|Railway|Helius|Alchemy|Groq)(?:'s|’s)? dashboard\b/gi, "")); if (m) return { name: m[0], now }; } return null; };
test("no sentence calls a place by its old name", () => {
  none(SAID.flatMap((s) => { const old = oldName(s.text); return old && !MAY.some(([file, name]) => file.test(s.file) && name.test(old.name)) ? [`${s.file}:${s.line} "${old.name}" is now ${old.now}`] : []; }));
  for (const bad of ["Open Wallet & permissions", "on the wallet page", "Withdraw on the Me page", "press Kill all agents", "turn on Live trading in Settings", "see the dashboard", "in Advanced settings"]) assert.ok(oldName(bad), bad);
  for (const good of ["Review wallet and permission", "get a key at dashboard.pimlico.io", "it can never turn on live trading", "the permission page (/grant)", "exploring pages", "explored the page"]) assert.equal(oldName(good), null, good);
});

/** ── A SETTING NOBODY MAY CHANGE BY A SENTENCE ──────────────────────────────────────────────────────────────────── */
test("a refusal that says where a setting is changed has this app's place for every setting it can name", () => {
  const named = SETTINGS_CATALOG.filter((e) => e.route === "secret" || (e.kind === "special" && e.route !== "sealed")); assert.ok(named.length >= 7, `${named.length} of them`);
  for (const e of named) {
    const place = PLACE_IN_THE_APP[e.key], line = lineForKey(e.key); assert.ok(place, `${e.key} has no place in worker/src/setting-places.ts`); assert.ok(line, `${e.key} has no line in Settings`);
    const thing = LINES[line].thing, names = [SETTINGS[thing], (SETTINGS as Record<string, string>)[`${thing}Short`]].filter(Boolean); assert.ok(names.some((n) => place.startsWith(`Settings → ${n}`)), `${e.key} is under ${names.join(" / ")}, not in "${place}"`);
    const said = /“(.+)”/.exec(place)?.[1]; if (said) assert.equal(said, (SETTINGS as Record<string, string>)[`${line}_n`], e.key);
  }
  for (const key of Object.keys(PLACE_IN_THE_APP)) assert.ok(named.some((e) => e.key === key), `${key} is not refused with a place`);
});
