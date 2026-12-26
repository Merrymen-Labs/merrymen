/**
 * THE DESK'S CHARTS, as SVG and then PNG: a sheet of paper lying in the app's evening (evening.ts), with the candles on it.
 *
 * TEXT IS DRAWN AS GLYPH OUTLINES, the P&L card's way (pnl-glyphs.ts): sharp
 * renders SVG through librsvg, and the worker's container has no fonts, so a
 * <text> element renders as nothing at all. Characters with no outline are
 * skipped, not boxed.
 *
 * `sharp` is imported lazily, as the card does: a host where the native image
 * library cannot load gets an answer without a picture, never no answer.
 */
import type { CoinMeasure, MarketMeasure } from "./evidence";
import { coinHeader, marketHeader, marketStats } from "./evidence";
import { C, eveningSvg, r2, SHEET, skySvg, tagSvg, textSvg, textWidth, W } from "./evening";
import { fmtPct, fmtPrice, fmtUsd, utcClock } from "./format";
import { ema } from "./ta";
import type { DeskReadOptions } from "./deadline";
import { SAY_GLYPHS } from "../pnl-glyphs";

/** Round-number ticks between lo and hi, about `count` of them. */
function ticks(lo: number, hi: number, count = 5): number[] {
  const span = hi - lo;
  if (!(span > 0)) return [lo];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count + 1) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The line of small print under the title. */
const small = (text: string): string => skySvg(text, 30, 89, 22, C.soft, W - 60, "start", SAY_GLYPHS, 5);

/** Moves what stands too closely apart, up and down alike, so that nothing hides its neighbour and nothing leaves `from`..`to`. */
function apart<T extends { y: number }>(list: T[], gap: number, from: number, to: number): T[] {
  list.sort((a, b) => a.y - b.y);
  for (let pass = 0; pass < 80; pass++) {
    for (const [i, item] of list.entries()) {
      const before = list[i - 1];
      const short = before ? gap - (item.y - before.y) : 0;
      if (before && short > 0) {
        before.y -= short / 2;
        item.y += short / 2;
      }
    }
    for (const item of list) item.y = Math.min(to, Math.max(from, item.y));
  }
  return list;
}

/** Candles, EMA20/50, the nearest levels and volume, for one coin's hourly chart. */
export function coinChartSvg(c: CoinMeasure): string | null {
  const t = c.tech;
  const bars = c.bars.slice(-168);
  if (!t || bars.length < 6) return null;
  const parts: string[] = [];
  const [title, sub] = coinHeader(c);
  const head = (title ?? "").split(" · ");
  parts.push(skySvg(`${head[0] ?? c.symbol} · 1h`, 30, 56, 46, C.cream, 640));
  const ch24 = c.pool.buckets.h24.changePct;
  if (head[2]) parts.push(skySvg(head[2], W - 30, 56, 40, typeof ch24 === "number" && ch24 < 0 ? C.less : C.more, 470, "end"));
  if (sub) parts.push(small(sub));

  const closes = bars.map((b) => b.close);
  const levelPrices = [...t.supports, ...t.resistances].map((l) => l.price);
  const left = SHEET.left + 14;
  // As much room for the axis as its longest price needs.
  const right = SHEET.right - 34 - Math.max(...[t.last, ...levelPrices].map((p) => textWidth(fmtPrice(p), 18)));
  // The legend has a line of its own over the candles.
  const top = SHEET.top + 44;
  const priceBottom = 508;
  const volTop = 524;
  const volBottom = 586;
  const e20 = ema(closes, 20);
  const e50 = ema(closes, 50);
  let lo = Math.min(...bars.map((b) => b.low));
  let hi = Math.max(...bars.map((b) => b.high));
  // Levels just off the visible window still belong on it, within reason.
  for (const p of levelPrices) if (p >= lo * 0.85 && p <= hi * 1.15) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
  const pad = (hi - lo) * 0.06 || hi * 0.02;
  lo -= pad;
  hi += pad;
  const y = (p: number) => priceBottom - ((p - lo) / (hi - lo)) * (priceBottom - top);
  const step = (right - left) / bars.length;
  const x = (i: number) => left + step * (i + 0.5);

  const steps = ticks(lo, hi, 5).filter((v) => v >= lo && v <= hi);
  for (const v of steps) parts.push(`<line x1="${left}" x2="${right}" y1="${r2(y(v))}" y2="${r2(y(v))}" stroke="${C.rule}" stroke-width="2"/>`);
  // Day boundaries, UTC.
  for (let i = 1; i < bars.length; i++) {
    const d = new Date(bars[i]!.time * 1000);
    if (d.getUTCHours() !== 0) continue;
    parts.push(`<line x1="${r2(x(i) - step / 2)}" x2="${r2(x(i) - step / 2)}" y1="${top}" y2="${volBottom}" stroke="${C.rule}" stroke-width="2"/>`);
    parts.push(textSvg(`${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`, x(i) - step / 2, volBottom + 22, 17, C.plum, "middle"));
  }
  const maxVol = Math.max(0, ...bars.map((b) => b.volume ?? 0));
  const body = Math.max(1, Math.min(9, step * 0.68));
  bars.forEach((b, i) => {
    const color = b.close >= b.open ? C.up : C.down;
    const cx = r2(x(i));
    parts.push(`<line x1="${cx}" x2="${cx}" y1="${r2(y(b.high))}" y2="${r2(y(b.low))}" stroke="${color}" stroke-width="2"/>`);
    const yo = y(b.open);
    const yc = y(b.close);
    parts.push(`<rect x="${r2(x(i) - body / 2)}" y="${r2(Math.min(yo, yc))}" width="${r2(body)}" height="${r2(Math.max(1, Math.abs(yo - yc)))}" fill="${color}"/>`);
    if (maxVol > 0 && b.volume !== null) {
      const h = ((b.volume ?? 0) / maxVol) * (volBottom - volTop - 6);
      parts.push(`<rect x="${r2(x(i) - body / 2)}" y="${r2(volBottom - h)}" width="${r2(body)}" height="${r2(Math.max(0.5, h))}" fill="${color}" fill-opacity="0.5"/>`);
    }
  });
  const line = (series: (number | null)[], color: string) => {
    const pts = series.map((v, i) => (v === null ? null : `${r2(x(i))},${r2(y(v))}`)).filter(Boolean);
    if (pts.length > 1) parts.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`);
  };
  line(e20, C.ema20);
  line(e50, C.ema50);
  let lx = left + 6;
  for (const [name, color] of [["EMA20", C.ema20], ["EMA50", C.ema50]] as const) {
    parts.push(`<path d="M${lx} ${top - 14}l9 -5l9 4l9 -5" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`);
    parts.push(textSvg(name, lx + 34, top - 10, 17, C.plum));
    lx = r2(lx + 34 + textWidth(name, 17) + 22);
  }
  if (t.rsi14 !== null) parts.push(textSvg(`RSI ${Number(t.rsi14.toFixed(1))}`, lx, top - 10, 17, C.plum));
  // The levels and the last price: a tag each on the axis, and the level's name at the left edge, on its own line.
  const tags: { y: number; text: string; fill: string; ink: string }[] = [];
  const names: { y: number; text: string; fill: string }[] = [];
  const level = (p: number, color: string, label: string) => {
    if (p < lo || p > hi) return;
    const yy = r2(y(p));
    parts.push(`<line x1="${left}" x2="${right}" y1="${yy}" y2="${yy}" stroke="${color}" stroke-width="2.5" stroke-dasharray="12 9" stroke-linecap="round"/>`);
    tags.push({ y: yy, text: fmtPrice(p), fill: color, ink: C.paper });
    names.push({ y: yy, text: label, fill: color });
  };
  for (const s of t.supports) level(s.price, C.up, "support");
  for (const r of t.resistances) level(r.price, C.down, "resistance");
  tags.push({ y: r2(y(t.last)), text: fmtPrice(t.last), fill: C.ink, ink: C.gold });
  apart(tags, 30, top, volBottom);
  // A step of the axis is only written where no tag lies on it.
  for (const v of steps) if (!tags.some((tag) => Math.abs(tag.y - y(v)) < 24)) parts.push(textSvg(fmtPrice(v), right + 12, y(v) + 6, 17, C.plum));
  for (const tag of tags) {
    parts.push(tagSvg(right + 5, tag.y - 14, textWidth(tag.text, 18) + 16, 28, tag.fill));
    parts.push(textSvg(tag.text, right + 13, tag.y + 6, 18, tag.ink));
  }
  // On scraps of paper, so that no candle runs through the words.
  for (const n of apart(names, 25, top + 4, priceBottom - 6)) {
    parts.push(tagSvg(left + 4, n.y - 13, textWidth(n.text, 17) + 14, 26, C.paper));
    parts.push(textSvg(n.text, left + 11, n.y + 6, 17, n.fill));
  }
  parts.push(tagSvg(left + 2, volTop + 1, textWidth("volume", 16) + 16, 24, C.paper), textSvg("volume", left + 10, volTop + 18, 16, C.plum));
  return eveningSvg(parts.join(""), `merrymen · GeckoTerminal ${utcClock(c.observedAtMs)} UTC`);
}

/** The 24h change of the busiest coins, as horizontal bars, with the board's breadth on top. */
export function marketChartSvg(m: MarketMeasure): string | null {
  const s = marketStats(m);
  const rows = s.byVolume.filter((c) => typeof c.change24h === "number").slice(0, 12);
  if (rows.length < 3) return null;
  const parts: string[] = [];
  const [title, sub] = marketHeader(m);
  parts.push(skySvg(title ?? "", 30, 56, 44, C.cream, W - 60));
  if (sub) parts.push(small(sub));
  const top = SHEET.top + 12;
  const bottom = SHEET.bottom - 18;
  const labelW = 210;
  const volW = 168;
  const left = SHEET.left + labelW;
  const right = W - SHEET.left - volW;
  const zero = (left + right) / 2;
  const half = (right - left) / 2 - 84;
  const cap = Math.min(200, Math.max(10, ...rows.map((c) => Math.abs(c.change24h!))));
  const rowH = (bottom - top) / rows.length;
  rows.forEach((c, i) => {
    const cy = top + rowH * (i + 0.5);
    const v = c.change24h!;
    const len = Math.max(3, (Math.min(Math.abs(v), cap) / cap) * half);
    const color = v >= 0 ? C.up : C.down;
    const barH = Math.min(26, rowH * 0.66);
    // Every second row lies on a stroke of darker paper, so that the eye finds its way from the name to the volume.
    if (i % 2 === 0) parts.push(tagSvg(SHEET.left + 14, cy - rowH / 2 + 1, W - 2 * (SHEET.left + 14), rowH - 2, "#fbe6bd"));
    parts.push(textSvg(c.symbol.slice(0, 12), SHEET.left + 26, cy + 7, 21, C.ink));
    parts.push(tagSvg(v >= 0 ? zero : zero - len, cy - barH / 2, len, barH, color));
    parts.push(textSvg(fmtPct(v), v >= 0 ? zero + len + 10 : zero - len - 10, cy + 7, 20, color, v >= 0 ? "start" : "end"));
    parts.push(textSvg(`vol ${fmtUsd(c.volume24h)}`, W - SHEET.left - 26, cy + 7, 18, C.plum, "end"));
  });
  parts.push(`<path d="M${zero} ${top - 4}L${zero - 1} ${r2((top + bottom) / 2)}L${zero + 1} ${bottom}" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>`);
  return eveningSvg(parts.join(""), `top ${rows.length} by 24h volume · merrymen · GeckoTerminal ${utcClock(m.observedAtMs)} UTC`);
}

/** SVG → PNG. Null when the image library is unavailable or the SVG does not render. */
export async function renderPng(svg: string | null, options?: DeskReadOptions): Promise<Uint8Array | null> {
  if (!svg || options?.signal?.aborted) return null;
  try {
    const { default: sharp } = await import("sharp");
    if (options?.signal?.aborted) return null;
    const image = sharp(Buffer.from(svg)).png({ compressionLevel: 9 });
    // libvips also gets a processing ceiling; a caller timing out must not
    // leave native rendering running indefinitely behind its text answer.
    if (options?.timeoutMs) image.timeout({ seconds: Math.max(1, Math.ceil(options.timeoutMs / 1000)) });
    const abort = () => image.destroy();
    options?.signal?.addEventListener("abort", abort, { once: true });
    try {
      const png = await image.toBuffer();
      return options?.signal?.aborted ? null : new Uint8Array(png);
    } finally {
      options?.signal?.removeEventListener("abort", abort);
    }
  } catch {
    return null;
  }
}
