"use client";
/** NOBODY SPEAKS WHILE THE PICTURE STILL TRAVELS, OR WHILE THEY STILL WALK: true once this head has stood still for a moment, and after a few seconds in any case. */
import { useEffect, useState } from "react";
import { useFrame } from "../../frame/frame";

/** `who` may change while it waits; another `turn` starts it afresh. Whoever `walks` in must first have moved: until their body is there, the picture names only the place they walk to. */
export function useStill(who: string | null, turn: string | number = 0, walks = false): boolean {
  const { world, calm } = useFrame(), [done, set] = useState<string | number | null>(null), over = done === turn;
  useEffect(() => {
    if (over) return; if (calm) { const t = setTimeout(() => set(turn), 300); return () => clearTimeout(t); }
    const from = performance.now(), last = { x: NaN, y: 0, unit: 0 }; let still = 0, moved = !walks;
    const t = setInterval(() => {
      const p = who ? world.headAt(who) : null, now = performance.now() - from, same = !!p && Math.hypot(p.x - last.x, p.y - last.y) < 1.6 && Math.abs(p.unit - last.unit) < 0.6; if (p && !same && !Number.isNaN(last.x)) moved = true;
      still = same ? still + 1 : 0; if (p) { last.x = p.x; last.y = p.y; last.unit = p.unit; } if ((moved && still >= 3 && now > 900) || now > (!world.live ? 3200 : walks ? 8000 : 5000)) { clearInterval(t); set(turn); }
    }, 110);
    return () => clearInterval(t);
  }, [calm, world, who, turn, over, walks]);
  return over;
}
