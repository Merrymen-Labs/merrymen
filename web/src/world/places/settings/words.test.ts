/** THE WORDS OF HIS TENT, held to the rules the whole app is written by. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { it } from "node:test";
import { FIELDS } from "../../logic/usePerpsSettings";
import { ELSEWHERE, hasOldName } from "./find";
import { MEANS } from "./line";
import { WAY_IDS } from "./reads";
import { LINE_IDS, lineOf, THING_IDS } from "./table";
import { WAY_WORD } from "./tell";
import { SETTINGS } from "./words";

const HERE = new URL(".", import.meta.url), all = (["", "things/", "look/"] as const).flatMap((d) => readdirSync(new URL(d || "./", HERE)).map((f) => d + f)), tsx = all.filter((f) => f.endsWith(".tsx")), source = (f: string) => readFileSync(new URL(f, HERE), "utf8");
/** Sentences about money and consent that stand here word for word as they always stood. */
const QUOTED: ReadonlySet<string> = new Set(["hunt_h3"]);

it("promises nothing that nobody can keep", () => {
  const never = [/24\/7/i, /never sleeps/i, /while you sleep/i, /guarantee/i, /\bsafe(ly|r)?\b/i, /risk.?free/i, /\bsmart\b/i, /beats? the market/i, /profit you will/i, /\binstant/i, /never have to trust/i, /on-chain limits/i, /we'll e?mail/i, /last four/i, /market cap/i, /overtook/i, /\bfailed\b/i, /\bepoch\b/i, /\bslot\b/i, /\blegs?\b/i, /\bthee\b|\bthou\b|\bsire\b|\bye\b/i];
  for (const [key, words] of Object.entries(SETTINGS)) if (!QUOTED.has(key)) for (const n of never) assert.ok(!n.test(words), `${key}: ${n} in "${words}"`);
  assert.match(SETTINGS.hunt_h3, /not guaranteed/);
});
it("nobody is he or she", () => { for (const [key, words] of Object.entries(SETTINGS)) assert.ok(!/\b(he|she|his|him|her|hers)\b/i.test(words), `${key}: ${words}`); });
it("speaks of its own lines by the names they have here: whoever is told of an older name looks for a line that isn't there", () => {
  // The older names live on in `_o`, where one can still look for them; a class vault is named where launches are spoken of as such.
  for (const [key, words] of Object.entries(SETTINGS)) if (!/_o$/.test(key) && key !== "circleHeld") assert.ok(!/scout (mode|budget|token|position)|class (route|vault)|\bConnections\b|live.trading|trading mode|per.token limit|max per token/i.test(words), `${key}: ${words}`);
  assert.ok(SETTINGS.launches_m.includes(`“${SETTINGS.scout_n}”`)); assert.ok(SETTINGS.launches_m.includes(`“${SETTINGS.vault_n}” under ${SETTINGS.box}`)); assert.equal(lineOf("vault").thing, "box"); assert.ok(LINE_IDS.indexOf("scout") < LINE_IDS.indexOf("launches"), "above it"); assert.equal(lineOf("scout").thing, lineOf("launches").thing);
});
it("every hole has a name a sentence can be filled with", () => { for (const [key, words] of Object.entries(SETTINGS)) assert.ok(!/\{(?!\w+\})/.test(words), key); });
it("what other agents do is theirs: nobody is copied or followed", () => { for (const [key, words] of Object.entries(SETTINGS)) assert.ok(!/\b(cop(y|ies|ied|ying)|follow(s|ed|ing)?)\b(?! it\b)[^.]*\b(trades?|trader|agents?|wallets?)\b/i.test(words) || /not copy trading/i.test(words), `${key}: ${words}`); });
it("practice is named only where experts look", () => { for (const [key, words] of Object.entries(SETTINGS)) if (/\b(practi[cs]e|pretend|paper trad)/i.test(words)) assert.ok(/^(practice|practicemoney|p_off|box|hunt|real|way|o_|find|also)/.test(key), `${key}: ${words}`); });

it("no English is written into a drawing: words are kept where they can be translated", () => {
  for (const f of tsx) {
    const code = source(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
    const between = [...code.matchAll(/>\s*([A-Za-z][A-Za-z ,.'’!?-]{2,})\s*</g)].map((m) => m[1]!.trim()).filter((t) => !/^(string|number|boolean|void|null|never|unknown|ReactNode|Promise|T|Uniswap|Rialto)$/.test(t) && !/\b(return|const|extends|new)\b/.test(t));
    assert.deepEqual(between, [], `${f} has words between tags`);
    for (const m of code.matchAll(/\b(?:aria-label|label|title|placeholder|alt|hint)="([^"]*[a-z]{3}[^"]*)"/g)) if (!/^https:\/\//.test(m[1]!)) assert.fail(`${f}: ${m[0]}`);
  }
});
it("every word is used, so that nobody translates what nobody reads", () => {
  const code = all.filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && f !== "words.ts").map(source).join("\n"), spoken = new Set([...code.matchAll(/["'`](\w+)["'`]/g)].map((m) => m[1]!));
  /** Names that are put together: a line's sentences, a thing's names, the parts of a face. */
  const made = [/_(sky|n|m|s|f|l|o|h|s0|s1|sN|sP|v0|v1|vN)$/, /^\w+Short$/, /^o_/, /^[wd]_/, /^k_/, /^pp_/, /^go_/, /^level_/, /^perps_[sv](\d|H|U|None)$/, /^mir_(b|h|e|s|w|m|c|p|x)_/, /^mir_new\d$/, /^c_/, /^buys_/, /^tg_/];
  const unused = Object.keys(SETTINGS).filter((k) => !spoken.has(k) && !made.some((r) => r.test(k))); assert.deepEqual(unused, []);
});
it("every word that is put together out of parts is there: a sentence never breaks into its own name", () => {
  const code = all.filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && f !== "words.ts").map(source).join("\n"), has = (k: string) => assert.ok(k in SETTINGS, k);
  for (const id of LINE_IDS) has(`${id}_n`); for (const t of THING_IDS) { has(`${t}_sky`); has(`${t}Short`); has(t); } for (const id of MEANS) has(`${id}_m`); for (const id of LINE_IDS) if (hasOldName(id)) has(`${id}_o`); for (const e of Object.keys(ELSEWHERE)) has(`go_${e}`);
  for (const id of WAY_IDS) { const w = WAY_WORD[id]!; for (const p of ["o", "w", "d", "buys"]) has(`${p}_${w}`); } for (const p of ["careful", "balanced", "bold"]) { has(`level_p${p}`); has(`level_${p}`); } for (const s of ["0", "1", "H", "U", "None"]) { has(`perps_s${s}`); has(`perps_v${s}`); } for (const [k] of FIELDS) has(`pp_${k}`);
  for (const m of code.matchAll(/<Plain field="(\w+)"/g)) has(`k_${m[1]}`); for (const m of code.matchAll(/say\(`k_\$\{k\}`\)/g)) assert.ok(m); for (const k of ["bundlerApiKey", "bundlerUrl", "rpcMainnet", "rpcTestnet", "bitqueryApiKey", "merrymenToken", "fomoApiKey", "rialtoApiKey", "telegramTranscribeKey"]) has(`k_${k}`);
  for (const id of LINE_IDS) if (lineOf(id).figure) has(`${id}_n`);
});
