/**
 * HOW MANY LETTERS WERE GIVEN A VOICE TODAY.
 *
 * The one thing that is kept about what agents say out loud: a number of
 * letters per owner per day, because that is what the company bills, and one
 * for everybody together, so that a stuck page or a script cannot run up a
 * bill. Not the sentences, not whose they were about, not the hour. The first
 * sentence of a new day deletes the days before it.
 *
 * A count that cannot be read THROWS. It is never taken for "none today".
 */
import { smallTable } from "./small-table";

const DAYS = smallTable({
  file: "speak-days.sqlite",
  schema: `CREATE TABLE IF NOT EXISTS speak_days (
    day TEXT NOT NULL,
    who TEXT NOT NULL,
    letters INTEGER NOT NULL,
    PRIMARY KEY (day, who)
  );`,
  lock: 1_297_692_162,
});

/** The row for all owners together. No owner's address looks like this. */
const EVERYONE = "*";

export type SpeakTurn = { ok: true } | { ok: false; full: "owner" | "everyone" };

export const speakDay = (now: Date): string => now.toISOString().slice(0, 10);

/**
 * Count these letters against the day, or say whose day has no room for them.
 *
 * Counting and checking are one statement, so two sentences at once cannot both
 * be the last one allowed. The owner is counted first: one who is already full
 * uses up nothing of everybody's.
 */
export async function takeLetters(
  who: string,
  letters: number,
  limits: { owner: number; everyone: number },
  now: Date = new Date(),
): Promise<SpeakTurn> {
  if (!Number.isInteger(letters) || letters < 1) throw new Error("letters are counted in whole ones");
  const day = speakDay(now);
  return DAYS.use(async (db) => {
    const count = async (row: string, limit: number): Promise<boolean> => {
      if (letters > limit) return false;
      const done = await db
        .prepare(
          `INSERT INTO speak_days (day, who, letters) VALUES (?, ?, ?)
           ON CONFLICT (day, who) DO UPDATE SET letters = speak_days.letters + excluded.letters
             WHERE speak_days.letters <= ?`,
        )
        .run(day, row, letters, limit - letters);
      return done.changes === 1;
    };
    await db.prepare("DELETE FROM speak_days WHERE day < ?").run(day);
    if (!(await count(who.toLowerCase(), limits.owner))) return { ok: false, full: "owner" };
    if (!(await count(EVERYONE, limits.everyone))) return { ok: false, full: "everyone" };
    return { ok: true };
  });
}
