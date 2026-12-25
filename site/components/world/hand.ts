/** The hand that draws everything here: the same thing is always drawn the same way twice (a seed, never chance). */
export const INK = "#120f12";
export const f1 = (n: number) => String(Math.round(n * 10) / 10);
/** 0 to 1, always the same for the same seed. */
export const dice = (seed: number, k = 0) => { const s = Math.sin(seed * 127.1 + k * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };
