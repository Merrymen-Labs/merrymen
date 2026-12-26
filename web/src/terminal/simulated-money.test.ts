/**
 * NO SURFACE MAY PRINT A BALANCE UNDER A LABEL IT DID NOT CHECK.
 *
 * The incident: an account holding 0.000000 USDG on chain displayed "Available
 * cash $964" while the worker refused every trade with `no-cash`. Both halves
 * were correct. With no real money `canTradeForReal` is false, the agent drops
 * to paper, and the paper book's balance is what the account line then reports.
 * Nothing lied — the screen rendered practice money in the same shape as
 * deposited money, and the reader supplied the only meaning available to them.
 * They waited a day and told the group chat the product was broken.
 *
 * The fix is not a caption. Someone who has already read a large number as
 * their deposit does not go on to read the small print under it, so the LABEL
 * itself has to change, and it has to change everywhere at once. That makes
 * this a property of how the terminal is WRITTEN, not of one render: a new
 * balance added next month with a hardcoded label would reopen the incident
 * while every render test still passed.
 *
 * Source scans protect the verdict's inputs. What stands beside each number, in
 * a money check too, is drawn whole in world/places/home/standing.test.ts.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { REAL_LABEL, SIMULATED_LABEL, autonomyOf } from "@merrymen/core";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
/** Comments stripped — this codebase argues in prose beside the code it argues about. */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");

const SHELL = strip(read("../world/logic/useShell.ts"));
/** Every page there is: a number that is added next month is in here by itself. */
const WORLD = path.join(path.dirname(fileURLToPath(import.meta.url)), "../world");
const PAGES = readdirSync(WORLD, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.|stand-in/.test(f)).map((f) => [f, strip(readFileSync(path.join(WORLD, f), "utf8"))] as const);

describe("practice money can never wear the label real money wears", () => {
  it("no page hardcodes the real-money label", () => {
    // `REAL_LABEL` is a promise about where the money is. It may only be made by
    // `autonomyOf`, which has looked at the chain balance and the rail.
    assert.ok(PAGES.length > 200, "the pages were found");
    for (const [file, src] of PAGES) {
      assert.ok(
        !src.includes(`"${REAL_LABEL}"`) && !src.includes(`>${REAL_LABEL}<`),
        `${file} hardcodes "${REAL_LABEL}" — it must render autonomy.moneyLabel instead`,
      );
    }
  });

  it("the verdict is computed once, from the CHAIN balance and not the book", () => {
    // `glance.cashUsd` is the book, and in paper mode the book IS the simulated
    // balance — so deciding "is this real" from it would ask the lie whether it
    // is lying. /api/grants reads balanceOf in a multicall; that is the input.
    const app = SHELL;
    assert.match(app, /autonomyOf\(/, "the house must compute the verdict");
    // Where it comes from is run, not read: realCashOf (account-read.test.ts)
    // takes the chain read and nothing else, and the house passes it straight in.
    assert.ok(
      !/realCashUsd:\s*[^,\n]*glance/.test(app),
      "the verdict must not be decided from the book's own cash figure",
    );
    assert.equal((app.match(/autonomyOf\(/g) ?? []).length, 2, "one live verdict, one empty-shell verdict");
  });
});

describe("an owner who needs to re-sign is told what to sign, and for which network", () => {
  // Where that is drawn, and that the button carries the network: world/places/home/blockers.test.ts.
  it("AND IT CARRIES THE NETWORK IT NAMED", () => {
    // The half that was missing, and the reason a second beta owner re-signed
    // over and over without ever clearing the banner.
    //
    // `wrong-chain` is the one rule whose remedy is a signature on a DIFFERENT
    // network, and its button says so: "Re-sign on Robinhood Chain". It opened
    // the bare "/grant", so the destination pinned its selector to the testnet
    // grant being replaced, the prominent control read "re-sign this key
    // (free)", and the signature minted another testnet grant.
    const chained = autonomyOf({ mode: "paper", liveBlocker: "wrong-chain" });
    assert.equal(chained.action?.chain, 4663, "the verdict names the target network");
    assert.match(SHELL, /const resignHref =/, "one address for every signature");
    assert.match(SHELL, /action\?\.chain/, "and it carries the network rather than dropping it");

    // ONLY where the network is the problem. Everywhere else the grant screen's
    // selector is already right, and overriding it is how a mainnet owner would
    // silently re-sign onto the sandbox — the same bug, mirrored.
    for (const rule of ["dead-policy", "not-armed", "grant-too-wide"] as const) {
      assert.equal(
        autonomyOf({ mode: "paper", liveBlocker: rule }).action?.chain,
        undefined,
        `${rule} must not move the selector`,
      );
    }
  });

  it("and it never offers a signature for a problem money would fix", () => {
    // Offering a re-sign for no-cash sends an owner to sign something that
    // changes nothing, and leaves the real remedy unnamed.
    for (const rule of ["no-cash", "no-gas"] as const) {
      const a = autonomyOf({ mode: "paper", liveBlocker: rule, realCashUsd: 0 });
      assert.notEqual(a.action?.kind, "renew-grant", rule);
    }
    for (const rule of ["dead-policy", "wrong-chain"] as const) {
      assert.equal(autonomyOf({ mode: "paper", liveBlocker: rule }).action?.kind, "renew-grant", rule);
    }
  });

  it("the two labels are the only two, and the simulated one says so plainly", () => {
    assert.match(SIMULATED_LABEL, /not real money/i);
    assert.notEqual(SIMULATED_LABEL, REAL_LABEL);
  });
});
