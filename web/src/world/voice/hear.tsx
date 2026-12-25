"use client";
/**
 * OFFERED ONCE to whoever has never heard them: a small gold word beside the first thing that is said, never a window.
 * Whoever presses it has sound on from then on and hears what stands there. Whoever goes on without it is not asked
 * again in this browser, and finds the bell in the tent.
 */
import { useEffect, useState, type ReactNode } from "react";
import { useFrame } from "../frame/frame";
import { Art, babble, Gold, hush, isSoundOn, setSound, useSound } from "../kit";

const OFFERED = "merrymen.hear";
let here = false;
/** Only where it can be heard, and where the answer can be kept: a browser that keeps nothing keeps no sound either. While this page lives it may stand there again, beside the next one. */
function offer(): boolean {
  const w = globalThis as { AudioContext?: unknown; webkitAudioContext?: unknown }; if (isSoundOn() || !(w.AudioContext ?? w.webkitAudioContext)) return false; if (here) return true;
  try { if (localStorage.getItem(OFFERED) !== null) return false; localStorage.setItem(OFFERED, "1"); } catch { return false; } return (here = true);
}
/** `words`: what stands there now, and what is said when it is pressed. */
export function HearMe({ words, seed, children }: { words: string; seed?: string | number; children: string }): ReactNode {
  const { world } = useFrame(), on = useSound(), [open, setOpen] = useState(false); useEffect(() => { setOpen(offer()); }, []);
  // Whatever is still being written stands there whole at once, and then it is said. The voice comes from far away the first time.
  const press = () => { if (!setSound(true)) return; hush(); world.say("me", words); babble(words, { seed, patience: 3, onEnd: () => world.say("me", null) }); };
  return open && !on ? <span className="mw-hear"><Gold small onPress={press}><Art name="sound" size={24} /> {children}</Gold></span> : null;
}
export function forgetOfferForTest() { here = false; }
