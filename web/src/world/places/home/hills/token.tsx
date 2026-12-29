"use client";
/** ONE COIN, with the picture its makers gave it let into our own rim. Its letters stand there until the picture has come, and when it never does. */
import { Art } from "../../../kit";

export function Token({ text, picture, size, wood }: { text: string; picture?: string | null; size: number; wood?: boolean }) {
  return <span className="hl-token" style={{ width: size, height: size }}>
    <Art name={wood ? "woodCoin" : "coin"} size={size} text={text.replace(/^\$/, "").slice(0, 5)} />
    {picture ? <img src={picture} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
  </span>;
}
