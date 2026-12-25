"use client";
/** THE THREE COINS SOMEBODY MAY HAVE. Drawn as everything here is drawn: ink round the edge, a thick rim, one light on it. */
import { Touch } from "../../kit/touch";
import { INK } from "../../kit/hand";

export type Has = "usdg" | "eth" | "sol";
const PAINT: Record<Has, { face: string; rim: string; side: string; mark: string }> = {
  usdg: { face: "#ffc93c", rim: "#ffe18a", side: "#c98a1e", mark: "#120f12" }, eth: { face: "#9db4ff", rim: "#cdd9ff", side: "#5b6fc4", mark: "#120f12" }, sol: { face: "#7ee0b2", rim: "#c3f5dd", side: "#3f9c78", mark: "#120f12" },
};
const MARK: Record<Has, string> = {
  usdg: "M58 33.5C55 28.6 38 27.6 38.4 37.4C38.8 46.6 59.4 42.6 59 53.4C58.6 63 41 62.6 37 56.6M48.6 23.4L48 69",
  eth: "M48 20L64.4 46.4L48 56L31.8 46.2ZM33.4 53.4L48 62L62.8 53.6L48 74Z",
  sol: "M36 29.6H66L58.6 38H29ZM29 43.4H59L66 51.8H36.4ZM36 57.4H66L58.6 65.8H29Z",
};
export function CoinFace({ has, size = 92 }: { has: Has; size?: number }) {
  const c = PAINT[has]; return <svg className="mny-coin-art" viewBox="0 0 96 100" width={size} height={size * (100 / 96)} aria-hidden="true" focusable="false">
    <path d="M6 48C6 24 24 6 48 6S90 24 90 48V56C90 79 72 96 48 96S6 79 6 56Z" fill={c.side} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    <path d="M48 5C73 5 91 23 91 47.4C91 72 72 89.4 47.6 89.4C23 89.4 5 71.8 5 47.2C5 23 23.4 5 48 5Z" fill={c.rim} stroke={INK} strokeWidth={5} /><path d="M48 13.6C67.8 13.6 82 28 82 47.4C82 67.2 67.4 80.8 47.8 80.8C28 80.8 14 67 14 47.2C14 27.8 28.4 13.6 48 13.6Z" fill={c.face} stroke={INK} strokeWidth={2.4} />
    <path d={MARK[has]} fill={has === "usdg" ? "none" : c.mark} stroke={c.mark} strokeWidth={has === "usdg" ? 7 : 3} strokeLinecap="round" strokeLinejoin="round" /><path d="M20.6 40C22.6 30 29.4 22.6 38.4 19.8" fill="none" stroke="#fff" strokeWidth={4.4} strokeLinecap="round" />
  </svg>;
}
/** One coin to take: what it is, and where it comes from. */
export function Coin({ has, name, under, href }: { has: Has; name: string; under: string; href: string }) {
  return <Touch href={href} className="mny-coin" sound="stone"><CoinFace has={has} /><b>{name}</b><i>{under}</i></Touch>;
}
