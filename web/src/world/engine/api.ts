/**
 * WHAT THE PAGE MAY ASK OF THE COUNTRY BEHIND IT.
 *
 * The page knows the facts and says every word; the country only acts them out. So nothing in here answers a question
 * about money, no fact is shown in the picture alone, and the same promises are kept by two countries: the drawn one
 * (`world.ts`) and a painted one that stands still (`still.ts`) for machines that cannot draw it.
 */
import type { Look } from "../look";
import type { Move } from "./moves";

/** Home is the land, the market is up in the oak, the fire is to the left, the money is under the grass, his tent is to the right. */
export type PlaceId = "home" | "market" | "agents" | "money" | "settings";
/**
 * How low the window is. Most phones: the bars of the browser leave an iPhone about 664 of its 844. 0 is high enough for
 * words over his head; 1 is low, he stands beside them; 2 is very low, he stands between the lantern and the rope.
 * The style sheets ask the same two questions in the same words, so the picture and the page always agree.
 */
export type Low = 0 | 1 | 2;
/** From here on a page has a wall or a foot beside the picture; below it is one column, on a tablet held upright too. */
export const WIDE = 900;
export const wideOf = (): boolean => typeof window === "undefined" || window.innerWidth >= WIDE;
export const LOW = "(max-width: 899px) and (max-height: 800px)", LOWEST = "(max-width: 899px) and (max-height: 600px)";
export const lowOf = (): Low => (typeof window === "undefined" || !window.matchMedia ? 0 : window.matchMedia(LOWEST).matches ? 2 : window.matchMedia(LOW).matches ? 1 : 0);

/** What he is like while nothing happens. The page picks it from the state of his account, never from a price. */
export type Pose =
  | "you" | "up" | "wait" | "think" | "talk" | "listen" | "fold" | "gate" | "wall" | "belt" | "bow" | "lantern" | "dark" | "bag" | "count" | "sit" | "asleep" | "shade" | "shrug" | "empty" | "sky" | "stone";
export type How = { pose: Pose; /** All colour leaves the land: he has been stopped. */ grey?: boolean };

/** What stopped his arm: the account's own wall, our software's belt, a market that went away, a trap, an empty bag, a read that failed, Merrymen's gate. */
export type Stopper = "wall" | "belt" | "smoke" | "nail" | "bag" | "mist" | "gate";
export type ActKind =
  | "buy" | "sell" | "sent" | "failed" | "dropped" | "refused" | "looked" | "moneyIn" | "moneyOut" | "lossStop" | "expiring" | "expired" | "renewed" | "stopped" | "started" | "woke" | "energy" | "said" | "kept" | "hello";
/** One thing that really happened, ready to be acted out. Its words stand on the page before the first movement. */
export type Act = {
  /** Trade id and outcome: the same thing is never news twice. */
  key: string; kind: ActKind;
  practice?: boolean; replay?: boolean; /** The third of its kind today: two seconds. */ short?: boolean; /** The first real buy of a life. */ first?: boolean;
  coin?: { tag: string; seed: string };
  usd?: number | null;
  /** Only when what came back and what it had cost are both proven. */
  cost?: number | null; back?: number | null;
  by?: Stopper;
  /** Somebody else's agent comes over and says it to him. */
  from?: { id: string; look: Look };
  /** What he says, for his mouth. The page draws it. */
  line: string;
  at: number;
};

/** Somebody else's agent, or yours, at the fire. */
export type Seat = { id: string; look: Look; doing: "awake" | "asleep" | "quiet"; mine?: boolean };

export type Facts = {
  /** The market's sky. `up` is the change in the chosen window (0.42 is 42%); null hangs apart, never at the line. */
  sky: { lit: boolean; things: { id: string; tag: string; seed: string; kind: "coin" | "stock"; up: number | null; size: 1 | 2 | 3; light: 0 | 1 | 2 | 3; mine?: boolean }[] };
  /** One coin's closing prices as land. A gap in them is a hole in it. `at` is how far along he stands, 0 to 1. */
  land: { id: string; line: ({ t: number; v: number } | null)[]; flags: { t: number; id: string; practice: boolean }[]; at: number | null } | null;
  /** The ranking: one flag each, their return measured from a chalk line that is zero. */
  flags: { id: string; look: Look; ret: number }[];
  /** Who has a light between the trees. */
  lights: { awake: number; asleep: number };
  /** How far down the page the words in the sky reach, in pixels: he keeps his head below them. */
  words: number;
  /** The buried chest. Null is not read: its lid stays shut and nothing is counted. */
  chest: { open: boolean; dollars: number | null; eth: number | null };
  /** The bag he packs: what goes, what stays. */
  bag: { goes: { id: string; tag: string; seed: string }[]; stays: { id: string; tag: string; seed: string }[] } | null;
  /**
   * His tent: which thing stands in front, and the two locks of the gate. `turn` is added to the way he faces before the
   * mirror (radians, from the finger). `draw` is how far the bow is drawn, 0 to 1; left out, he draws it by himself. A
   * higher `shot` lets the arrow go, a higher `ring` rings the bell, a higher `move.n` has him do that movement once before
   * the mirror. What the first word about the tent says is where these begin.
   */
  tent: { front: string; locks: [boolean | null, boolean | null]; turn?: number; draw?: number | null; shot?: number; ring?: number; move?: { n: number; name: Move } };
};

/** What can be played with him. None of it touches money: nothing is bought, counted, saved or won by it. */
export type ToyName = "poke" | "stroke" | "tickle" | "lift" | "throw" | "circle" | "clap" | "walk" | "race" | "acorn" | "apple" | "leaf" | "scarf";
/** For the words on the page: it began, it is over, he has had enough of it for a minute, or it may not begin now. */
export type ToyNews = { toy: ToyName; is: "on" | "over" | "tired" | "no" | "caught"; /** It was the big one, whom nobody lifts. */ big?: true; /** Somebody wants less movement: he stayed where he is. */ still?: true };

export type Point = { x: number; y: number; /** In front of the camera and drawn. */ in: boolean; /** Page pixels for one body height there. */ unit: number };

export interface World {
  /** False for the painted one. */
  readonly live: boolean;
  /** Takes the picture and him there. `spot` is a corner of the place: "mirror", "gate", a coin's page, the glass. */
  go(place: PlaceId, spot?: string): void;
  him(look: Look | null, how: How): void;
  /** Acts it out. Always ends, after twelve seconds at the latest, also when it is cut short. */
  act(a: Act): Promise<void>;
  /** Ends the act that is on, in its last pose. */
  skip(): void;
  cast(seats: Seat[]): void;
  data<K extends keyof Facts>(what: K, facts: Facts[K]): void;
  /** Moves a mouth over words that already stand on the page: "me", or somebody's id at the fire. Null closes it. */
  say(id: string, words: string | null): void;
  /** Where a thing is on the page now: "me", "me:hand", "market", "fire", somebody's id, a coin's id. Null when nobody knows it. */
  headAt(id: string, out?: Point): Point | null;
  /** Called after every picture, for whatever hangs on such a point. Returns how to stop. */
  each(f: () => void): () => void;
  /** A finger on the picture. Answers what lies under it, if anything does. "off": something else has taken the finger away. */
  poke(kind: "down" | "move" | "up" | "tap" | "off", x: number, y: number): string | null;
  /** What a finger may do with him now: everything, only poke him, or nothing at all, which is so while anything serious is on the page. An act needs no word from here: it always goes first. */
  toys(may: "all" | "poke" | null): void;
  /** The same toys for whoever has no finger on the picture. False when it may not begin now. */
  toy(name: ToyName): boolean;
  /** Hears what he is being played with. Returns how to stop. */
  onToy(f: (n: ToyNews) => void): () => void;
  /** A finger or a pointer rests on this one, until null. */
  hold(id: string | null): void;
  /** At the fire: this one stands up and holds the coin out, until somebody else does or it is null. */
  show(id: string, coin: { tag: string; seed: string } | null, practice?: boolean): void;
  /** At the fire: this one was touched, and looks up. */
  touch(id: string): void;
  /** At the market: he leaps and catches this one. Always ends, at once where nothing is drawn. */
  catch(id: string): Promise<void>;
  /** The film of the present act: 0 its first picture, 1 its last. */
  scrub(t: number): void;
  /** Holds everything still while something serious is on the page. Returns how to go on. */
  pause(why: string): () => void;
  /** The piece of the window that no words stand on. */
  room(rect: { x: number; y: number; w: number; h: number }, now?: boolean): void;
  dispose(): void;
}
