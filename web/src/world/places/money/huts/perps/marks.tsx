"use client";
/** THE THREE SIGNS OF THE LAND, small enough to stand before a sentence: where it stands, the way out, the edge. */
import { INK } from "../../../../kit/hand";

const L = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** The post with a board that points away from the edge. The same one stands on the land. */
export const Signpost = () => <><path d="M0 5V-30" {...L} strokeWidth={9} /><path d="M0 4.4V-30" stroke="#a5713f" strokeWidth={4.4} strokeLinecap="round" /><path d="M-13 -35L9 -36L19 -26.5L10 -17L-12 -17.5Z" fill="#fff1d6" {...L} strokeWidth={3} /><path d="M-6 -26.5H8M4 -30.5L8.6 -26.5L4 -22.6" fill="none" {...L} strokeWidth={2.8} /></>;
const Box = ({ children }: { children: React.ReactNode }) => <svg viewBox="0 0 48 48" width={44} height={44} focusable="false">{children}</svg>;

/** Somebody on a hill: how high they stand is what it is worth. */
export const Stand = () => <Box><path d="M2 40C12 38 20 30 30 27C38 24.6 42 25 46 24V46H2Z" fill="#9b4c23" {...L} strokeWidth={3} /><path d="M2 40C12 38 20 30 30 27C38 24.6 42 25 46 24V29C40 30 36 30 31 32C21 36 14 43 2 45Z" fill="#6aa336" {...L} strokeWidth={2.2} /><path d="M31 27V17" {...L} strokeWidth={5.6} /><path d="M31 27V17" stroke="#d9a05c" strokeWidth={2.4} strokeLinecap="round" /><circle cx={31} cy={11.5} r={7.6} fill="#ffc93c" {...L} strokeWidth={3} /></Box>;
export const Out = () => <Box><g transform="translate(22 41) scale(1.02)"><Signpost /></g></Box>;
/** The land breaks off, and pieces of it fall. */
export const Cliff = () => <Box><path d="M20 18L46 13V46H27L29 38L23 32L26 25Z" fill="#9b4c23" {...L} strokeWidth={3} /><path d="M20 18L46 13V19L21.5 23.6Z" fill="#c7ae9e" {...L} strokeWidth={2.2} /><path d="M8 24L13 22L15 27L10 29ZM13 36L17.5 34L19 39L14.5 40.5ZM5 40L8.4 38.6L9.6 42L6.4 43.4Z" fill="#c18459" {...L} strokeWidth={2.2} /></Box>;
