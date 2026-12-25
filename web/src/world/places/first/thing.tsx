"use client";
/** A drawn thing to press, with its word under it: the die that throws another face, the mirror. */
import { Art, type ArtName } from "../../kit";
import { Touch } from "../../kit/touch";
import type { SoundName } from "../../kit/sound";

export function Thing({ art, children, onPress, href, sound, size = 58, disabled }: { art: ArtName; children: string; onPress?: () => void; href?: string; sound?: SoundName; size?: number; disabled?: boolean }) {
  return <Touch className="fi-thing" onPress={onPress} href={href} sound={sound} disabled={disabled}><Art name={art} size={size} /><span className="mw-dots">{children}</span></Touch>;
}
