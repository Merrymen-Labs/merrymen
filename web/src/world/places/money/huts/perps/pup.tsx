"use client";
/** THE LITTLE ONE ON A STICK, who stands on the land and is pulled along it. */
import { Face } from "../../../../kit";
import { INK } from "../../../../kit/hand";

export const Pup = ({ slug, look }: { slug: string | null; look?: unknown }) => <span className="hut-pup-in"><svg viewBox="0 0 10 24" className="hut-pup-stick" aria-hidden="true"><path d="M5 0V23" stroke={INK} strokeWidth={7} strokeLinecap="round" /><path d="M5 0V22.4" stroke="#d9a05c" strokeWidth={3} strokeLinecap="round" /></svg><Face slug={slug} look={look} size={50} /></span>;
