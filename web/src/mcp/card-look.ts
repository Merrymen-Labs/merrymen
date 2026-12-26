/**
 * HOW THE CARDS INSIDE CLAUDE AND CHATGPT LOOK: the same evening, hill and cut paper as the app.
 *
 * A card may load nothing: no picture, no font, not even one written into the page. So the sky, the trees, the tent and
 * the fire are backgrounds, the paper and the mark are cut with clip-path, and the letters are the nearest ones a phone or
 * a computer already has. Styles only: what a card says and does is in apps.ts and onboarding-app.ts.
 *
 * One look, whatever ground the host has: a card is a small picture lying in the chat, and its colours were chosen against
 * its own hill and its own paper, not against the host's.
 */

/** The mark: the nineteen bars of web/src/world/kit, on forty points across. */
const MARK = "M11.9 0h13.8v2h-13.8zM17.1 3.1h11v2.1h-11zM5.9 5.8h2.2v2.3h-2.2zM20.1 5.8h9.7v2.3h-9.7zM31.6 5.8h2.1v2.3h-2.1zM2.7 9h8.5v2h-8.5zM22 9h8.7v2h-8.7zM32.6 9h4.6v2h-4.6zM0 12.3h5.4v2h-5.4zM6.9 12.3h24.8v2h-24.8zM34.6 12.3h5.4v2h-5.4zM2.7 15.6h8.5v2h-8.5zM22 15.6h8.6v2h-8.6zM32.6 15.6h4.6v2h-4.6zM5.9 18.6h2.2v2h-2.2zM20.1 18.6h9.7v2h-9.7zM31.6 18.6h2.2v2h-2.2zM17.1 21.7h11v2h-11zM11.9 24.8h13.8v2h-13.8z";

/** A sheet cut by hand, torn along its foot. */
const SHEET = "polygon(0 3px,34% 0,71% 4px,100% 1px,calc(100% - 2px) 42%,100% 80%,calc(100% - 2px) calc(100% - 8px),95% calc(100% - 4px),90% calc(100% - 9px),83% calc(100% - 3px),77% calc(100% - 7px),70% calc(100% - 1px),62% calc(100% - 7px),55% calc(100% - 3px),47% calc(100% - 9px),39% calc(100% - 4px),32% calc(100% - 8px),24% calc(100% - 1px),16% calc(100% - 7px),8% calc(100% - 2px),0 calc(100% - 8px),2px 56%,0 24%)";
/** The edge of the hill, torn like the paper. */
const EDGE = "polygon(0 100%,0 30%,4% 48%,9% 22%,14% 44%,19% 30%,25% 52%,31% 26%,36% 42%,42% 20%,48% 46%,53% 30%,59% 50%,64% 24%,70% 44%,75% 28%,81% 52%,87% 30%,92% 46%,96% 24%,100% 40%,100% 100%)";
/** A tree, far away: where it stands, how high its foot is, how tall it is. */
const fir = (left: string, up: number, tall: number) => `conic-gradient(from 166deg at 50% 0,#4e2c68 28deg,#0000 0) ${left} calc(100% - ${up}px)/${Math.round(tall * 0.5)}px ${tall}px no-repeat`;
/** Grass: blades of one kind along the whole edge. Kinds of different width never fall into step. */
const blades = (colour: string, wide: number, tall: number, from: number) => `conic-gradient(from 172deg at 50% 0,${colour} 16deg,#0000 0) ${from}px calc(100% - 4px)/${wide}px ${tall}px repeat-x`;
/** The upper edge of a band of the sky rises and falls. */
const swell = (colour: string, at: string, wide: string, high: number) => `radial-gradient(${wide} ${high}px at ${at},${colour} 98%,#0000)`;

const SKY = [
  blades("#4a2a63", 23, 19, 4), blades("#5b3480", 17, 14, 0), blades("#4a2a63", 41, 25, 13),
  // The tent at the right, striped from its tip, and its opening.
  "conic-gradient(from 168deg at 50% 0,#3a2450 24deg,#0000 0) right 33px bottom 14px/36px 38px no-repeat",
  "conic-gradient(from 141deg at 50% 0,#e8606a 14deg,#ffe9cf 0 27deg,#e8606a 0 51deg,#ffe9cf 0 64deg,#e8606a 0 78deg,#0000 0) right 14px bottom 12px/76px 56px no-repeat",
  "linear-gradient(#ffc93c,#ffc93c) right 53px bottom 68px/10px 7px no-repeat",
  "linear-gradient(#4e2c68,#4e2c68) right 51px bottom 60px/2px 17px no-repeat",
  fir("7%", 24, 38), fir("10.5%", 22, 27), fir("38%", 23, 30), fir("40.5%", 22, 20), fir("58%", 22, 40), fir("61.5%", 20, 28),
  // The hill behind.
  "radial-gradient(58% 34px at 18% 100%,#6a4391 98%,#0000)", "radial-gradient(52% 30px at 82% 100%,#5f3b85 98%,#0000)", "linear-gradient(#6a4391,#6a4391) 0 100%/100% 13px no-repeat",
  // The sun, half gone.
  "radial-gradient(circle at calc(100% - 104px) calc(100% - 22px),#ffd27a 44px,#ffc05e 45px 52px,#ffc05e66 53px 67px,#ffc05e2e 68px 86px,#0000 87px)",
  "radial-gradient(1.4px 1.4px at 31% 17%,#fff6e6 90%,#0000)", "radial-gradient(1.1px 1.1px at 46% 9%,#fff6e6 90%,#0000)", "radial-gradient(1.5px 1.5px at 58% 26%,#fff6e6 90%,#0000)", "radial-gradient(1.1px 1.1px at 72% 12%,#fff6e6 90%,#0000)", "radial-gradient(1.4px 1.4px at 88% 22%,#fff6e6 90%,#0000)", "radial-gradient(1.1px 1.1px at 95% 7%,#fff6e6 90%,#0000)",
  swell("#f58268", "20% 86%", "46%", 8), swell("#f58268", "84% 86%", "36%", 6), "linear-gradient(#f58268,#f58268) 0 100%/100% 14% no-repeat",
  swell("#c4568a", "68% 66%", "42%", 9), swell("#c4568a", "8% 66%", "26%", 6), "linear-gradient(#c4568a,#c4568a) 0 100%/100% 34% no-repeat",
  swell("#6b4296", "28% 40%", "40%", 9), swell("#6b4296", "92% 40%", "30%", 7), "linear-gradient(#6b4296,#6b4296) 0 100%/100% 60% no-repeat",
  "#33347f",
].join(",");

/** Colours on the hill, and the other set on paper. */
const HILL = "--mm-fg:#fff6e6;--mm-fg2:#cfbde8;--mm-rule:#5a3f78;--mm-ok:#c5ec94;--mm-warn:#ffd685;--mm-bad:#ffa9ad;--mm-tri:#ffc93c;--mm-ring:#ffc93c;--mm-ut:#d9c8f5;--mm-ut-bg:#4b3267";
const PAPER = "--mm-fg:#120f12;--mm-fg2:#5b4680;--mm-rule:#ead0a2;--mm-ok:#275f1b;--mm-warn:#7a4700;--mm-bad:#a11b2b;--mm-tri:#a85a12;--mm-ring:#6b4296;--mm-ut:#5a3d94;--mm-ut-bg:#efe5f8";

export const CARD_CSS = `:root{color-scheme:light dark;--mm-sky:166px;${HILL};--mm-cut:${SHEET};--mm-logo:path("${MARK}");--mm-line:1.4px 0 #33204a,-1.4px 0 #33204a,0 1.4px #33204a,0 -1.4px #33204a,1px 1px #33204a,-1px -1px #33204a,1px -1px #33204a,-1px 1px #33204a;
--mm-big:Rakkas,"Iowan Old Style","Cooper Black",Charter,Rockwell,Georgia,serif;
--mm-say:"Shantell Sans","Chalkboard SE",ui-rounded,"SF Pro Rounded","Trebuchet MS",system-ui,sans-serif;
--mm-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
*{box-sizing:border-box}
html{background:#3a2450}
body{position:relative;margin:0;overflow-x:hidden;color:var(--mm-fg);font:15px/1.42 var(--mm-say)}
html::before,html::after,body::before,body::after{content:"";position:absolute;z-index:-1;pointer-events:none}
html::before{inset:0 0 auto;height:var(--mm-sky);background:${SKY}}
body::before,body::after{inset:calc(var(--mm-sky) - 9px) 0 auto;height:13px;background:#3a2450;clip-path:${EDGE}}
body::before{margin-top:-3.5px;background:#ffe9cf}
html::after{right:102px;top:calc(var(--mm-sky) - 47px);width:22px;height:37px;background:radial-gradient(52% 40% at 50% 80%,#fff6d8 46%,#ffc93c 48% 84%,#f4702c 88%);clip-path:polygon(48% 0,64% 22%,84% 38%,97% 64%,84% 90%,52% 100%,18% 90%,4% 64%,18% 40%,32% 46%,36% 20%);transform-origin:50% 100%;animation:mm-fire 1s steps(4) 60 alternate}
@keyframes mm-fire{35%{transform:scale(1.1,.9) skewX(4deg)}70%{transform:scale(.9,1.1) skewX(-5deg)}}
main{display:flex;flex-direction:column;gap:14px;max-width:980px;padding:14px 16px 18px;overflow-wrap:anywhere}
main>*{margin:0}
h1,h2,.big{font-family:var(--mm-big);font-weight:900;letter-spacing:-.018em;text-wrap:balance}
h1{margin:0;color:#fff1c2;font-size:31px;line-height:1.08;text-shadow:var(--mm-line),3px 3px 0 #a8437a}
h2{margin:0 0 8px;font-size:19px;line-height:1.16}
h3{margin:16px 0 5px;color:var(--mm-fg2);font-size:15px;font-weight:700;line-height:1.3}
p{margin:6px 0}ul{margin:5px 0;padding-left:19px}li::marker{color:var(--mm-tri)}
.hd{position:relative;order:-1;min-height:calc(var(--mm-sky) - 8px);padding-top:42px}
.hd::before,.mm-mark{width:40px;height:27px;background:#fff1c2;clip-path:var(--mm-logo)}
.hd::before{content:"";position:absolute;left:0;top:0}
.hd::after{content:"merrymen";position:absolute;left:49px;top:0;color:#fff1c2;font-size:18px;font-weight:800;line-height:27px;text-shadow:var(--mm-line)}
.hd>.small{max-width:calc(100% - 84px);margin-top:4px;color:#fff6e6;font-weight:600;text-shadow:var(--mm-line)}
.small{font-size:13.5px}.muted{color:var(--mm-fg2)}
.mono{font-family:var(--mm-mono);font-size:12px;word-break:break-all}
.missing{color:var(--mm-fg2);font-style:italic}
.notice{color:#fff1c2;font-size:17px;font-weight:700;text-shadow:var(--mm-line)}
main>.errbox:first-child{margin-top:calc(var(--mm-sky) - 50px)}main>.banner.info:first-child{margin-bottom:calc(var(--mm-sky) - 90px);font-size:17px;text-shadow:var(--mm-line)}
.card,.banner.live,.warnbox,.errbox{position:relative;z-index:0;padding:15px 18px 24px;color:var(--mm-fg);--mm-paper:#fff3dc;${PAPER};filter:drop-shadow(0 3px 0 #24152f)}
.card::before,.card::after,.banner.live::before,.banner.live::after,.warnbox::before,.warnbox::after,.errbox::before,.errbox::after{content:"";position:absolute;z-index:-1;inset:0;background:#120f12;clip-path:var(--mm-cut)}
.card::after,.banner.live::after,.warnbox::after,.errbox::after{inset:2.5px;background:var(--mm-paper)}
.card>:first-child,.warnbox>:first-child,.errbox>:first-child{margin-top:0}
.card .card{margin:14px 0 0;padding:12px 0 0;border-top:2.5px solid var(--mm-rule);filter:none}.card .card::before,.card .card::after{content:none}
.books{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));align-items:start;gap:14px}
.book.paper{--mm-paper:#e7dbf7;--mm-rule:#cbb6e6}
.book-hd{display:flex;gap:4px 10px;align-items:baseline;justify-content:space-between;flex-wrap:wrap;margin-bottom:8px}.book-hd h2{margin:0}
.big{font-size:36px;line-height:1;font-variant-numeric:lining-nums tabular-nums}
dl.grid{display:grid;grid-template-columns:minmax(96px,max-content) 1fr;gap:6px 14px;margin:12px 0 4px}
dl.grid dt{color:var(--mm-fg2)}dl.grid dd{min-width:0;margin:0;font-weight:600;font-variant-numeric:tabular-nums}dl.grid dd :is(.small,li){font-weight:400}
.chip{display:inline-block;margin:0 5px 0 0;padding:1px 10px 2px 9px;background:#d9cbee;color:#2c1a3f;font-size:12.5px;font-weight:800;line-height:19px;white-space:nowrap;clip-path:polygon(3px 1px,100% 0,calc(100% - 4px) 100%,0 calc(100% - 1px))}
.chip.ok{background:#bfe08f;color:#1f3d12}.chip.warn{background:#ffcf6b;color:#4a2c00}.chip.bad{background:#f7929a;color:#430811}.chip.live{background:#ffc93c;color:#120f12}
.chip.paper{padding:0 8px 1px 7px;border:2px dashed #3d2f7c;background:#e7dbf7;color:#2f2366;line-height:17px;clip-path:none}
.banner{font-size:15px}.banner strong{display:block;font-family:var(--mm-big);font-size:20px;font-weight:900;line-height:1.15}
.banner.live{--mm-paper:#ffc93c}
.banner.paper{padding:12px 16px 14px;border:2.5px dashed #120f12;background:#e7dbf7;color:#120f12}
.banner.unk,.banner.info{padding-left:14px;border-left:5px solid #ffc93c;font-weight:600}
.warnbox{--mm-paper:#ffe0a0;--mm-rule:#e0b25c}.errbox{--mm-paper:#ffd3cd}
.card .warnbox{margin:12px 0;padding:10px 14px 18px;filter:none}
.wb-title,.errbox strong{font-family:var(--mm-big);font-size:17px;font-weight:900;color:var(--mm-fg)}
.warn-text{color:var(--mm-warn);font-weight:700}
/* A card without a title of its own still says whose it is. Apart from the rest: an old browser that cannot read it drops only this. */
main:not(:has(.hd,.mm-brand)){position:relative;min-height:calc(var(--mm-sky) + 12px);padding-top:56px}
main:not(:has(.hd,.mm-brand))::before{content:"";position:absolute;left:16px;top:14px;width:40px;height:27px;background:#fff1c2;clip-path:var(--mm-logo)}
main:not(:has(.hd,.mm-brand))::after{content:"merrymen";position:absolute;left:65px;top:14px;color:#fff1c2;font-size:18px;font-weight:800;line-height:27px;text-shadow:var(--mm-line)}
.untrusted{margin:10px 0;padding:8px 12px 10px;border:2px dashed var(--mm-ut);background:var(--mm-ut-bg)}
.ut-label{color:var(--mm-ut);font-size:12.5px;font-weight:700}.ut-text{white-space:pre-wrap}
.ut-inline{border-bottom:2px dotted var(--mm-ut)}.ut-inline::after{content:" (unverified)";color:var(--mm-ut);font-size:12px;font-weight:400}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:14px;line-height:1.3;overflow-wrap:break-word}
th,td{padding:7px 12px 7px 0;border-bottom:2.5px solid var(--mm-rule);text-align:left;vertical-align:top}
th{color:var(--mm-fg2);font-weight:700}tbody tr:last-child td{border:0}
th.num,td.num{padding:7px 0 7px 12px;text-align:right;font-variant-numeric:tabular-nums}td.num{white-space:nowrap}
.bars{display:flex;align-items:flex-end;gap:2px;height:64px;margin:14px 0 6px;border-bottom:3px solid #120f12}
.bars i{flex:1;min-height:2px;background:linear-gradient(#f58268,#c4568a 34px,#6b4296 64px) bottom/100% 64px}
.check{padding:10px 0;border-top:2.5px solid var(--mm-rule)}.check:first-of-type{padding-top:2px;border-top:0}
.check-hd{display:flex;gap:5px 7px;align-items:baseline;flex-wrap:wrap}
summary{display:flex;align-items:center;min-height:38px;font-weight:700;cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}
summary::before{content:"";flex:none;margin-right:9px;border:solid #0000;border-width:6px 0 6px 10px;border-left-color:var(--mm-tri)}details[open]>summary::before{transform:rotate(90deg)}
ol.timeline,ol.setup-progress{display:flex;flex-wrap:wrap;gap:11px 7px;margin:12px 0 14px;padding:0;list-style:none}
.step,.setup-progress li{position:relative;padding:6px 15px 7px;border:2.5px solid #120f12;border-radius:46% 54% 47% 53%/62% 50% 50% 44%;background:#b9a3d8;box-shadow:0 4px 0 #7d669c,0 6.5px 0 #120f12;color:#120f12;font-size:13.5px;font-weight:700;line-height:1.25}
.step.done,.setup-progress .done{background:#bfe08f;box-shadow:0 4px 0 #6d9747,0 6.5px 0 #120f12}.step.done::before,.setup-progress .done::before{content:"✓ "}
.step.current,.setup-progress .current{background:#ffdf8c;box-shadow:0 4px 0 #c08a26,0 6.5px 0 #120f12}
.step.current::before,.setup-progress .current::before{content:"";display:inline-block;width:11px;height:13px;margin-right:6px;background:#6b4296;clip-path:polygon(0 0,18% 0,18% 6%,100% 30%,18% 56%,18% 100%,0 100%);vertical-align:-1px}
.step.failed{background:#f7929a;box-shadow:0 4px 0 #a83a49,0 6.5px 0 #120f12}.step.failed::before{content:"✕ "}
a.cta{display:inline-block;margin:6px 0 10px;padding:11px 20px 12px;border:2.5px solid #120f12;border-radius:7px 4px 8px 5px/5px 8px 4px 7px;background:#ffc93c;box-shadow:0 4px 0 #b9791d,0 6.5px 0 #120f12;color:#120f12;font-family:var(--mm-big);font-size:18px;font-weight:900;line-height:1.15;text-decoration:none;cursor:pointer}
a.cta:active{transform:translateY(4px);box-shadow:0 0 0 #b9791d,0 2.5px 0 #120f12}
:is(a,button,input,select,summary):focus-visible{outline:3px solid var(--mm-ring);outline-offset:4px}
.notes{padding:2px 2px 0;color:var(--mm-fg2)}.notes p{margin:4px 0}
@media(max-width:520px){main{padding:12px 13px 16px}h1{font-size:28px}dl.grid{gap:5px 11px}
table,tbody,tr,td{display:block}thead{position:absolute;clip-path:inset(50%)}tr{padding:9px 0;border-bottom:2.5px solid var(--mm-rule)}tr:last-child{border:0}th.num,td.num,td{display:flex;justify-content:space-between;gap:14px;padding:2px 0;border:0;text-align:right;white-space:normal}td::before{content:attr(data-of);flex:none;color:var(--mm-fg2);font-weight:400;text-align:left}td:first-child{display:block;font-weight:700;text-align:left}td:first-child::before{content:none}}
@media(prefers-reduced-motion:reduce){*,::before,::after{animation:none!important}}
`;

/** The setup and settings cards: they lie on the hill itself, under the same sky. */
export const SETUP_CSS = `
.mm-brand{display:flex;align-items:center;gap:9px;margin:0 0 11px;color:#fff1c2;font-size:18px;font-weight:800;line-height:27px;text-shadow:var(--mm-line)}.mm-brand small{margin-left:auto;font-size:13.5px;font-weight:700}
.mm-mark{flex:none}
.mm-setup-card{max-width:720px}.mm-setup-card>:is(.mm-brand,.setup-kicker,h1){position:relative}
.setup-kicker{margin:0 0 3px;color:#fff1c2;font-size:15px;font-weight:700;text-shadow:var(--mm-line)}
.mm-setup-card h1{min-height:94px}
.setup-intro{max-width:60ch;margin:0 0 14px}
.setup-facts{display:flex;flex-wrap:wrap;gap:10px 30px;margin:18px 0 6px}.setup-facts dt{color:var(--mm-fg2);font-size:14px}.setup-facts dd{margin:0;font-family:var(--mm-big);font-size:21px;font-weight:900;line-height:1.2}
.setup-facts .ut-inline{border:0}.setup-facts .ut-inline::after{content:"Suggested name";display:block;font:400 13px/1.3 var(--mm-say)}
.setup-action{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center;margin:14px 0 6px}.setup-origin,.setup-expiry,.setup-return{color:var(--mm-fg2);font-size:13.5px}.setup-expiry strong{color:var(--mm-fg)}
.setup-result{margin:14px 0}.mm-setup-card details>p:last-child{margin-bottom:12px}.mm-setup-card details details{margin-left:19px}
`;

/** The home card: sections hang on a line, and what one can press is a board. */
export const HOME_CSS = `
.mm-home{gap:0;max-width:760px}
.home-kicker{color:#fff1c2;font-size:14px;font-weight:700;text-shadow:var(--mm-line)}.home-hero{display:flex;flex-wrap:wrap;align-items:flex-start;gap:0 12px}.home-hero :is(.home-kicker,p){flex:1 0 100%}.home-hero h1{min-height:97px;font-size:33px}.home-hero .chip{margin-top:9px}.home-hero p{margin:0 0 4px}
.home-tabs{position:relative;display:flex;gap:9px;margin:18px -16px 0;padding:9px 16px 14px;overflow-x:auto}.home-tabs::before{content:"";position:absolute;left:0;right:0;top:10px;height:3px;background:#c98a4b}
.mm-home button{padding:10px 16px 11px;border:2.5px solid #120f12;border-radius:7px 4px 8px 5px/5px 8px 4px 7px;background:#fff3dc;box-shadow:0 4px 0 #c98a4b,0 6.5px 0 #120f12;color:#120f12;font-family:var(--mm-big);font-size:16px;font-weight:900;line-height:1.15;cursor:pointer}
.mm-home button:not(:disabled):active{transform:translateY(4px);box-shadow:0 0 0 #c98a4b,0 2.5px 0 #120f12}.mm-home button:disabled{background:#c9bcd6;box-shadow:0 4px 0 #8c7a9e,0 6.5px 0 #120f12;color:#4b3f57;cursor:default}
.mm-home .card button{margin:5px 0 15px}
.mm-home .primary:not(:disabled){background:#ffc93c;box-shadow:0 4px 0 #b9791d,0 6.5px 0 #120f12;font-size:18px}
.home-tabs button{position:relative;flex:none;padding:13px 14px 9px;border-radius:0;box-shadow:none;clip-path:none}.home-tabs button::before{content:"";position:absolute;left:calc(50% - 4px);top:-9px;width:8px;height:16px;border:2px solid #120f12;background:#e0a45e}
.home-tabs button[aria-selected=true]{background:#ffc93c;text-decoration:underline;text-decoration-thickness:3px;text-underline-offset:4px}.home-tabs button:disabled{box-shadow:none}
.home-status{margin:0 0 10px;color:var(--mm-warn);font-weight:700}.home-status:empty{margin:0}.home-panel{display:flex;flex-direction:column;gap:14px;margin-top:6px}.home-panel>*{margin:0}
.home-panel .hd{order:0;min-height:0;padding:0}.home-panel .hd::before,.home-panel .hd::after{content:none}
.home-metrics{display:flex;flex-wrap:wrap;gap:12px 30px}.home-metric .home-kicker{color:var(--mm-fg2);text-shadow:none}.home-metric strong{display:block;font-family:var(--mm-big);font-size:21px;font-weight:900;line-height:1.2}
.home-form{margin:4px 0}.home-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:0 18px}.home-fields>:is(.home-field:first-child,.home-strategy-note){grid-column:1/-1}.home-fields>.home-strategy-note{grid-row:3}
.home-field{display:flex;flex-direction:column;gap:3px;margin:0 0 14px;color:var(--mm-fg2);font-weight:700}
.mm-home :is(input,select){width:100%;min-width:0;min-height:44px;padding:6px 2px;border:0;border-bottom:3px solid var(--mm-tri);border-radius:0;background:none;color:var(--mm-fg);font:600 17px/1.3 var(--mm-say)}.mm-home select{appearance:none;background:conic-gradient(from 315deg at 50% 100%,var(--mm-tri) 90deg,#0000 0) right 4px center/15px 8px no-repeat;padding-right:26px}.mm-home option{background:#fff3dc;color:#120f12}
.mm-home input::placeholder{color:var(--mm-fg2);opacity:1}
.home-strategy-note{margin:-6px 0 14px}.home-review{margin-top:14px}.home-review .primary{margin:8px 0 14px}
.home-step{margin:0 0 6px}.home-step strong{font-size:17px}.home-actions{display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin:16px 0 8px}
.home-activity{padding:0 0 12px;border-bottom:2.5px solid var(--mm-rule)}.home-activity strong{margin-right:8px;font-size:17px}.home-activity .chip{margin-left:8px}.home-empty{font-size:17px}
.home-flash{margin:0 0 12px;font-weight:700}.home-announcement{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.mm-home :is(.home-manage,.home-step,.card) a.cta{margin:0 14px 0 0;padding:6px 0;border:0;background:none;box-shadow:none;color:var(--mm-tri);font:700 15px/1.3 var(--mm-say);text-decoration:underline wavy 1.5px;text-underline-offset:5px}
.home-panel>.mm-setup-card{max-width:none}.home-panel .mm-setup-card h1{min-height:0;margin:0 0 10px}.home-panel .setup-kicker{color:var(--mm-fg2);text-shadow:none}.mm-home .setup-action a.cta{font-size:18px}
/* On a phone all of them hang there at once, three on a line, so that none is out of sight. */
@media(max-width:520px){.home-review .primary{width:100%}.home-tabs{flex-wrap:wrap;gap:22px 8px;margin-inline:-13px;padding-inline:13px;overflow:visible}.home-tabs button{flex:1 0 auto;min-width:28%;padding:12px 5px 8px;font-size:15px;overflow-wrap:normal}.home-tabs button:nth-child(4)::after{content:"";position:absolute;z-index:-1;left:-20px;top:-2px;width:calc(100vw + 20px);height:3px;background:#c98a4b}}
`;
