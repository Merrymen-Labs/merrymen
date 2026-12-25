/**
 * DOING WHAT THE OWNER JUST SAID YES TO, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old chat screen. This is the ONLY path that
 * sends an owner's order, a snipe or a setting asked for in the chat: a screen
 * draws the card and calls `confirm` from the owner's own press, and nothing
 * else calls it. No state and no hooks in here; the conversation, the card and
 * the "once only" guard belong to the chat controller.
 */
import { commandFor, commandPayload } from "@/lib/chat-commands";
import { SLOW_ORDER } from "@/lib/pace-words";
import type { ChatController, ConfirmScope } from "@/terminal/chat-controller";
import { ACT_ANSWER_MS, fetchOpenOrder, followWindowMs, routeAnswer, serverPlacedAt, SNIPE_LOOKUP_MS } from "@/terminal/order-follow";
import { leadsTo, saysOf } from "./command-words";
import { forgetYes, leaveYes } from "./left-yes";
import { leftOutOf } from "./settings-save";

/** A request that acts, naming the owner it acts for, so the route can refuse anyone else's session (ConfirmScope.owner). */
const ownedBy = (on: ConfirmScope, payload: Record<string, unknown>) => (on.owner ? { ...payload, owner: on.owner } : payload);

/** An address, as an order names its coin by one. */
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/**
 * AN ORDER WHOSE PLACING NEVER ANSWERED IS NOT A REFUSAL.
 *
 * The connection can drop after the server wrote the row, so nothing here
 * is known — and the card goes, because tapping it again may be a second
 * order at a second price. The key is asked, once, what is open on it: an
 * open order is followed to its answer like any other; otherwise the owner
 * is told plainly that it is unknown, and where to look.
 */
export const orderLost = async (on: ConfirmScope) => {
  on.setProposal(null);
  on.say({ role: "owner", text: "✓ Confirmed" });
  // Asked under the session the browser holds NOW: once the owner has
  // changed, what is open is somebody else's, and it is not looked for —
  // and naming the owner who tapped, so a session another tab changed
  // unseen is refused rather than read as theirs.
  const open = on.alive() ? await fetchOpenOrder(on.owner) : null;
  if (open) {
    on.say({
      role: "agent",
      text: "I lost the line while placing that, but there is an order open on my key now — I'll tell you how it ends.",
      order: { id: open },
    });
    on.followOrder(open, null);
    return;
  }
  on.say({
    role: "agent",
    text: "I couldn't confirm that order reached my key — the connection dropped before I heard back. Check your trades before asking again.",
  });
};

/**
 * `coin` is the address of the one coin the card showed its owner. An order goes out with it, so the agent does it
 * with that coin or not at all (worker/src/order-gate.ts anotherCoin). None: the card knew only a name.
 */
export function confirmWith(chat: ChatController, coin?: string | null) {
  const named = coin && ADDRESS.test(coin) ? { token: coin.toLowerCase() } : {};
  /**
   * WAIT FOR THE ANSWER, AND SAY IT IN THE AGENT'S OWN WORDS.
   *
   * An order is the only command here that finishes somewhere else. It is
   * queued, ferried, claimed, put to the wall and signed — seconds to a minute
   * later — and until this existed the owner was told "placed it" and then
   * nothing, ever. A refusal that never reaches the wall writes no trade row,
   * so the tape cannot carry it either: this follow is the ONLY way the reason
   * reaches the person who asked.
   *
   * The sentence comes from the WORKER, which read the ledger row, and the
   * receipt beside it from the same row. Nothing here infers an outcome — a
   * browser guessing at what a trade did is exactly the claim this codebase
   * refuses to make.
   *
   * FOLLOWED BY THE APP, NOT BY THIS SCREEN. It used to die with this screen,
   * so closing the dock mid-order lost the answer. The controller keeps the
   * order and its deadline and follows it whatever the screens do — see
   * order-follow.ts for the deadline and chat-controller.ts for the resume.
   *
   * AND FOR THE OWNER WHO TAPPED. Everything below changes the conversation
   * through `on`, the controller's scope for this one confirm: if the owner
   * changes on this browser while the order is being placed, what it would
   * have said, followed or cleared goes nowhere, rather than into the next
   * owner's thread (chat-controller.ts `confirm`).
   */

  /**
   * Place one order through the ONE channel orders take, and say what is true
   * the moment it exists — placed, not filled — then follow it to its answer.
   *
   * FOR THE OWNER WHO TAPPED, OR NOT AT ALL. The POST carries whatever session
   * this browser holds when it leaves, and a snipe reaches here only after its
   * lookup answered — time enough for another owner to sign in. So nothing is
   * sent once the owner has changed (on.alive), and what is sent names the
   * owner it is for, so the route refuses a session that is not theirs.
   */
  const placeOrder = async (on: ConfirmScope, payload: Record<string, unknown>, words: (duplicate: boolean) => string) => {
    if (!on.alive()) {
      // Said only where the owner who tapped can read it (on.say): back on
      // this browser, never in the thread of whoever signed in meanwhile.
      on.say({
        role: "agent",
        text: "I didn't place that — the wallet signed in here changed after you confirmed, so nothing was sent. Ask again if you still want it.",
      });
      return;
    }
    // Written down as it goes out, and taken away by whatever comes of it: a page that is reloaded or closed before then
    // leaves it to the next one to look for the order (left-yes.ts).
    leaveYes(on.owner, payload);
    const placed = await routeAnswer<{ error?: string; id?: string; duplicate?: boolean; expiresAt?: number; expiresInMs?: number }>("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(ownedBy(on, payload)),
    }, ACT_ANSWER_MS);
    // A 200 is a row that exists, but one whose id could not be read cannot be
    // followed — so it is looked for, exactly like an answer that was lost.
    if (!placed || (placed.ok && typeof placed.body?.id !== "string")) { await orderLost(on); forgetYes(on.owner); return; }
    forgetYes(on.owner);
    if (!placed.ok) throw new Error(placed.body?.error ?? `that was refused (${placed.status})`);
    const body = placed.body!;
    // THE SERVER'S OWN TIME FOR THE PLACEMENT goes on the line that says it,
    // said the moment the reply is in hand: the thread reads the order's life
    // from the two, on the ledger's clock, so a browser minutes off cannot make
    // its fill a second line (chat-thread.ts lifeOf).
    const serverAt = serverPlacedAt(body);
    on.say({ role: "owner", text: "✓ Confirmed" });
    on.say({ role: "agent", text: words(!!body.duplicate), order: { id: body.id!, ...(serverAt !== null ? { serverPlacedAt: serverAt } : {}) } });
    on.setProposal(null);
    on.followOrder(body.id!, followWindowMs(body));
  };

  /**
   * DO THE THING THE OWNER JUST CONFIRMED.
   *
   * The model proposed it; this runs only from a click, and it calls the SAME
   * authenticated route the buttons already call. Nothing here is a new way
   * into the app — it is the existing way, reached by asking.
   */
  const confirm = () => chat.confirm(async (proposal, on) => {
    const cmd = commandFor(proposal.id);
    if (!cmd) return;
    try {
      if (cmd.via === "navigate") {
        window.location.href = leadsTo(cmd, proposal.args);
        return;
      }
      if (cmd.via === "snipe") {
        // A SNIPE ANSWERS IN FOUR WAYS AND ONLY ONE OF THEM IS A TRADE.
        //
        // The server resolves what was typed, so the reply that comes back is
        // already the sentence to show — one coin placed, several coins asking
        // which, not covered by the key yet, or nothing found. Rendering it
        // verbatim is deliberate: every one of those is a fact the browser does
        // not have and must not invent, and three of them are not errors.
        const found = await routeAnswer<{
          outcome?: string;
          say?: string;
          error?: string;
          target?: { symbol?: string; address?: string };
          usdgAmount?: number;
        }>(
          "/api/snipe",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(ownedBy(on, commandPayload(cmd, proposal.args))),
          },
          // BOUNDED: the order it resolves to goes out only after it answers,
          // so an open-ended lookup was an open-ended gap between the tap and
          // the order (SNIPE_LOOKUP_MS).
          SNIPE_LOOKUP_MS,
        );
        // A lookup places nothing, so a lost answer costs only the asking —
        // and the card stays for exactly that.
        if (!found) {
          on.say({ role: "agent", text: "I couldn't look that coin up — no answer came back, and nothing was placed. Try again." });
          return;
        }
        const out = found.body;
        if (!found.ok && !out?.say) throw new Error(out?.error ?? `that was refused (${found.status})`);
        // RESOLVED IS NOT PLACED. The route's job ends at "this query means this
        // one coin, and your key covers it"; the order goes through the SAME
        // channel the buy card uses, from here, so there is exactly one way an
        // order is ever created. The other three outcomes never reach an order
        // at all and are rendered as what they are.
        if (out?.outcome === "resolved" && out.target?.symbol) {
          // FOLLOWED LIKE ANY ORDER. This placed an order and then said
          // "however it ends it lands on your trades" — false for every refusal
          // that returns before an intent is built, which writes no trade row —
          // and never asked how it ended. It is the same order as a typed buy,
          // so it gets the same follow, the same receipt, and the same care
          // when its answer is lost.
          const said = out.say;
          await placeOrder(on, { side: "buy", symbol: out.target.symbol, usdgAmount: out.usdgAmount, ...(ADDRESS.test(out.target.address ?? "") ? { token: out.target.address } : {}) }, (duplicate) =>
            duplicate
              ? `${said} I already had that one queued, so I have not placed it twice.`
              : `${said} Placed, not filled — my key's limits still decide, and I will tell you which.`,
          );
          return;
        }
        on.say({ role: "owner", text: "✓ Confirmed" });
        on.say({ role: "agent", text: out?.say ?? "I could not tell how that went." });
        on.setProposal(null);
        return;
      }
      if (cmd.via === "order") {
        // AN ORDER IS QUEUED, NOT DONE, AND THE SENTENCE HAS TO SAY SO.
        //
        // A settings write is finished when the PUT returns. An order's 200
        // means one thing only: a row exists on the command channel. It has not
        // been ferried to the worker, not claimed, not put to the wall, not
        // signed. The whole outcome — filled, refused by the cap, practised on
        // paper, reverted — arrives a minute later and lands on the TAPE, which
        // is where every other trade this agent makes is stated.
        //
        // So this writes the one sentence the ledger cannot yet make, in the
        // past tense of the ASKING rather than of the trading: "I've placed it"
        // is true the moment the row exists; "bought TSLA" would be a claim
        // about somebody's money made by a browser, ahead of any evidence.
        //
        // "IT LANDS ON YOUR TRADES EITHER WAY" WAS FALSE. Only a trade row
        // reaches the tape, and every refusal that returns before an intent is
        // built — paused, expired, over the ceiling, a symbol I do not watch,
        // no position, no grant — writes no row at all. So the tape would stay
        // empty forever while the turn promised it would not, and the turn is
        // PERSISTED to this browser, so the false promise outlives the order.
        //
        // What is true the moment the row exists is only that it was placed. So
        // that is what this says, and the outcome is followed and said in its
        // own turn — from the worker's own words, not from a guess here.
        await placeOrder(on, { ...commandPayload(cmd, proposal.args), ...named }, (duplicate) =>
          duplicate
            ? `That exact order is already queued — I have not placed a second one.`
            : `Placed it — ${(cmd.placed ?? cmd.say)(proposal.args)} It is with my key now; the limits you signed decide whether it goes through, and I will tell you which.`,
        );
        return;
      }
      // READ-MODIFY-WRITE at click time, and ONLY the declared keys.
      // `commandPayload` drops everything the command did not declare, and
      // /api/settings strips every house-owned field again on the server — two
      // independent gates, neither relying on the other. And naming the owner
      // who tapped, like an order: another tab can sign a different wallet in
      // without this one knowing, and the route refuses that session.
      const change = commandPayload(cmd, proposal.args);
      const put = await routeAnswer<{ errors?: string[]; ignored?: unknown }>("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(ownedBy(on, change)),
      }, ACT_ANSWER_MS);
      // THE WRITE MAY HAVE LANDED. Said as unknown, and the settings are read
      // again so what the model is told catches up whichever it was. A setting
      // is one value, so asking again is safe, and the card stays for that.
      if (!put) {
        on.say({
          role: "agent",
          text: "I couldn't tell whether that change was saved — the connection dropped before I heard back. Asking again is safe: it only sets the same value.",
        });
        on.refreshSettings();
        return;
      }
      if (!put.ok) throw new Error(put.body?.errors?.join(" ") ?? `that was refused (${put.status})`);
      // SAID BACK IN THE CONVERSATION, not as a toast that vanishes. What an
      // agent did on your instruction belongs in the record of what you asked.
      //
      // AND "DONE" ONLY OF ALL OF IT. What the server left out was not saved
      // (settings-save.ts), so it is named instead. The card goes all the same:
      // this server would answer the same yes the same way again.
      const missed = leftOutOf(put.body?.ignored, change);
      on.say({ role: "owner", text: "✓ Confirmed" });
      on.say({ role: "agent", text: missed ?? `Done — ${saysOf(cmd, proposal.args)}` });
      on.setProposal(null);
      // What the model is told about the settings has just changed.
      on.refreshSettings();
    } catch (e) {
      // NEVER A SILENT REFUSAL, and said in the thread where the owner is
      // looking, with the route's own reason — only a body the route wrote
      // reaches here (routeAnswer). The card stays, so asking again is one
      // tap — and never automatic, because this may be an order. One reason is
      // a whole answer by itself and stands alone: too many orders in a minute
      // (lib/pace.ts), which also says that nothing was ordered.
      const why = e instanceof Error ? e.message : "I could not tell why.";
      on.say({ role: "agent", text: why === SLOW_ORDER ? why : `That didn't go through: ${why}` });
    }
  });

  return { placeOrder, confirm, orderLost };
}
