/**
 * HOW MANY RECORDINGS WERE TURNED INTO WORDS TODAY.
 *
 * The one thing that is kept about an owner's voice: a number per owner per
 * day, and one for everybody together, so that a stuck button or a script
 * cannot run up a bill with the speech service. Not the sound, not the words,
 * not the hour. The first recording of a new day deletes the days before it.
 *
 * A count that cannot be read THROWS. It is never taken for "none today".
 */
import { smallTable } from "./small-table";

const DAYS = smallTable({
  file: "voice-days.sqlite",
  schema: `CREATE TABLE IF NOT EXISTS voice_days (
    day TEXT NOT NULL,
    who TEXT NOT NULL,
    n INTEGER NOT NULL,
    PRIMARY KEY (day, who)
  );`,
  lock: 1_297_692_160,
});

/** The row for all owners together. No owner's address looks like this. */
const EVERYONE = "*";

export type VoiceTurn = { ok: true } | { ok: false; full: "owner" | "everyone" };

export const voiceDay = (now: Date): string => now.toISOString().slice(0, 10);

/**
 * Count one recording against the day, or say whose day is full.
 *
 * Counting and checking are one statement, so two presses at once cannot both
 * be the last one allowed. The owner is counted first: one who is already full
 * uses up nothing of everybody's.
 */
export async function takeVoiceTurn(
  who: string,
  limits: { owner: number; everyone: number },
  now: Date = new Date(),
): Promise<VoiceTurn> {
  const day = voiceDay(now);
  return DAYS.use(async (db) => {
    const count = async (row: string, limit: number): Promise<boolean> => {
      if (limit < 1) return false;
      const done = await db
        .prepare(
          `INSERT INTO voice_days (day, who, n) VALUES (?, ?, 1)
           ON CONFLICT (day, who) DO UPDATE SET n = voice_days.n + 1 WHERE voice_days.n < ?`,
        )
        .run(day, row, limit);
      return done.changes === 1;
    };
    await db.prepare("DELETE FROM voice_days WHERE day < ?").run(day);
    if (!(await count(who.toLowerCase(), limits.owner))) return { ok: false, full: "owner" };
    if (!(await count(EVERYONE, limits.everyone))) return { ok: false, full: "everyone" };
    return { ok: true };
  });
}
