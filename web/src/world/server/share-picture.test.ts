import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { EVENINGS } from "../engine/stills";
import { lookFrom, type Look } from "../look";
import { fitted, spelled } from "./letters";
import { EVENING, poseOf } from "./portrait";
import { SHARE_LINE, sharePicture, wordsOn } from "./share-picture";
import { turnsUntil } from "./turns";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
test("nothing that a browser loads can bring the painter for servers along", () => {
  const all = readdirSync(WEB, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.startsWith("world/server/")), asks = all.filter((f) => /["'`][^"'`\n]*(world|\.)\/server\/(share-picture|portrait|evening|letters|art-files|pen|turns)["'`]/.test(readFileSync(path.join(WEB, f), "utf8")));
  assert.deepEqual(asks, ["app/api/share/[slug]/route.ts"]);
});
test("a packed build brings along every file the painter reads", async () => {
  const { default: config } = (await import(path.join(WEB, "../next.config.mjs"))) as { default: { outputFileTracingIncludes: Record<string, string[]> } }, named = config.outputFileTracingIncludes["/api/share/*"]!.map((f) => path.basename(f)).sort(), code = ["portrait", "evening"].map((f) => readFileSync(path.join(WEB, `world/server/${f}.ts`), "utf8")).join("\n");
  const asked = [...code.matchAll(/art(?:File|Points)\([`"]([^`"]+)[`"]/g)].flatMap(([, f]) => (f!.includes("${name}") ? ["robin", "wren", "john"].map((b) => f!.replace("${name}", b)) : [f!])).sort();
  assert.deepEqual(named, asked); assert.equal(asked.length, 11); for (const f of named) assert.ok(readdirSync(path.join(WEB, "world/art")).includes(f), f);
});
test("the evening is the one over Home", () => { const h = EVENINGS[0]! as unknown as Record<string, readonly number[]>; for (const [k, v] of Object.entries(EVENING)) assert.deepEqual([...h[k]!], [...v], k); });
test("a name is written whole or not at all", () => {
  assert.equal(spelled("Zoë"), "Zoe"); assert.equal(spelled("Łukasz  Groß 🚀"), "Lukasz Gross"); assert.equal(spelled("alpha_bot-9000"), "alpha_bot-9000"); assert.equal(spelled("ﬁn’s"), "fin's");
  for (const n of ["Робин", "罗宾", "Robin 罗", "🚀🚀", "", "  ", "...", "رobin"]) assert.equal(spelled(n), null, n);
});
test("a name of any length stays in its room, and one of two words may have two lines", () => {
  const most = { one: 190, two: 132 }; assert.deepEqual(fitted("Al", 560, most), { lines: ["Al"], size: 190 }); assert.equal(fitted("Robin of the Lost Woods", 560, most).lines.length, 2);
  const long = fitted("W".repeat(64), 560, most); assert.deepEqual(long.lines.length, 1); assert.ok(long.size >= 6 && long.size < 20);
});
test("the words on it are the name, what an agent does, and ours; what cannot be written is said in the title instead", () => {
  assert.equal(SHARE_LINE, "trades by itself, and says why"); const known = wordsOn("Robin"), other = wordsOn("罗宾"); assert.notEqual(known, other); assert.equal(other, wordsOn("Робин")); assert.doesNotMatch(known + other, /<text|<image|href/);
});
const paint = (look: Look, name: string) => sharePicture(look, name, turnsUntil(performance.now() + 20_000));
test("everybody can be painted: every body, everything worn, and it stays small enough to send", { timeout: 60_000 }, async () => {
  const worn: Look["worn"][] = [["feather", "glasses", "quiver", "bow", "fox", "fireflies"], ["bandana", "shades", "backpack", "staff", "owl", "leaves"], ["beanie", "monocle", "wings", "frog", "embers"], ["wizard", "visor", "sword"], ["tophat", "shield"], ["helm", "mug"], ["lantern"], []];
  for (const [i, w] of worn.entries()) { const look = { ...lookFrom(i + 1), body: (["robin", "wren", "john"] as const)[i % 3]!, worn: w } as Look, b = await paint(look, "Robin"), m = await sharp(b).metadata(); assert.deepEqual([m.format, m.width, m.height], ["jpeg", 1200, 630]); assert.ok(b.length < 300_000, `${w.join("+")} ${b.length}`); assert.equal(poseOf(look).does, /bow|staff|sword|shield|mug|lantern/.test(w.join(" ")) ? "idle" : "wave"); }
});
test("two faces are two pictures, the same face is the same one", { timeout: 30_000 }, async () => { const [a, b, c] = [await paint(lookFrom(1), "Robin"), await paint(lookFrom(2), "Robin"), await paint(lookFrom(1), "Robin")]; assert.ok(!a.equals(b)); assert.ok(a.equals(c)); });
test("what takes too long is put down", async () => { await assert.rejects(sharePicture(lookFrom(1), "Robin", turnsUntil(performance.now() - 1)), /too long/); });
