/**
 * WHERE A THING OF THE PAGE CAN BE SEEN JUST NOW, or null. That it has a box is not enough: it may be hidden, faded out, or
 * scrolled out of the pane it lives in. The first of its names that leads to something visible wins.
 */
export type Spot = { top: number; left: number; width: number; height: number };

export function spotIn(names: readonly string[], room: Spot): Spot | null {
  for (const name of names) for (const e of document.querySelectorAll(name)) {
    const own = getComputedStyle(e), r = e.getBoundingClientRect();
    if (own.visibility === "hidden" || own.display === "none" || own.opacity === "0" || r.width <= 0 || r.height <= 0) continue;
    let top = Math.max(r.top, room.top), left = Math.max(r.left, room.left), right = Math.min(r.right, room.left + room.width), bottom = Math.min(r.bottom, room.top + room.height);
    for (let p = e.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p); if (s.visibility === "hidden" || s.opacity === "0") { right = left; break; }
      const cut = /(auto|scroll|hidden|clip)/, x = cut.test(s.overflowX), y = cut.test(s.overflowY); if (!x && !y) continue; const b = p.getBoundingClientRect();
      if (x) { left = Math.max(left, b.left); right = Math.min(right, b.right); } if (y) { top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
    }
    if (right > left && bottom > top) return { top, left, width: right - left, height: bottom - top };
  }
  return null;
}
