/**
 * WHO COMES. A face is thrown and never picked from a row, so nobody meets the same one twice; with it come a name and a
 * way of arriving. A name that its owner typed goes on to whoever comes next: it was the name they wanted.
 */
import { lookFrom, type Look } from "../../look";
import { tidy } from "./kept";

export const NAMES = ["Hob", "Wren", "Tuck", "Ash", "Bram", "Fern", "Pip", "Rook", "Moss", "Juno", "Nell", "Odo", "Quill", "Sage", "Thorn", "Vale", "Wick", "Yarrow", "Alder", "Briar", "Cass", "Dell", "Ember", "Finch", "Gale", "Hazel", "Isla", "Kit", "Lark", "Merle"] as const;
/** What they do first: wave, get up from the grass, stand up, prick up an ear, nod. */
export const WAYS = ["hello", "woke", "started", "said", "kept"] as const;
export const HELLOS = 6;

export interface Comer { n: number; look: Look; name: string; /** Their owner typed it. */ typed: boolean; way: (typeof WAYS)[number]; hello: number }

const dice = (): number => crypto.getRandomValues(new Uint32Array(1))[0]!;
/** Somebody new: another body, another name and another greeting than the one before. */
export function comer(before: Comer | null, roll: () => number = dice): Comer {
  const other = <T,>(all: readonly T[], last: T | undefined): T => { const i = roll() % all.length, one = all[i]!; return one === last ? all[(i + 1) % all.length]! : one; };
  return {
    n: (before?.n ?? 0) + 1, look: lookFrom(roll(), before?.look), typed: before?.typed ?? false,
    name: before?.typed ? before.name : other<string>(NAMES, before?.name), way: before ? other(WAYS, before.way) : "hello", hello: before ? other([0, 1, 2, 3, 4, 5, 6, 7], before.hello) : 0,
  };
}
/** Somebody who was here before comes back as they were. */
export const again = (look: Look, name: string): Comer => ({ n: 1, look, name: tidy(name).trim() || NAMES[look.seed % NAMES.length]!, typed: !(NAMES as readonly string[]).includes(name.trim()) && !!name.trim(), way: "hello", hello: 0 });
