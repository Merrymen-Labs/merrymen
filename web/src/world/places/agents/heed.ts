/** MAY MINE LISTEN TO THIS ONE, AND DOES IT? Who may not is told why, and a full string of knots never takes one more. Pure. */
export type Heed = { /** "can": the string may be drawn tight or let loose. "nowhere": one agent on somebody's own machine, with nobody to listen to. */ state: "can" | "visitor" | "none" | "stopped" | "unread" | "nowhere"; on: boolean; full: boolean };
export function heed(slug: string, o: { /** Null while nobody knows who is looking. */ signedIn: boolean | null; /** Many agents live here, each with an owner who signs in. Null: not known yet. */ hosted: boolean | null; mine: string | null; stopped: boolean; known: boolean; wired: readonly string[]; max: number }): Heed {
  const state = o.hosted === false ? "nowhere" : o.signedIn === null ? "unread" : !o.signedIn ? "visitor" : !o.mine ? (o.stopped ? "stopped" : "none") : o.known && o.mine !== slug ? "can" : "unread";
  const on = state === "can" && o.wired.includes(slug); return { state, on, full: state === "can" && !on && o.wired.length >= o.max };
}
/** The server said yes, and still it is not so. */
export const notTaken = (asked: boolean | null, on: boolean): boolean => asked !== null && asked !== on;
