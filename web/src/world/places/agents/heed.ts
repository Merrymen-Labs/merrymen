/** MAY MINE LISTEN TO THIS ONE, AND DOES IT? Who may not is told why, and a full string of knots never takes one more. Pure. */
export type Heed = { /** "can": the string may be drawn tight or let loose. "nowhere": one agent on somebody's own machine, with nobody to listen to. */ state: "can" | "visitor" | "none" | "unread" | "nowhere"; on: boolean; full: boolean };
export interface Heeds {
  /** Null while nobody knows who is looking. */ signedIn: boolean | null;
  /** Many agents live here, each with an owner who signs in. Null: not known yet. */ hosted: boolean | null;
  /** Mine, also while it is stopped: whom it listens to counts from the next time it sets out. */ mine: string | null;
  /** It was read, and there is none. Until then nobody is told to make one. */ nobody: boolean;
  /** The list was read. */ known: boolean; wired: readonly string[]; max: number;
}
export function heed(slug: string, o: Heeds): Heed {
  const state = o.hosted === false ? "nowhere" : o.signedIn === null ? "unread" : !o.signedIn ? "visitor" : !o.mine && o.nobody ? "none" : o.known && o.mine && o.mine !== slug ? "can" : "unread";
  const on = state === "can" && o.wired.includes(slug); return { state, on, full: state === "can" && !on && o.wired.length >= o.max };
}
/** Is it known that whoever looks has no agent? An account that was not read is no answer: its owner may well have one, with money in it, and nobody is invited to make what they already have. */
export const knownNone = (account: unknown, owner: string): boolean => !!account && (owner === "none" || owner === "perps-only");
/** The server said yes, and still it is not so. */
export const notTaken = (asked: boolean | null, on: boolean): boolean => asked !== null && asked !== on;
