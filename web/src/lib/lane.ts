/**
 * ONLY SO MANY AT ONCE, AND THE REST WAIT THEIR TURN.
 *
 * All pages share one set of connections to the database. A board that asks
 * for three hundred agents side by side, or fifty owners opening the same slow
 * page, would take every one of them, and an owner who only wants to see their
 * balance would stand behind it all. So what is long or wide goes through a
 * lane of its own, narrower than the road.
 *
 * First come, first served. A place is given back however the work ends.
 */
import type { Db, Stmt } from "../../../worker/src/db";

export interface Lane {
  <T>(work: () => Promise<T>): Promise<T>;
  /** How many wait for a place right now. */
  waiting(): number;
}

export function lane(places: number): Lane {
  let free = places;
  const line: (() => void)[] = [];
  const enter = <T>(work: () => Promise<T>): Promise<T> => new Promise<void>((go) => {
    if (free > 0) { free -= 1; go(); } else line.push(go);
  }).then(work).finally(() => {
    const next = line.shift();
    if (next) next(); // the place goes from hand to hand
    else free += 1;
  });
  return Object.assign(enter, { waiting: () => line.length });
}

/**
 * The same database, every statement of which goes through `through`. A
 * transaction takes one place for as long as it lasts. One database through one
 * lane is always the same object, because readers remember by it which columns
 * a ledger has.
 */
const made = new WeakMap<Lane, WeakMap<Db, Db>>();
export function laneDb(db: Db, through: Lane): Db {
  let mine = made.get(through);
  if (!mine) made.set(through, (mine = new WeakMap()));
  let laned = mine.get(db);
  if (!laned) mine.set(db, (laned = behind(db, through)));
  return laned;
}

const behind = (db: Db, through: Lane): Db => ({
  prepare(sql): Stmt {
    const stmt = db.prepare(sql);
    return {
      run: (...params) => through(() => stmt.run(...params)),
      get: (...params) => through(() => stmt.get(...params)),
      all: (...params) => through(() => stmt.all(...params)),
    };
  },
  exec: (sql) => through(() => db.exec(sql)),
  tx: (fn) => through(() => db.tx(fn)),
});
