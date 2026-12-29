/**
 * WAS EVERYTHING THAT WAS ASKED ALSO ANSWERED?
 *
 * The readers of a public page are made of many small questions, and most of
 * them swallow a failure of their own: an agent whose trades could not be
 * counted is shown with none. For one page that was gone a second later. An
 * answer that is worked out once and handed to everybody must not be one that
 * was read while the database went away, so this watches the database under
 * the readers and says at the end whether anything was refused.
 *
 * A column or a table that this ledger does not have yet is an answer
 * (not-yet.ts), not a refusal: an older ledger is read as well as it can be.
 * So is "I do not know that function", which is how SQLite says that it is not
 * Postgres (perps-wallets.ts asks it that way).
 */
import type { Db, Stmt } from "../../../worker/src/db";
import { notThereYet } from "./not-yet";

const answered = (error: unknown): boolean => notThereYet(error) || /^no such function: /i.test(String((error as { message?: unknown } | null)?.message));

export function watchedDb(db: Db): { db: Db; whole(): boolean } {
  let refused = 0;
  const heard = <T>(work: Promise<T>): Promise<T> => work.catch((error) => {
    if (!answered(error)) refused += 1;
    throw error;
  });
  return {
    whole: () => refused === 0,
    db: {
      prepare(sql): Stmt {
        const stmt = db.prepare(sql);
        return {
          run: (...params) => heard(stmt.run(...params)),
          get: (...params) => heard(stmt.get(...params)),
          all: (...params) => heard(stmt.all(...params)),
        };
      },
      exec: (sql) => heard(db.exec(sql)),
      tx: (fn) => heard(db.tx(fn)),
    },
  };
}
