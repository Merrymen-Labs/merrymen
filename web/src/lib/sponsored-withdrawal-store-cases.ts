/** The same questions for both kinds of database. Only for tests. */
import type nodeAssert from "node:assert/strict";
import type { it as nodeIt } from "node:test";
import { feeRoomLeft, markSent, paidFor, paidOp, rememberPaid, takeFee, type FeeLimits } from "./sponsored-withdrawal-store";

const A = "0xAAaa0000000000000000000000000000000000a1", who = (n: number) => `0x${n.toString(16).padStart(40, "0")}`, day = (d: number) => new Date(Date.UTC(2031, 0, d, 12));
const LIMITS: FeeLimits = { account: { ops: 3, gwei: 100 }, everyone: { ops: 5, gwei: 1000 } };
/** Each account with a login of its own. */
const loginOf = (account: string) => `0x${"9".repeat(8)}${account.slice(10)}`, take = (account: string, gwei: number, d: number) => takeFee(account, loginOf(account), gwei, LIMITS, day(d)), room = (account: string, d: number) => feeRoomLeft(account, loginOf(account), LIMITS, day(d));

export function feeStoreCases(it: typeof nodeIt, assert: typeof nodeAssert): void {
  it("counts operations and what they can cost, for one account whatever its letters, and a new day starts again", async () => {
    for (let i = 0; i < 3; i++) assert.equal((await take(i ? A : A.toLowerCase(), 10, 1)).ok, true);
    assert.equal(await room(A, 1), false);
    assert.deepEqual(await take(A, 10, 1), { ok: false, full: "account" });
    assert.equal(await room(who(9), 1), true);
    assert.deepEqual([await room(A, 2), (await take(A, 60, 2)).ok, await take(A, 60, 2), (await take(A, 40, 2)).ok], [true, true, { ok: false, full: "account" }, true]);
    assert.deepEqual(await take(who(8), 101, 2), { ok: false, full: "account" });
  });

  it("everybody together has a limit too; an account that is full uses up nothing of it, and one that comes too late nothing of its own", async () => {
    for (let i = 0; i < 4; i++) await take(who(1), 1, 3);
    const two = [await take(who(2), 1, 3), await take(who(3), 1, 3)];
    assert.deepEqual([two.map((t) => t.ok && t.all), await take(who(4), 1, 3)], [[{ ops: 4, gwei: 4 }, { ops: 5, gwei: 5 }], { ok: false, full: "everyone" }]);
    assert.equal(await room(who(5), 3), false);
    if (two[0]!.ok) await two[0]!.giveBack();
    for (let i = 0; i < 5; i++) assert.equal((await take(who(4), 1, 3)).ok, i === 0, "its own were not used up by being too late");
  });

  it("one login has the turns of one account, however many accounts it makes, and is no account of that address", async () => {
    const login = who(77);
    for (let i = 0; i < 3; i++) assert.equal((await takeFee(who(100 + i), login, 1, LIMITS, day(7))).ok, true);
    assert.deepEqual([await takeFee(who(104), login, 1, LIMITS, day(7)), await feeRoomLeft(who(104), login, LIMITS, day(7)), (await take(login, 1, 7)).ok], [{ ok: false, full: "account" }, false, true]);
  });

  it("a turn that was given back is there again, for all three, on the day it was taken", async () => {
    const turns = [await take(A, 40, 8), await take(A, 40, 8)];
    assert.equal(await take(A, 40, 8).then((t) => t.ok), false);
    for (const t of turns) if (t.ok) await t.giveBack();
    const again = await take(A, 90, 8); assert.deepEqual(again.ok && again.all, { ops: 1, gwei: 90 });
  });

  it("the day before is still there to be looked at", async () => {
    await take(who(50), 1, 9); await take(who(51), 1, 10);
    assert.equal((await take(who(52), 1, 9).then((t) => t.ok && t.all.ops)), 2);
  });

  it("twenty at the same time: never one more than the limit", async () => {
    const all = await Promise.all(Array.from({ length: 20 }, () => take(A, 1, 4)));
    assert.equal(all.filter((t) => t.ok).length, 3);
    const many = await Promise.all(Array.from({ length: 20 }, (_, i) => take(who(i), 1, 5)));
    assert.equal(many.filter((t) => t.ok).length, 5);
  });

  it("a fee that is no whole number of gwei is refused, not counted as nothing", async () => {
    for (const n of [0, -1, 0.5, NaN, Infinity, 2 ** 60]) await assert.rejects(take(A, n, 6));
  });

  it("an operation is known by its hash, for its account and for its time only, and once it is sent that is known", async () => {
    const hash = `0x${"Ab".repeat(32)}`, now = 1_900_000_000_000, keep = (h: string, until: number, at: number, ask = "0 a") => rememberPaid({ hash: h, account: A, ask, op: { nonce: "0x0", of: h }, until }, at);
    assert.equal(await paidOp(hash, A, now), null);
    await keep(hash, now + 1000, now);
    assert.deepEqual([await paidOp(hash.toLowerCase(), A.toLowerCase(), now), await paidOp(hash, who(7), now), await paidOp(hash, A, now + 1001)], ["new", null, null]);
    assert.deepEqual([await paidFor(A.toLowerCase(), "0 a", now + 1000), await paidFor(A, "0 a", now + 1001), await paidFor(A, "1 a", now), await paidFor(who(7), "0 a", now)], [{ nonce: "0x0", of: hash }, null, null, null]);
    await markSent(hash); await keep(hash, now + 9000, now);
    assert.equal(await paidOp(hash, A, now), "sent");
    await keep(`0x${"cd".repeat(32)}`, now + 9000, now + 2000);
    assert.equal(await paidOp(hash, A, now), null);
  });
}
