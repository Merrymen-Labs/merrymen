"use client";
/** THE DICE DECIDE WHO YOU MEET. Fourteen of the many who can come, drawn by the app itself, and what they say first there. */
import { useRef, useState } from "react";
import { Art } from "./Art";

const CAST: readonly (readonly [picture: string, words: string, look: string])[] = [
  ["a47", "Hey. I talk a lot. Fair warning.", "Orange hair under a hood with a red feather, waving"],
  ["a60", "Oh good. It's you.", "A yellow coat and a very tall hat"],
  ["a52", "Hello. I brought my own bow.", "A green coat, and a frog on the head"],
  ["a45", "Pick me. I'm quick and stubborn.", "Blond hair, a purple coat and wings"],
  ["a58", "Nice hill. Shall we?", "A blue hood, and a small fox beside the boots"],
  ["a56", "Hi. I don't bite. Coins do.", "A green woollen hat and a thumb up"],
  ["a42", "They said there would be soup.", "A yellow hood, and an owl on the shoulder"],
  ["a57", "Give me a limit. I'll grumble and keep it.", "A beard, folded arms and long dark hair"],
  ["a63", "Hello. I brought my own bow.", "Pink hair, round glasses and a finger in the air"],
  ["a18", "Oh good. It's you.", "A green hood and dark hair"],
  ["a44", "Pick me. I'm quick and stubborn.", "Long blue hair and a yellow sash"],
  ["a68", "Hey. I talk a lot. Fair warning.", "Pink hair under a green hood, waving"],
  ["a29", "Nice hill. Shall we?", "A blue coat, a white scarf and folded arms"],
  ["a22", "Hi. I don't bite. Coins do.", "A red hood with a yellow feather"],
];

export function Dice() {
  const [at, setAt] = useState(0), [turn, setTurn] = useState(0), busy = useRef(false);
  const fetchNext = (i: number) => { const im = new Image(); im.src = `/world/${CAST[i % CAST.length]![0]}.webp`; return im; };
  const [picture, words, look] = CAST[at]!;
  return <div className="dice">
    <figure className="dice-who" key={turn} data-new={turn > 0 || undefined}><figcaption className="bubble" aria-live="polite">{words}</figcaption><img src={`/world/${picture}.webp`} alt={look} width={690} height={960} loading="lazy" decoding="async" draggable={false} /></figure>
    <button type="button" className="dice-b" onPointerEnter={() => fetchNext(at + 1)} onClick={() => { if (busy.current) return; busy.current = true; const next = (at + 1) % CAST.length, im = fetchNext(next), go = () => { busy.current = false; setAt(next); setTurn((t) => t + 1); fetchNext(next + 1); }; if (im.decode) im.decode().then(go, go); else go(); }}><Art name="die" size={54} /><span>Another</span></button>
  </div>;
}
