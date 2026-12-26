/**
 * THE LOOK KEEPS A FEW PROMISES THAT NOBODY SEES BREAK.
 *
 * None of these fails loudly. A letter the face does not have is quietly taken
 * from another one; a control that shrank to its words still works with a
 * mouse; a colour that cannot be read looks fine to whoever chose it; and two
 * sheets that both own a class name are right until the day they load in the
 * other order. So the sheets that are shipped are read here, never a list that
 * is kept beside them: a test that restated them would go on passing while the
 * sheets said something else.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { describe, it } from "node:test";
import { SUPPORTED } from "@/lib/locale";

type Rule = { at: string | null; selectors: string[]; body: string; sheet: string };
const HERE = new URL("./", import.meta.url), FONTS = new URL("../../public/fonts/", import.meta.url);
const bare = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, " ");
/** Only the commas between selectors, never the ones inside of `:is()`. */
function apart(head: string): string[] {
  const out: string[] = []; let depth = 0, from = 0;
  for (let i = 0; i < head.length; i++) { const c = head[i]!; if (c === "(" || c === "[") depth++; else if (c === ")" || c === "]") depth--; else if (c === "," && !depth) { out.push(head.slice(from, i)); from = i + 1; } }
  return [...out, head.slice(from)].map((s) => s.trim()).filter(Boolean);
}
/** Every rule with the at-rule it sits in: a text search cannot tell one for a wide window from one for all. */
function rules(css: string, sheet: string): Rule[] {
  const out: Rule[] = [], at: string[] = []; let head = "";
  for (let i = 0; i < css.length; i++) {
    const c = css[i]!;
    if (c === "}") { at.pop(); head = ""; continue; } if (c === ";" && !at.length) { head = ""; continue; } if (c !== "{") { head += c; continue; }
    const name = head.trim().replace(/\s+/g, " "); head = "";
    if (/^@(?!font-face|property)/.test(name)) { at.push(name); continue; }
    const end = css.indexOf("}", i); assert.ok(end > i, `${sheet}: ${name} is not closed`); out.push({ at: at.at(-1) ?? null, selectors: apart(name), body: css.slice(i + 1, end), sheet }); i = end;
  }
  return out;
}
const names: string[] = []; (function walk(dir: URL, under: string) { for (const n of readdirSync(dir)) { if (statSync(new URL(n, dir)).isDirectory()) walk(new URL(`${n}/`, dir), `${under}${n}/`); else if (n.endsWith(".css")) names.push(under + n); } })(HERE, "");
const SHEETS = names.map((n) => ({ name: n, css: bare(readFileSync(new URL(n, HERE), "utf8")) })), ALL = SHEETS.flatMap((s) => rules(s.css, s.name)), still = ALL.filter((r) => !r.at?.startsWith("@keyframes"));
const said = (r: Rule, what: string): string | null => new RegExp(`(?:^|;)\\s*${what}\\s*:\\s*([^;]+)`).exec(r.body)?.[1]?.trim() ?? null;
const only = (selector: string, what: string): string => { const v = still.filter((r) => r.at === null && r.selectors.includes(selector)).map((r) => said(r, what)).findLast((x) => x !== null); assert.ok(v, `${selector} says nothing of ${what}`); return v; };

describe("every language we ship can be written", () => {
  const spans = (s: string) => s.split(",").map((t) => { const [a, b] = t.trim().replace(/^U\+/, "").split("-"); return [parseInt(a!, 16), parseInt(b ?? a!, 16)] as const; });
  /** What Google Fonts serves under these names. Which of them a face has is read from Next's own list of it. */
  const PART: Record<string, string> = {
    latin: "0000-00FF,0131,0152-0153,02BB-02BC,02C6,02DA,02DC,0304,0308,0329,2000-206F,20AC,2122,2191,2193,2212,2215,FEFF,FFFD",
    "latin-ext": "0100-02BA,02BD-02C5,02C7-02CC,02CE-02D7,02DD-02FF,0304,0308,0329,1D00-1DBF,1E00-1E9F,1EF2-1EFF,2020,20A0-20AB,20AD-20C0,2113,2C60-2C7F,A720-A7FF",
    cyrillic: "0301,0400-045F,0490-0491,04B0-04B1,2116", vietnamese: "0102-0103,0110-0111,0128-0129,0168-0169,01A0-01A1,01AF-01B0,0300-0301,0303-0304,0308-0309,0323,0329,1EA0-1EF9,20AB",
  };
  const served = JSON.parse(readFileSync(new URL("../../../node_modules/next/dist/compiled/@next/font/dist/google/font-data.json", import.meta.url), "utf8")) as Record<string, { subsets: string[] }>;
  const own = still.filter((r) => r.selectors[0] === "@font-face").map((r) => ({ family: said(r, "font-family")!.replace(/"/g, ""), file: /url\("\/fonts\/([^"]+)"\)/.exec(r.body)![1]!, range: spans(said(r, "unicode-range")!) }));
  const has = (family: string, cp: number) => [...own.filter((f) => f.family === family).flatMap((f) => f.range), ...(served[family]?.subsets ?? []).flatMap((s) => (PART[s] ? spans(PART[s]) : []))].some(([a, b]) => cp >= a && cp <= b);
  /** Faces that lie on the reader's own device, and are trusted by their name. */
  const THEIRS = new Set(["system-ui", "sans-serif", "serif", "ui-rounded", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", "Noto Sans CJK JP", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR"]);
  const stack = (lang: string, which: "--big" | "--say") => {
    const hit = still.filter((r) => !r.at && r.selectors.some((s) => s === ".mw" || (/ \.mw$/.test(s) && [...s.matchAll(/html\[lang\|=(\w+)\]/g)].some((m) => lang === m[1] || lang.startsWith(`${m[1]}-`))))).map((r) => said(r, which)).findLast((x) => x !== null)!;
    return apart(hit.replace(/var\(--font-[\w-]+,("[^"]+")\)/g, "$1")).map((f) => f.replace(/"/g, ""));
  };
  const SAMPLES: Record<string, string> = {
    en: "Buy TSLA within your daily limit", es: "Comprar dentro de su límite diario de operación", "pt-BR": "Comprar dentro do seu limite diário de negociação", id: "Beli dalam batas harian Anda", tr: "Günlük işlem sınırınız içinde satın alın",
    vi: "Mua trong giới hạn hằng ngày của bạn — Tiếng Việt", ru: "Купить в пределах вашего дневного лимита", th: "ซื้อภายในขีดจำกัดรายวันของคุณ", "zh-CN": "在您的每日限额内买入", ja: "1日の上限の範囲内で買う", ko: "일일 한도 내에서 매수",
  };
  const letters = (lang: string) => [...new Set([...SAMPLES[lang]!])].filter((c) => c.trim());

  it("and each of them is asked for here", () => assert.deepEqual(Object.keys(SAMPLES).sort(), SUPPORTED.map((l) => l.tag).sort()));
  for (const lang of Object.keys(SAMPLES)) it(`${lang}: by a face we send, or by one that is named and lies on the device`, () => {
    for (const which of ["--big", "--say"] as const) assert.deepEqual(letters(lang).filter((c) => !stack(lang, which).some((f) => has(f, c.codePointAt(0)!) || THEIRS.has(f))), [], `${which}: ${stack(lang, which).join(", ")}`);
  });
  it("VIETNAMESE IS NOT STITCHED TOGETHER FROM TWO FACES", () => {
    // A face that has the plain letters of "Tiếng Việt" and not the ones with tones writes one word in two hands,
    // which jars more than a script that falls back as a whole. One face we send has to carry all of it.
    for (const which of ["--big", "--say"] as const) assert.ok(letters("vi").every((c) => has(stack("vi", which)[0]!, c.codePointAt(0)!)), `${which}: ${stack("vi", which)[0]}`);
    assert.ok(!letters("vi").every((c) => has("Rakkas", c.codePointAt(0)!)), "the big face has them now: the rule for vi can go");
  });
  it("what we send ourselves is there, is a font, and brings its licence", () => {
    assert.ok(own.length > 0);
    // An error page that was saved as a .woff2 is a few hundred bytes and fails where nobody looks.
    for (const f of own) { assert.ok(existsSync(new URL(f.file, FONTS)), f.file); assert.ok(statSync(new URL(f.file, FONTS)).size > 4000, f.file); assert.ok(existsSync(new URL(`${f.family.replace(/\s+/g, "")}-OFL.txt`, FONTS)), `${f.family}: the Open Font License travels with the file`); }
  });
});

describe("what is written can be read", () => {
  // WCAG 2: 4.5 to 1 for words of any size.
  const env0 = Object.fromEntries(still.filter((r) => !r.at && r.selectors.includes(".mw")).flatMap((r) => [...r.body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)].map((m) => [m[1]!, m[2]!.trim()])));
  const light = (hex: string) => { const f = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(1, 7), [r, g, b] = [0, 2, 4].map((i) => { const v = parseInt(f.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
  const ratio = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };
  const hex = (env: Record<string, string>, v: string | undefined, deep = 0): string | null => (!v || deep > 6 ? null : /^#[0-9a-f]{3,8}$/i.test(v) ? v : /^var\((--[\w-]+)/.test(v) ? hex(env, env[/^var\((--[\w-]+)/.exec(v)![1]!], deep + 1) : null);
  const INKS = ["--on", "--soft", "--quiet", "--word", "--up", "--down"];
  it("on every ground that a sheet lays, with the inks it lays with it", () => {
    const poor: string[] = []; let n = 0;
    for (const r of still) { if (!said(r, "--ground")) continue; const own = Object.fromEntries([...r.body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)].map((m) => [m[1]!, m[2]!.trim()])), env = { ...env0, ...own }, ground = hex(env, env["--ground"]); if (!ground) continue;
      // What a ground does not say itself it inherits. Gain and loss are only written where a ground has inks for them, and a word with a colour of its own needs no more.
      const mine = said(r, "color"); if (mine) env["--on"] = mine;
      for (const ink of INKS) { const c = hex(env, env[ink]); if (!c || (!own[ink] && (/--(up|down)/.test(ink) || (mine && ink !== "--on")))) continue; n++; const k = ratio(c, ground); if (k < 4.5) poor.push(`${r.sheet} ${r.selectors[0]} ${ink}${own[ink] ? "" : " (not its own)"} ${c} on ${ground}: ${k.toFixed(2)}`); } }
    assert.ok(n > 12, String(n)); assert.deepEqual(poor, []);
  });
});

describe("what is pressed is big enough for a thumb", () => {
  const px = (v: string) => Number(/^(\d+(?:\.\d+)?)px/.exec(v)?.[1]);
  it("the kit's own things, and the plain skin that everything else gets", () => {
    for (const s of [".mw-bow", ".mw-plate-in", ".mw-aside", ".mw-row-in", ".mw-word", ".mw-flip", ".mw-slip-in", ".mw-tick", ".mw-fold-b", ".mw-stone", ".mw-held"]) assert.ok(px(only(s, "min-height")) >= 44, s);
    const skin = still.filter((r) => !r.at && r.sheet === "world.css" && r.selectors.length === 1 && r.selectors[0]!.startsWith(":where(.mw ") && /^:where\(\.mw (button|:is\(input|textarea|summary|label)/.test(r.selectors[0]!) && said(r, "min-height"));
    assert.ok(skin.length >= 5, skin.map((r) => r.selectors[0]).join("\n")); for (const r of skin) assert.ok(px(said(r, "min-height")!) >= 44, r.selectors[0]);
  });
  it("a gold word is as small as it is written, and its finger room is not", () => { for (const side of ["width", "height"]) assert.equal(only(".mw-gold::after", side), "max(100%,44px)"); });
  it("whoever has only a keyboard sees where they are", () => {
    assert.match(only(".mw :focus-visible", "outline"), /^3px solid/);
    // Whatever takes that ring away has to draw one of its own.
    const gone = still.filter((r) => /^(0|none)\b/.test(said(r, "outline") ?? "")).flatMap((r) => r.selectors.filter((s) => s.includes(":focus-visible")).map((s) => s.replace(/:focus-visible.*$/, "")));
    for (const s of gone) assert.ok(still.some((r) => r.selectors.some((x) => x.startsWith(`${s}:focus-visible`) && x !== `${s}:focus-visible`) || (r.selectors.includes(`${s}:focus-visible`) && /box-shadow|background|filter|text-decoration/.test(r.body))), s);
  });
});

describe("no sheet reaches into another", () => {
  it("a class is laid down by one sheet", () => {
    const by = new Map<string, Set<string>>();
    for (const r of still) if (!r.at) for (const s of r.selectors) { const m = /^\.([\w-]+)$/.exec(s); if (m) by.set(m[1]!, (by.get(m[1]!) ?? new Set()).add(r.sheet)); }
    assert.ok(by.size > 300); assert.deepEqual([...by].filter(([, s]) => s.size > 1).map(([c, s]) => `.${c}: ${[...s].join(", ")}`), []);
  });
  it("nothing but the ground is said about a bare element", () => {
    // `button{…}` in one page's sheet paints every other page's buttons once somebody has been there.
    assert.deepEqual(still.filter((r) => r.sheet !== "base.css").flatMap((r) => r.selectors.filter((s) => !/[.#[]/.test(s) && !/^@|^:root$|^::view-transition/.test(s)).map((s) => `${r.sheet}: ${s}`)), []);
  });
});
