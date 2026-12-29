/** THE PICTURE BESIDE A LINK, asked of the real GET over the real tables: there is always one, and it is the right one. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { after, before, mock, test } from "node:test";
import { SLUG_RE } from "@merrymen/identity-store";
import { faceVersion, linkFace, linkPicture } from "@/lib/link-face";
import { ACCOUNT_A, insertAgent, openTestInstall, type TestInstall } from "@/lib/route-testing";
import { lookFrom } from "@/world/look";

let it: TestInstall, get: (slug: string, v?: string, from?: string, headers?: Record<string, string>) => Promise<Response>;
/** Written like an address, and nobody has it. */
const NOBODY = "0123456789abcdef", GENERAL = ["/og.png", "no-store"], where = (r: Response) => [r.headers.get("location"), r.headers.get("cache-control")];
before(async () => {
  mock.method(globalThis, "fetch", async () => { throw new Error("no network in this test"); }); mock.method(console, "warn", () => {});
  it = await openTestInstall(); insertAgent(it.ledger, ACCOUNT_A, { name: "Robin", beat_at: Math.floor(Date.now() / 1000) });
  const { GET } = await import("./share/[slug]/route"); get = (slug, v = "", from = "192.0.2.1", headers = {}) => GET(new Request(`http://test/api/share/${slug}${v && `?v=${v}`}`, { headers: { "x-real-ip": from, ...headers } }), { params: Promise.resolve({ slug }) });
});
after(() => { it.close(); mock.restoreAll(); });

test("an agent's picture is a JPEG that may be kept for a week under its own version, and only for now under another", async () => {
  const face = (await linkFace(it.slugA))!, v = faceVersion(face), r = await get(it.slugA, v), b = Buffer.from(await r.arrayBuffer());
  assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "image/jpeg"); assert.equal(r.headers.get("x-content-type-options"), "nosniff"); assert.equal(r.headers.get("cache-control"), "public, max-age=86400, s-maxage=604800"); assert.equal(b.readUInt16BE(0), 0xffd8); assert.ok(b.length < 300_000);
  for (const other of ["", "0123456789ab"]) assert.equal((await get(it.slugA, other)).headers.get("cache-control"), "public, max-age=300");
});
test("another name or another face is another address", async () => {
  const face = (await linkFace(it.slugA))!; assert.equal(face.name, "Robin"); assert.match(linkPicture(it.slugA, face), new RegExp(`^/api/share/${it.slugA}\\?v=[0-9a-f]{12}$`));
  assert.equal(new Set([face, { ...face, name: "Wren" }, { ...face, look: lookFrom(7) }].map(faceVersion)).size, 3); assert.equal(faceVersion({ ...face }), faceVersion(face));
});
test("where nobody lives there is a 404, and nobody keeps it", async () => {
  assert.match(NOBODY, SLUG_RE); for (const slug of [NOBODY, "Not A Slug", "../../etc", "x".repeat(300)]) { const r = await get(slug); assert.equal(r.status, 404, slug); assert.equal(r.headers.get("cache-control"), "no-store"); }
});
test("a database that cannot be read sends to the general picture", async (t) => {
  const real = DatabaseSync.prototype.prepare; const w = mock.method(DatabaseSync.prototype, "prepare", function (this: DatabaseSync, sql: string) { if (/agents|looks/i.test(sql)) throw new Error("disk I/O error"); return real.call(this, sql); }); t.after(() => w.mock.restore());
  const r = await get(it.slugA); assert.equal(r.status, 302); assert.deepEqual(where(r), GENERAL);
});
test("a painter that does not get done sends to the general picture, and the next who asks has theirs", async (t) => {
  it.ledger.exec("UPDATE agents SET name = 'Wren'"); t.after(() => it.ledger.exec("UPDATE agents SET name = 'Robin'"));
  let later = 0; const real = performance.now.bind(performance), w = mock.method(performance, "now", () => real() + (later += 20_000)), r = await get(it.slugA); w.mock.restore();
  assert.equal(r.status, 302); assert.deepEqual(where(r), GENERAL); assert.equal((await get(it.slugA)).status, 200);
});
test("whoever asks too often is sent to the general picture, and nobody else is", async () => {
  let n = 0; for (; n < 400; n++) if ((await get(it.slugA, "", "192.0.2.77")).status !== 200) break; assert.equal(n, 240); assert.deepEqual(where(await get(it.slugA, "", "192.0.2.77")), GENERAL); assert.equal((await get(it.slugA, "", "192.0.2.78")).status, 200);
});
test("the page of an agent names its own picture; an address nobody lives at, and one that could not be read, the general one", async (t) => {
  const { generateMetadata } = await import("../(app)/a/[key]/page"), picture = async (key: string) => { const m = (await generateMetadata({ params: Promise.resolve({ key }) })) as { title: string; openGraph?: { images: { url: string; alt: string }[] }; twitter?: { images: string[] } }; assert.equal(m.openGraph?.images[0]!.url, m.twitter?.images[0]); return [m.title, m.openGraph?.images[0]!.url]; };
  const face = (await linkFace(it.slugA))!; assert.deepEqual(await picture(it.slugA), ["Robin · Merrymen", linkPicture(it.slugA, face)]); assert.deepEqual(await picture(NOBODY), ["An agent · Merrymen", "/og.png"]);
  const w = mock.method(DatabaseSync.prototype, "prepare", () => { throw new Error("disk I/O error"); }); t.after(() => w.mock.restore()); assert.deepEqual(await picture(it.slugA), ["An agent · Merrymen", "/og.png"]);
});
