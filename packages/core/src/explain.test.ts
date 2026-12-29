import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { DEFAULT_PERMISSION_DAYS } from "./autonomy";
import { CONCEPTS, conceptByTerm, conceptTooltip, conceptsFor, renderConcepts, type Concept } from "./explain";

const ROOT = join(import.meta.dirname, "..", "..", "..");

/** A source file without its comments: a sentence in a comment is not one an owner can meet. */
function code(path: string): string {
  return readFileSync(join(ROOT, path), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[\s;{}(),])\/\/[^\n]*/g, "$1");
}

/** `path (name, name), path` → every path with the names that have to stand in it. */
function cited(evidence: string): { path: string; names: string[] }[] {
  return [...evidence.matchAll(/([\w@./[\]-]+\.(?:tsx?|mjs|md))(?:\s+\(([^)]*)\))?/g)]
    .map((m) => ({ path: m[1]!, names: (m[2] ?? "").split(",").map((n) => n.trim()).filter(Boolean) }));
}

describe("the concept base is grounded", () => {
  it("the permission entry names the lifetime a new agent actually signs", () => {
    // Written out in explain.ts (a literal table the SDK bundle can drop), so
    // the default is held to it here instead.
    const entry = conceptByTerm(`Trading permission ${DEFAULT_PERMISSION_DAYS} days`);
    assert.ok(entry, "the glossary term follows DEFAULT_PERMISSION_DAYS");
    assert.ok(entry.aliases.includes(`${DEFAULT_PERMISSION_DAYS} days`));
    assert.match(entry.plain, new RegExp(`— ${DEFAULT_PERMISSION_DAYS} unless you picked`));
    assert.ok(entry.aliases.includes("7 days"), "owners of older weekly permissions still find it");
    assert.equal(conceptsFor("does my permission expire monthly")[0]?.term, entry.term);
  });

  it("every entry cites files that exist, all of them", () => {
    // An entry whose citation has rotted is a sentence the chat will repeat
    // confidently to somebody asking about their money. The citation is the
    // only thing that makes it checkable, so it has to stay true.
    const missing = CONCEPTS.flatMap((c) => {
      const files = cited(c.evidence);
      if (files.length === 0) return [`${c.term} → cites no file: ${c.evidence}`];
      return files.filter((f) => !existsSync(join(ROOT, f.path))).map((f) => `${c.term} → ${f.path}`);
    });
    assert.deepEqual(missing, [], `citations no longer resolve: ${missing.join("; ")}`);
  });

  it("and what is named in brackets still stands in that file, outside its comments", () => {
    // A file can live on after the thing it was cited for has moved away.
    const gone = CONCEPTS.flatMap((c) => cited(c.evidence)
      .filter((f) => existsSync(join(ROOT, f.path)))
      .flatMap((f) => f.names.filter((n) => !code(f.path).includes(n)).map((n) => `${c.term} → ${f.path} has no ${n}`)));
    assert.deepEqual(gone, []);
  });

  it("none of them is a screen of the app before this one", () => {
    // Those files are no longer drawn, so a sentence that is only true of them
    // is not true for anybody.
    const old = CONCEPTS.filter((c) => /web\/src\/terminal\/screens\/|web\/src\/components\/|web\/src\/terminal\/(App|Desktop)\.tsx/.test(c.evidence))
      .map((c) => `${c.term} → ${c.evidence}`);
    assert.deepEqual(old, []);
  });

  it("no citation carries a line number", () => {
    const numbered = CONCEPTS.filter((c) => /\.(?:tsx?|mjs|md):\d/.test(c.evidence)).map((c) => c.term);
    assert.deepEqual(numbered, []);
  });

  it("no entry is empty, and none leaks a file path into its prose", () => {
    for (const c of CONCEPTS) {
      assert.ok(c.term.trim(), "an entry has no term");
      assert.ok(c.plain.trim().length > 40, `${c.term}: plain is too short to be an explanation`);
      assert.ok(c.aliases.length > 0, `${c.term}: needs aliases — the term itself is rarely what people type`);
      // The prose is read aloud by an agent in character. A source path in it
      // breaks the illusion and tells the reader nothing they can act on.
      for (const field of [c.plain, c.because, c.confusable ?? ""]) {
        assert.doesNotMatch(field, /\.tsx?:\d/, `${c.term}: a citation leaked into prose`);
      }
    }
  });

  it("aliases are lowercase, so the matcher can find them", () => {
    // score() lowercases the question and compares directly. An alias with a
    // capital in it can never match, and would fail silently forever.
    const bad = CONCEPTS.flatMap((c) => c.aliases.filter((a) => a !== a.toLowerCase()).map((a) => `${c.term}: ${a}`));
    assert.deepEqual(bad, []);
  });

  it("no two entries claim the same term", () => {
    const seen = new Map<string, number>();
    for (const c of CONCEPTS) seen.set(c.term.toLowerCase(), (seen.get(c.term.toLowerCase()) ?? 0) + 1);
    const dupes = [...seen].filter(([, n]) => n > 1).map(([t]) => t);
    assert.deepEqual(dupes, []);
  });
});

/**
 * A QUOTED SENTENCE IS ONE AN OWNER CAN FIND.
 *
 * The chat hands these sentences to somebody who is looking at the app. One
 * that was reworded there, or that went with an old screen, sends them looking
 * for words that stand nowhere — and the next thing they ask is whether their
 * money is gone too. So whatever an entry sets in “curly quotes” is looked up
 * in the texts of the app itself: the pages' own words, and the files the entry
 * cites (some sentences come from the server or from the code that signs).
 *
 * … stands for what a page fills in, a {hole} there. Two sentences of a page
 * are quoted as two, unless the page says them in one breath.
 */
describe("every sentence in curly quotes stands in the app", () => {
  const WORLD = join(ROOT, "web", "src", "world");
  /** What a double-quoted, single-quoted or template literal says, its holes made alike. */
  const literals = (source: string): string[] =>
    [...source.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)]
      .map((m) => (m[1] ?? m[2] ?? m[3] ?? "").replace(/\\(["'`])/g, "$1"));
  const plain = (text: string) => text.replace(/[’ʼ]/g, "'").replace(/\$?\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, "…").replace(/\s+/g, " ").trim();
  const spoken = readdirSync(WORLD, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|(^|\/)tongues\//.test(f))
    .flatMap((f) => literals(code(join("web", "src", "world", f))))
    .map(plain)
    .filter(Boolean);
  const whole = new Set(spoken.map((s) => s.replace(/[.,:!?]+$/, "")));
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  /** Is it said? A name of up to three words has to be the whole text of a thing; a longer sentence may stand among others. */
  function stands(quote: string, own: readonly string[]): boolean {
    const want = plain(quote);
    if (!want.includes("…") && want.split(" ").length <= 3) {
      const bare = want.replace(/[.,:!?]+$/, "");
      return whole.has(bare) || own.some((s) => s.replace(/[.,:!?]+$/, "") === bare);
    }
    const says = new RegExp(`(^|[\\s“(])${want.split("…").map((p) => escape(p.trim())).join("\\s*[^.!?]{0,80}?\\s*")}($|[\\s.,:;!?)”])`);
    return spoken.some((s) => says.test(s)) || own.some((s) => says.test(s));
  }

  it("the texts of the app were found at all", () => {
    assert.ok(spoken.length > 1500, `only ${spoken.length} texts`);
    assert.ok(stands("What I hold", []));
    assert.ok(!stands("Wallet & permissions, reviewed", []));
  });

  for (const c of CONCEPTS) {
    const quotes = [c.term, c.plain, c.because, c.confusable ?? ""].flatMap((field) => [...field.matchAll(/“([^”]*)”/g)].map((m) => m[1]!));
    if (quotes.length === 0) continue;
    it(c.term, () => {
      const own = cited(c.evidence).filter((f) => existsSync(join(ROOT, f.path))).flatMap((f) => literals(code(f.path))).map(plain);
      assert.deepEqual(quotes.filter((q) => !stands(q, own)), [], "said nowhere in the app any more");
    });
  }

  it("and nobody quotes the app in straight quotes, which nothing would check", () => {
    const straight = CONCEPTS.filter((c) => /"/.test(`${c.term}${c.plain}${c.because}${c.confusable ?? ""}`)).map((c) => c.term);
    assert.deepEqual(straight, []);
  });
});

describe("selection is deterministic and bounded", () => {
  it("the same question always selects the same entries", () => {
    // The point of not asking a model what to look up: this is reproducible,
    // so a wrong answer can be traced to an entry rather than to a mood.
    const q = "what does paper mode mean";
    assert.deepEqual(conceptsFor(q).map((c) => c.term), conceptsFor(q).map((c) => c.term));
  });

  it("a question that matches nothing returns nothing", () => {
    // Silence is an answer. The prompt turns an empty block into "I'm not
    // certain", which is the behaviour replacing a confident invention.
    assert.deepEqual(conceptsFor("what is the airspeed velocity of a swallow"), []);
    assert.deepEqual(conceptsFor(""), []);
    assert.deepEqual(conceptsFor("   "), []);
  });

  it("noise words alone select nothing", () => {
    // Otherwise "what is this?" would drag in whatever sorted first and the
    // agent would confidently explain a term nobody asked about.
    assert.deepEqual(conceptsFor("what is this about"), []);
  });

  it("it never returns more than the limit", () => {
    // Prompt size is the real cost driver, and ten entries about adjacent
    // things is how an answer becomes a lecture.
    assert.ok(conceptsFor("what is my equity gas usdg wallet key balance").length <= 4);
  });

  it("A PHRASE BEATS A LOOSE WORD", () => {
    const base: Concept = { term: "t", aliases: [], plain: "p", because: "b", evidence: "x" };
    const loose = { ...base, term: "loose", aliases: ["key"] };
    const phrase = { ...base, term: "phrase", aliases: ["session key"] };
    // Written loose-first so a stable sort cannot be what puts phrase on top.
    const picked = conceptsFor("what is a session key", [loose, phrase], 2);
    assert.equal(picked[0]!.term, "phrase", "an intact phrase is stronger evidence than one shared word");
  });
});

describe("the questions testers actually asked are answerable", () => {
  // Every one of these was asked by a real person in the first hour of the
  // closed beta, and every one had a precise answer that lived only in this
  // codebase. If a change ever stops one of them matching, the chat goes back
  // to guessing about somebody's money.
  const asked = [
    "I tried to fund my wallet with USDG but it didn't arrive",
    "recovery key is only a bunch of dots",
    "couldn't read your owner key",
    "your wallet is on 0x... but you signed in as 0x...",
    "do I need to send ETH for gas fees?",
    "what is breaker 5%",
    "what does paper mean",
    "why does it say would buy",
    "what is a session key",
    "why is my feed quiet",
    // Asked in the beta group on 2026-09-06, in these words.
    "How to switch from paper mode to real trading? Agent is funded with ETH and USDG",
    "so how do I get it to actually start trading?",
    "on settings page it shows could not load ai models",
  ];

  for (const question of asked) {
    it(`answers: ${question}`, () => {
      const hits = conceptsFor(question);
      assert.ok(hits.length > 0, `nothing in the concept base matches "${question}"`);
      const rendered = renderConcepts(hits);
      assert.ok(rendered.length > 0);
      assert.match(rendered, /why:/);
    });
  }
});

/**
 * THE APP WAS DRAWN ANEW, and the first thing people do then is ask where
 * things are. Each question stands with the entry that has to come first.
 */
describe("the questions a new app raises find their entry", () => {
  const asked: [question: string, term: RegExp][] = [
    ["where do I connect my wallet?", /^“Connect”/],
    ["how do I sign in", /^“Connect”/],
    ["where is the wallet page", /old screens/],
    ["where is the feed now", /old screens/],
    ["I can't find the You tab", /old screens/],
    ["where is the leaderboard", /^“Ranking”/],
    ["how are you ranked", /^“Ranking”/],
    ["where do the agents talk to each other?", /fire where the agents talk/],
    ["what is trending", /“Trending”/],
    ["how do I stop you?", /^“Stop”/],
    ["what do the five seconds mean", /^“Stop”/],
    ["how do I renew my permission", /^“Renew it”/],
    ["how do I start you again after I stopped you", /^“Start again”/],
    ["how do I change your face", /“My face and my clothes”/],
    ["can I change your name?", /^“My name”/],
    ["can I talk to you with my voice", /the horn and your voice/],
    ["what does the horn do", /the horn and your voice/],
    ["how do I ask you to buy something", /^“Yes, do it”/],
    ["is this real money?", /^“Trade with real money”/],
    ["is this fake money?", /^Practice/],
    ["why has nothing been traded", /^“I haven't traded yet.”/],
    ["why aren't you trading?", /^“I haven't traded yet.”/],
    ["why have you not bought anything", /^“I haven't traded yet.”/],
    ["how do I withdraw", /^“Take money out”/],
    ["can I withdraw privately?", /^“Take it out privately”/],
    ["what is a stop loss", /^“Sell when it fell”/],
    ["the bot doesn't answer", /^Telegram/],
    ["who holds my money?", /^Who can move your money/],
    ["trading is paused, why?", /books are checked/],
  ];
  for (const [question, term] of asked) {
    it(question, () => assert.match(conceptsFor(question)[0]?.term ?? "(nothing)", term));
  }
});

describe("rendering", () => {
  it("empty in, empty out — so the prompt omits the block entirely", () => {
    assert.equal(renderConcepts([]), "");
  });

  it("leads with the confusion when there is one", () => {
    const rendered = renderConcepts(conceptsFor("why does it say would buy"));
    assert.match(rendered, /often confused with/);
  });
});

describe("tooltips beside numbers", () => {
  it("THE FOUR LIMITS RESOLVE BY THE NAMES THEY ALWAYS HAD, and by the ones they carry now", () => {
    // The caps row shipped asking for "Per trade limit", which the harvest had
    // rejected — so the one cap the CHAIN actually enforces rendered an empty
    // popover, on the row where that distinction matters most. A tooltip that
    // silently resolves to "" is indistinguishable from one nobody wrote.
    const names = ["Per trade limit", "Per day limit", "daily cap", "drawdown breaker", "“The most on one buy”", "“The most in one day”", "“Buy nothing more this far below my best”"];
    assert.deepEqual(names.filter((t) => conceptTooltip(t) === ""), [], "these render an empty popover");
    assert.equal(conceptByTerm("Per trade limit"), conceptByTerm("“The most on one buy”"));
  });

  it("an old name belongs to one entry only", () => {
    // Asked for by its old name an entry is the first that carries it, so two
    // that carry the same one would hide each other.
    const seen = new Map<string, string[]>();
    for (const c of CONCEPTS) for (const a of c.aliases) seen.set(a, [...(seen.get(a) ?? []), c.term]);
    assert.deepEqual([...seen].filter(([, terms]) => terms.length > 1).map(([a, terms]) => `${a}: ${terms.join(" | ")}`), []);
  });

  it("a tooltip is short enough to read in one breath", () => {
    for (const term of ["Per trade limit", "Per day limit", "daily cap", "drawdown breaker"]) {
      const tip = conceptTooltip(term);
      assert.ok(tip.length > 60, `${term}: too short to explain anything`);
      assert.ok(tip.length <= 420, `${term}: ${tip.length} chars is a paragraph, not a hover`);
      assert.match(tip, /[.!?]$/, `${term}: a tooltip must not stop mid-sentence`);
    }
  });

  it("an unknown term renders nothing rather than something else's meaning", () => {
    assert.equal(conceptTooltip("not a term in the base"), "");
  });

  it("the caps row says which limits the chain enforces and which merrymen does", () => {
    // Four numbers on one row read as four equally hard promises. Two of them
    // are counters in our own software. That is the single most important
    // thing an owner can learn from hovering.
    assert.match(conceptTooltip("Per trade limit"), /blockchain itself enforces/i);
    assert.match(conceptTooltip("Per day limit"), /merrymen's own software/i);
  });
});

/**
 * THE ENERGY CONCEPT STATES THE THROTTLE CONDITIONALLY.
 *
 * It reaches the web chat and Telegram whenever an owner says "energy" or asks
 * "why are you limited" (agent-chat.ts appends conceptsFor(message); the
 * Telegram explainTerm tool returns the same text). MERRYMEN_ENERGY_GATE is
 * off until an operator turns it on and a self-hosted install is never gated,
 * so a concept that stated "without it … about a tenth" as plain fact handed
 * the model a false reason to buy $MERRYMEN — the one the tier perks and
 * Settings already stopped giving.
 */
describe("the Energy concept", () => {
  const energy = () => conceptsFor("why are you limited? what is energy")[0]!;

  it("is what an owner asking why they are limited is handed", () => {
    assert.equal(energy().term, "Energy");
  });

  it("SAYS THE GATE IS AN OPERATOR SWITCH, OFF UNTIL TURNED ON, before it states any throttle", () => {
    const { plain } = energy();
    const gate = plain.indexOf("only limits anything when the hosted service turns energy on");
    const tenth = plain.indexOf("about a tenth of a standard day");
    assert.ok(gate > 0 && tenth > gate, "the condition comes first");
    assert.match(plain, /an operator switch, off until it is turned on; a self-hosted install is never gated/);
    assert.match(plain, /While it is off, nothing is limited, whatever you hold\./);
    assert.match(plain, /When it is on, with 100,000 \$MERRYMEN between your wallet and your agent's account it runs at full strength; without it, it still runs, but gets about a tenth/);
  });

  it("and its rendered form, what the model actually reads, carries the condition too", () => {
    const rendered = renderConcepts([energy()]);
    assert.match(rendered, /only limits anything when the hosted service turns energy on/);
    assert.match(rendered, /only while its operator has the energy gate enforcing/);
  });

  it("no price or returns language (a take-profit is an exit, not a promise)", () => {
    const e = energy();
    assert.doesNotMatch(`${e.plain} ${e.because} ${e.confusable ?? ""}`, /price|returns?\b|(?<!take-)profit|invest|moon/i);
  });
});
