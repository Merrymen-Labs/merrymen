/**
 * WHERE THE PICTURES BESIDE LINKS ARE MADE: one at a time, and the last few are kept. A link that goes round is asked for by
 * many at once, and all of them wait for the same painting. `may` is asked only when one really has to be painted: a picture
 * that is kept costs nothing, and a painting up to a second of the process.
 */
import { within } from "./within";

export interface Studio {
  /** So many finished pictures are kept, about a fifth of a megabyte each. */ keep: number;
  /** So many different ones may wait their turn. */ queue: number;
  /** The longest that somebody waits for a picture, in ms. */ wait: number;
  /** The longest that one is worked on. */ work: number;
}
export const STUDIO: Studio = { keep: 40, queue: 12, wait: 6_000, work: 10_000 };

/**
 * `paint` gets the moment (as `performance.now()` counts) by which it must have stopped. The answer is null whenever there is
 * no picture in time, whatever the reason: whoever asks has another one to show.
 */
export function linkStudio<T>(paint: (what: T, until: number) => Promise<Buffer>, s: Studio = STUDIO): (key: string, what: T, may?: () => boolean) => Promise<Buffer | null> {
  const kept = new Map<string, Buffer>(), waiting = new Map<string, Promise<Buffer | null>>(); let last: Promise<unknown> = Promise.resolve();
  const make = async (key: string, what: T) => {
    try { const picture = await within(s.work, paint(what, performance.now() + s.work), () => null); if (picture) { kept.set(key, picture); if (kept.size > s.keep) kept.delete(kept.keys().next().value!); } return picture; }
    catch (e) { console.warn(`[link picture] not painted: ${(e as Error).message}`); return null; }
    finally { waiting.delete(key); }
  };
  return async (key, what, may = () => true) => {
    const had = kept.get(key); if (had) { kept.delete(key); kept.set(key, had); return had; }
    let one = waiting.get(key); if (!one) { if (waiting.size >= s.queue || !may()) return null; one = last.then(() => make(key, what)); last = one; waiting.set(key, one); }
    return within(s.wait, one, () => null);
  };
}
