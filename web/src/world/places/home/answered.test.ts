/**
 * AN ANSWER THAT COMES WHILE SOMEBODY LOOKS ELSEWHERE.
 *
 * Asking takes a while and nobody stands and waits: they go and look at the market, or at Home, and the answer comes, or the
 * order ends. It used to be told to nobody on a desktop, because the mark for it was on a bar that is hidden there. So there
 * is a line at Home that says it came, in the words of what it is (an answer, a question that got none, an order that did not
 * go through), and that leads to it. It is gone once it was read, wherever that was; and it never says so about a trade the
 * agent made by itself, which nobody asked for and which Home tells anyway.
 */
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { bought, FEED, HOUR, json, MIN, NOW, open, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { HOME } from "./words";

type Page = Awaited<ReturnType<typeof open>>;
const home = sayOf(HOME);
let answer: ((r: Response) => void) | null = null;
afterEach(() => { answer = null; });

/** Asked in the talk, and left for another page before anything came. */
async function asked(to: string, o: Partial<Server> = {}): Promise<Page> {
  const p = await open("/agent", { ...o, answer: (url, init) => (url === "/api/chat" && init?.method === "POST" ? new Promise<Response>((r) => { answer = r; }) : o.answer?.(url, init) ?? null) });
  await p.write(/Write to Robin/, "Why is it so quiet?"); await p.tap("Send"); await p.go(to); await p.settle(); return p;
}
const line = (p: Page) => [...p.container.querySelectorAll<HTMLElement>(".home-notes li")].find((l) => l.dataset.kind === "answered")?.textContent ?? null;
const come = async (p: Page, body: unknown, status = 200) => { answer!(json(body, status)); await p.settle(); };

it("it is said at Home, once it is there and not before, and leads to the talk; whoever read it is not told again", async () => {
  const p = await asked("/home");
  try {
    assert.equal(line(p), null, "nothing came yet"); await come(p, { reply: "Nothing was cheap enough." });
    const said = line(p); assert.ok(said?.includes(home("nAnswer")), p.text()); assert.ok(!said!.includes("cheap"), "what it says is in the talk");
    await p.tap(home("nAnswerRead")); await p.settle(); assert.match(p.text(), /Nothing was cheap enough\./);
    await p.go("/home"); await p.settle(); assert.equal(line(p), null, "it was read");
  } finally { await p.done(); }
});

it("it waits on another page too, until Home is seen", async () => {
  const p = await asked("/markets");
  try { await come(p, { reply: "Nothing was cheap enough." }); await p.go("/home"); await p.settle(); assert.ok(line(p)?.includes(home("nAnswer")), p.text()); } finally { await p.done(); }
});

it("a question that got no answer is not called answered", async () => {
  const p = await asked("/home");
  try { await come(p, { error: "x" }, 500); const said = line(p); assert.ok(said?.includes(home("nNoAnswer")), p.text()); assert.ok(!said!.includes(home("nAnswer"))); assert.ok(p.find(home("nAnswerWhy"))); } finally { await p.done(); }
});

it("what comes while the talk is open is read there", async () => {
  const p = await asked("/agent");
  try { await come(p, { reply: "Nothing was cheap enough." }); assert.match(p.text(), /Nothing was cheap enough\./); await p.go("/home"); await p.settle(); assert.equal(line(p), null); } finally { await p.done(); }
});

it("a trade the agent made by itself is nobody's answer", async () => {
  const old = bought(1, 5, 3 * HOUR), p = await open("/home", { feed: { ...FEED, trades: [old] } });
  try { p.now({ feed: { ...FEED, trades: [bought(2, 5, MIN), old] } }); await p.later(2 * MIN); await p.settle(); assert.equal(line(p), null, p.text()); assert.ok(NOW > 0); } finally { await p.done(); }
});
