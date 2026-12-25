/**
 * WHOSE FACE IS IT. A name is typed by an owner and can be anybody's: there was a time when every agent called Robin had
 * the same face, and a rename gave an agent another one. The face belongs to the public address, everywhere an agent is
 * drawn, and to nothing else. Drawn on the ranking, because every agent there is stands in it.
 */
import { NOW, json, open, sec, type Server } from "../../stand-in";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { mintSlug } from "@merrymen/identity-store";
import { drawWith } from "../../frame/Portrait";
import { lookOf, type Look } from "../../look";

const ADDRESS = /^[0-9a-hjkmnp-tv-z]{16}$/;
/** What was drawn, in words: the brush writes down who sat for it. */
const picture = (l: Look) => `data:,${encodeURIComponent(JSON.stringify([l.body, l.dyes, l.face, l.worn]))}`;
const row = (name: string, slug: string | null) => ({ slug, name, mode: "live", landed: 0, liveFills: 0, pnlBps: null, unrankedWhy: "inactive", curve: [], lastSeen: sec(NOW - 30_000) });
/** The looks as the route answers them: one name in the question that is no address, and nobody gets an answer. */
const looks = (url: string, chosen: Record<string, Look>) => {
  const asked = new URL(url, "https://app.example.test").searchParams.get("slugs"); if (asked === null) return json({ slug: null, look: null });
  const all = asked.split(","); if (!all.every((s) => ADDRESS.test(s))) return json({ error: "Name one to 60 agents by their public address, with commas between.", code: "slugs-not-right" }, 400);
  return json({ looks: Object.fromEntries(all.filter((s) => chosen[s]).map((s) => [s, chosen[s]])) });
};
const server = (agents: ReturnType<typeof row>[], chosen: Record<string, Look> = {}): Server => ({
  answer: (url) => (url.includes("/api/leaderboard") ? json({ source: "db", agents, retired: 0 }) : url.startsWith("/api/look") ? looks(url, chosen) : null),
});

async function ranking(agents: ReturnType<typeof row>[], chosen?: Record<string, Look>) {
  drawWith(async (l) => picture(l));
  // Every row is on the page: nobody has to scroll to be drawn.
  const p = await open("/leaders", server(agents, chosen), { before: () => Object.defineProperty(globalThis, "IntersectionObserver", { configurable: true, writable: true, value: undefined }) });
  // The looks are asked for together, a moment after the rows are drawn: a page that stands still has not asked yet.
  for (let i = 0; i < 200 && !p.sent.some((r) => r.url.startsWith("/api/look?slugs=")); i++) await new Promise((r) => setTimeout(r, 10));
  await p.settle();
  return { ...p, faces: () => [...p.container.querySelectorAll(".ag-rank .mw-row")].map((r) => ({ name: agents.find((a) => r.textContent?.includes(a.name))?.name ?? r.textContent, src: r.querySelector("[data-face] img")?.getAttribute("src") ?? null })) };
}
afterEach(() => drawWith(null));

test("two agents called Robin have two faces, and a rename keeps an agent's own", async () => {
  const [a, b] = [mintSlug(), mintSlug()], before = await ranking([row("Robin", a), row("Robin", b)]), [one, two] = before.faces().map((f) => f.src); await before.done();
  assert.ok(one && two, "somebody on the ranking was not drawn at all"); assert.notEqual(one, two);
  const after = await ranking([row("Amber Heron", a), row("Robin", b)]), [renamed, other] = after.faces(); await after.done();
  assert.equal(renamed!.name, "Amber Heron"); assert.equal(renamed!.src, one, "a new name brought a new face"); assert.equal(other!.src, two);
});

test("the look an owner chose is what everybody sees, also while an agent without an address stands in the same table", async () => {
  // A running agent from before there were public addresses is listed without one. The table gives it a stand-in for the
  // address, the looks were asked for with that in the list, and the whole question was refused: one such row, and every
  // agent on the page stood there in the clothes it was born with.
  const mine = mintSlug(), chosen = lookOf("the coat somebody chose"), p = await ranking([row("Heron", mine), row("Old Tom", null)], { [mine]: chosen });
  try {
    const asked = p.sent.filter((s) => s.url.startsWith("/api/look?slugs=")).flatMap((s) => new URL(s.url, "https://app.example.test").searchParams.get("slugs")!.split(","));
    assert.ok(asked.includes(mine), "nobody asked what it wears"); assert.deepEqual(asked.filter((s) => !ADDRESS.test(s)), []);
    assert.equal(p.faces().find((f) => f.name === "Heron")!.src, picture(chosen));
  } finally { await p.done(); }
});

test("and that one keeps its face when the table is turned round", async () => {
  const tom = row("Old Tom", null), others = [row("Heron", mintSlug()), row("Wren", mintSlug())];
  const first = await ranking([tom, ...others]), then = first.faces().find((f) => f.name === "Old Tom")!.src; await first.done();
  const last = await ranking([...others, tom]), now = last.faces().find((f) => f.name === "Old Tom")!.src; await last.done();
  assert.ok(then); assert.equal(now, then);
});
