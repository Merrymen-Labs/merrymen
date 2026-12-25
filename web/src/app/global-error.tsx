"use client";
/**
 * THE LAST PAGE: it stands in for everything, the outer layout and every stylesheet too. So its evening is drawn right
 * here, and it needs nothing that is not in this file. No figure is shown from memory, only that a broken page moves no
 * money.
 */
const BARS = "280 1 324 47,403 72 258 49,138 137 51 54,473 137 227 54,742 137 50 54,64 212 199 48,516 212 204 48,766 212 109 48,0 288 126 48,161 288 582 48,812 288 128 48,64 366 199 47,518 366 202 47,766 366 109 47,138 436 51 48,473 436 227 48,742 436 51 48,403 510 259 48,280 582 324 47".split(",").map((b) => b.split(" ").map(Number) as [number, number, number, number]);
const BIG = 'Rakkas, "Arial Black", "Avenir Next Heavy", ui-rounded, system-ui, sans-serif', SAY = '"Shantell Sans", ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

export default function GlobalError({ reset }: { reset: () => void }) {
  return <html lang="en"><head><title>This page broke. merrymen</title><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" /></head><body style={{ margin: 0, background: "#3a2450", color: "#fff6e6", fontFamily: SAY }}>
    <main style={{ position: "relative", minHeight: "100svh", boxSizing: "border-box", overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <a href="/" aria-label="merrymen, home" style={{ position: "absolute", zIndex: 2, left: 18, top: "calc(12px + env(safe-area-inset-top, 0px))", display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, color: "#fff1c2", fontWeight: 700, fontSize: 19, textDecoration: "none" }}><svg viewBox="0 0 940 630" width={32} height={21} aria-hidden="true" fill="currentColor">{BARS.map(([x, y, w, h]) => <rect key={`${x} ${y}`} x={x} y={y} width={w} height={h} rx={h / 2} />)}</svg>merrymen</a>
      <div style={{ position: "relative", flex: "1 0 auto", minHeight: 330, padding: "calc(76px + env(safe-area-inset-top, 0px)) 20px 120px", boxSizing: "border-box", background: "#33347f" }}>
        <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          <path d="M0 150Q60 128 120 146T250 140T390 158T530 138T670 154T800 142V600H0Z" fill="#6b4296" /><circle cx="450" cy="330" r="128" fill="#ffb26b" opacity=".25" /><path d="M0 268Q70 250 150 270T310 262T470 280T630 260T800 272V600H0Z" fill="#c4568a" />
          <circle cx="450" cy="330" r="104" fill="#ffb469" /><path d="M0 372Q80 356 170 374T350 366T520 384T690 366T800 376V600H0Z" fill="#f58268" /><path d="M0 448Q90 430 200 446T420 440T620 452T800 442V600H0Z" fill="#8a4a86" /><path d="M0 506Q120 470 270 494T540 486T800 500V600H0Z" fill="#6b4296" />
          {[[60, 60], [180, 96], [300, 40], [520, 84], [640, 38], [740, 100], [410, 110], [90, 190], [700, 206]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.8 : 2.8} fill="#fff6e6" opacity={i % 2 ? 0.9 : 0.6} />)}
          <g stroke="#120f12" strokeWidth="4" strokeLinejoin="round"><path d="M250 566L312 430L384 566Z" fill="#fff1d6" /><path d="M312 430L352 428L446 560L384 566Z" fill="#c94f62" /><path d="M318 566L313 472L344 566Z" fill="#5b2c59" /><path d="M312 430V392L346 402L312 414" fill="#ffc93c" /></g>
        </svg>
        <svg viewBox="0 0 480 60" preserveAspectRatio="none" aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: -1, width: "100%", height: 46 }}><path d="M0 22L38 14L82 20L124 28L168 22L214 14L262 20L304 30L350 24L398 16L440 22L480 18V60H0Z" fill="#fff6e6" /><path d="M0 34L20 28L44 36L70 28L96 38L124 40L150 32L176 38L200 26L226 30L250 36L276 32L304 44L332 36L360 38L386 28L410 34L436 32L458 38L480 30V60H0Z" fill="#3a2450" /><path d="M0 22L38 14L82 20L124 28L168 22L214 14L262 20L304 30L350 24L398 16L440 22L480 18" fill="none" stroke="#120f12" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg>
        <h1 style={{ position: "relative", margin: 0, textAlign: "center", font: `400 clamp(44px, 17vw, 104px)/.92 ${BIG}`, letterSpacing: "-.012em", color: "#fff1c2", textShadow: ".014em .009em 0 #c4568a, .028em .018em 0 #c4568a, .042em .027em 0 #c4568a, .055em .035em 0 #c4568a" }}>This page broke.</h1>
      </div>
      <div style={{ padding: "10px 24px calc(38px + env(safe-area-inset-bottom, 0px))", width: "100%", maxWidth: 640, boxSizing: "border-box", margin: "0 auto" }}>
        <p style={{ margin: "0 0 20px", font: `400 clamp(26px, 7.2vw, 35px)/1.14 ${BIG}` }}>Your money is where it was.</p>
        <button type="button" onClick={reset} style={{ minHeight: 52, padding: "11px 26px 12px", border: "3.4px solid #120f12", borderRadius: "6px 13px 7px 11px/10px 6px 12px 7px", background: "#fff1d6", color: "#120f12", boxShadow: "0 8px 0 -3.2px #c98f55, 0 8px 0 0 #120f12", font: `400 22px/1.1 ${BIG}`, cursor: "pointer" }}>Try again</button>
        <a href="/" style={{ marginLeft: 26, display: "inline-flex", alignItems: "center", minHeight: 44, color: "#ffe3a0", fontSize: 18, fontWeight: 650, textUnderlineOffset: 6 }}>Home</a>
      </div>
    </main>
  </body></html>;
}
