/**
 * HOW MUCH HANGS OVER A HEAD. A laptop's window is low once the browser has taken its bars, and a big paper would lie on the
 * name or on a face. So the letters get smaller there (the stylesheet asks for the same heights), and one breath shorter. Pure.
 */
/** 0: as high as a big screen. 1: most laptops. 2: a low one. A phone has its own measures. */
export const shortOf = (wide: boolean, h: number): 0 | 1 | 2 => (!wide || h >= 860 ? 0 : h >= 700 ? 1 : 2);
/** Letters in one breath: round the fire, on the path, and on somebody's own page, where their name hangs above as well. */
export function breathOf(where: "fire" | "path" | "page", wide: boolean, h: number): number {
  if (!wide) return where === "fire" ? (h < 640 ? 74 : 118) : where === "path" ? (h > 800 ? 52 : 34) : 46;
  return { fire: [150, 118, 74], path: [150, 84, 40], page: [130, 78, 96] }[where][shortOf(wide, h)]!;
}
/** How far down the hill begins on a phone, in page pixels: the same on Talk and on Just now, so the words on its edge stay where the finger is. The page that the server sends says the same in the stylesheet (`ag-sent`): one is changed with the other. */
export const brow = (h: number) => (h < 640 ? Math.round(h * 0.512) : Math.max(402, Math.round(h * 0.512)));
