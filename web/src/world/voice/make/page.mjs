// THE PAGE TO LISTEN ON: three voices for each figure, every one with a number, the same six sentences from each; and
// below them everything that plays in the app. It opens by itself, straight from the disk, with nothing else running:
// .claude/newlook/revamp/voices/index.html, a folder that git leaves out.
//
//   node page.mjs           writes the page, whenever something has changed
//   node page.mjs --cut     cuts the six sentences of the nine voices again too, from the recordings beside the page
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { heard, highpass, level, RATE, read, soft, write } from "./wave.mjs";
import { cut } from "./cut.mjs";
import { CAST, CANDIDATES } from "./cast.mjs";
import { SOUNDS } from "./sounds.mjs";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../../../../.claude/newlook/revamp/voices"), APP = "../../../../web/src/world/voice/", LIST = join(OUT, APP, "manifest.json"), WHO = { robin: "Robin", john: "John", wren: "Wren" };
const LINES = ["Hey! Go on, play with me.", "No, no, stop, stop it!", "I meant to land like that.", "I bought $5 of PEPE. More people came to buy it than to sell it.", "I sold it for less than I paid. That one is on me.", "Nobody caught me. Shall we go again?"], FEEL = ["playful", "tickled, laughing", "out of breath", "warm, to you", "soft, a loss", "mischievous"];
const ALL = Object.entries(CANDIDATES).flatMap(([figure, l]) => l.map((c) => ({ figure, ...c }))), file = (n, i) => `candidates/${n}-${i + 1}.mp3`;
if (process.argv.includes("--cut")) for (const c of ALL) {
  const at = join(OUT, "recordings", c.take), pieces = cut(read(join(at, "sound.mp3")), JSON.parse(readFileSync(join(at, "meta.json"), "utf8")).words); if (pieces.length !== LINES.length) throw new Error(`${c.n}: ${pieces.length} pieces`);
  mkdirSync(join(OUT, "candidates"), { recursive: true }); pieces.forEach((p, i) => { if (p.text !== LINES[i]) throw new Error(`${c.n}: "${p.text}"`); const y = level(highpass(p.sound, 50), -18), a = Math.max(0, Math.round((heard(y) - 0.02) * RATE)); write(soft(y.slice(a)), join(OUT, file(c.n, i))); });
}
for (const c of ALL) LINES.forEach((_, i) => { if (!existsSync(join(OUT, file(c.n, i)))) throw new Error(`${file(c.n, i)} is missing: node page.mjs --cut`); });

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"), files = JSON.parse(readFileSync(LIST, "utf8")).files, play = (src, words, more = "") => `<a class="p" href="${src}"${more}>${esc(words)}</a>`, inApp = (c) => c.voice === CAST[c.figure].voice;
const section = (figure) => {
  const l = ALL.filter((c) => c.figure === figure), now = l.find(inApp), rest = l.filter((c) => !inApp(c)).map((c) => c.n);
  return `<section><h2>${WHO[figure]}</h2><p class="now">${now ? `In the app now: <b>number ${now.n}</b>, ${esc(now.what)}.` : "In the app now: another voice than these."} To change it, say “take ${rest[0]} instead”${rest[1] ? ` or “take ${rest[1]} instead”` : ""}.</p><table><thead><tr><th></th>${l.map((c) => `<th><i>${c.n}</i>${inApp(c) ? " <b>in the app</b>" : ""}<small>${esc(c.what)}</small></th>`).join("")}</tr></thead><tbody>${LINES.map((t, i) => `<tr><td>${esc(t)}<small>${FEEL[i]}</small></td>${l.map((c) => `<td>${play(file(c.n, i), "Play")}</td>`).join("")}</tr>`).join("")}<tr><td>All six</td>${l.map((c) => `<td>${play(file(c.n, 0), "Play", ` data-then="${LINES.slice(1).map((_, i) => file(c.n, i + 1)).join(" ")}"`)}</td>`).join("")}</tr></tbody></table></section>`;
};
const voices = Object.keys(WHO).map((f) => ALL.find((c) => c.figure === f && inApp(c))?.n), head = `<thead><tr><th></th>${Object.values(WHO).map((w) => `<th>${w}</th>`).join("")}</tr></thead>`;
const sounds = Object.keys(SOUNDS).map((k) => { const own = Object.keys(WHO).map((f) => files.filter((r) => r.figure === f && r.kind === "sound" && r.key === k)); return own.some((l) => l.length) ? `<tr><td>${esc(SOUNDS[k].is)}</td>${own.map((l) => `<td>${l.map((r, i) => play(APP + r.file, String(i + 1))).join(" ") || "–"}</td>`).join("")}</tr>` : ""; }).join("");
const PLACES = [["play", "While somebody plays with them"], ["world show home", "When something real happens"], ["first", "At the first meeting"], ["ask", "What people ask before they begin"]], lines = files.filter((r) => r.kind === "line");
const said = PLACES.map(([sets, title]) => { const texts = [...new Set(lines.filter((r) => sets.split(" ").includes(r.key.split(".")[0])).map((r) => r.says))]; return texts.length ? `<h3>${title}</h3><table>${head}<tbody>${texts.map((s) => `<tr><td>${esc(s)}</td>${Object.keys(WHO).map((f) => { const r = lines.find((q) => q.figure === f && q.says === s); return `<td>${r ? play(APP + r.file, "Play") : "–"}</td>`; }).join("")}</tr>`).join("")}</tbody></table>` : ""; }).join("");
const things = files.filter((r) => r.figure === "things").map((r) => `<tr><td>${esc(r.says)}</td><td>${play(APP + r.file, "Play")}</td></tr>`).join("");
writeFileSync(join(OUT, "index.html"), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Who speaks</title><style>
:root{color-scheme:light dark;--ink:#3b2a22;--soft:#7d675a;--page:#fff8ec;--line:#ecdcc6;--on:#c9501c}@media(prefers-color-scheme:dark){:root{--ink:#fbeede;--soft:#bda592;--page:#241a1f;--line:#453540;--on:#ff9a5c}}
body{margin:0 auto;padding:32px 20px 120px;max-width:860px;font:17px/1.5 ui-rounded,system-ui,sans-serif;color:var(--ink);background:var(--page)}h1{font-size:34px;line-height:1.15;margin-bottom:8px}h2{margin:52px 0 4px;font-size:27px}h3{margin:34px 0 4px}table{border-collapse:collapse;width:100%}th,td{padding:9px 10px 9px 0;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}th i{font-style:normal;font-size:22px}small{display:block;color:var(--soft);font-weight:400}th b,.now b{color:var(--on)}th b{font-size:13px}p{margin:6px 0 14px}.p{display:inline-block;min-width:30px;padding:3px 13px;border:1.5px solid var(--line);border-radius:99px;color:var(--ink);text-decoration:none;text-align:center}.p:hover,.p:focus-visible{border-color:var(--on)}.p.on{background:var(--on);border-color:var(--on);color:var(--page)}
</style><h1>Three figures, three voices</h1><p>Close your eyes and press through one row: do you know at once who speaks? Pick by the numbers.</p>${Object.keys(WHO).map(section).join("")}
${voices.every(Boolean) ? `<section><h2>The three after each other</h2><p>${LINES.map((l, i) => play(file(voices[0], i), l, ` data-then="${file(voices[1], i)} ${file(voices[2], i)}"`)).join(" ")}</p></section>` : ""}
<section><h2>Without a word</h2><p>These play in every language. There are several of each, so that nobody hears the same one twice running.</p><table>${head}<tbody>${sounds}</tbody></table></section>
<section><h2>What they say out loud</h2><p>Only for people who read English. Everybody else sees the words and hears the sounds above.</p>${said}</section>${things ? `<section><h2>Things, and the evening</h2><table><tbody>${things}</tbody></table></section>` : ""}
<script>const a=new Audio();let on=null,rest=[];const go=(src)=>{a.src=src;a.play()};document.addEventListener("click",(e)=>{const p=e.target.closest(".p");if(!p)return;e.preventDefault();const same=p===on&&!a.paused;on?.classList.remove("on");a.pause();rest=[];if(same){on=null;return}on=p;p.classList.add("on");rest=(p.dataset.then||"").split(" ").filter(Boolean);go(p.getAttribute("href"))});a.addEventListener("ended",()=>{if(rest.length)setTimeout(()=>go(rest.shift()),260);else on?.classList.remove("on")})</script></html>
`);
console.log("voices/index.html:", files.length, "sounds of the app,", ALL.length * LINES.length, "sentences to choose by");
