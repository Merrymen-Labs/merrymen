// THE PAGE TO LISTEN ON: three candidates for each figure, the same six sentences from each, and below them everything
// that plays in the app. Opens straight from the disk: .claude/newlook/revamp/voices/index.html, a folder git leaves out.
//
//   node page.mjs --from <folder of recordings>   cuts the candidates again and writes the page
//   node page.mjs                                 writes the page again, after the sounds of the app have changed
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { heard, highpass, level, RATE, read, soft, write } from "./wave.mjs";
import { cut } from "./cut.mjs";
import { CAST, CANDIDATES } from "./cast.mjs";
import { SOUNDS } from "./sounds.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, "../../../../../.claude/newlook/revamp/voices"), APP = "../../../../web/src/world/voice/", from = process.argv[process.argv.indexOf("--from") + 1], LINES = ["Hey! Go on, play with me.", "No, no, stop, stop it!", "I meant to land like that.", "I bought $5 of PEPE. More people came to buy it than to sell it.", "I sold it for less than I paid. That one is on me.", "Nobody caught me. Shall we go again?"], FEEL = ["playful", "tickled, laughing", "out of breath", "warm, to you", "soft, a loss", "mischievous"];
const name = (figure, letter, i) => `candidates/${figure}-${letter.toLowerCase()}-${i + 1}.mp3`;
if (process.argv.includes("--from")) for (const [figure, list] of Object.entries(CANDIDATES)) for (const c of list) {
  const meta = JSON.parse(readFileSync(`${from}/${c.take}/meta.json`, "utf8")), pieces = cut(read(`${from}/${c.take}/sound.mp3`), meta.words); if (pieces.length !== LINES.length) throw new Error(`${figure} ${c.letter}: ${pieces.length} pieces`);
  mkdirSync(join(OUT, "candidates"), { recursive: true }); pieces.forEach((p, i) => { if (p.text !== LINES[i]) throw new Error(`${figure} ${c.letter}: "${p.text}"`); const y = level(highpass(p.sound, 50), -18), a = Math.max(0, Math.round((heard(y) - 0.02) * RATE)); write(soft(y.slice(a)), join(OUT, name(figure, c.letter, i))); });
}
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"), LIST = join(HERE, "../manifest.json"), files = existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")).files : [];
const play = (src, words, more = "") => `<a class="p" href="${src}"${more}>${esc(words)}</a>`, WHO = { robin: "Robin", john: "John", wren: "Wren" };
const table = (figure) => `<section><h2>${WHO[figure]}</h2><p>${esc(CAST[figure].is)}</p><table><thead><tr><th></th>${CANDIDATES[figure].map((c, i) => `<th>${c.letter}${i ? "" : " <b>in the app</b>"}<small>${esc(c.what)}</small></th>`).join("")}</tr></thead><tbody>${LINES.map((l, i) => `<tr><td>${esc(l)}<small>${FEEL[i]}</small></td>${CANDIDATES[figure].map((c) => `<td>${play(name(figure, c.letter, i), "Play")}</td>`).join("")}</tr>`).join("")}</tbody></table><p class="how">To take another one: ${CANDIDATES[figure].slice(1).map((c) => `<code>node web/src/world/voice/make/make.mjs --figure ${figure} --voice ${c.voice}</code> for ${c.letter}`).join(", ")}. It records everything again with that voice.</p></section>`;
const sounds = Object.keys(SOUNDS).map((k) => { const own = Object.keys(WHO).map((f) => files.filter((r) => r.figure === f && r.kind === "sound" && r.key === k)); return own.some((l) => l.length) ? `<tr><td>${esc(SOUNDS[k].is)}</td>${own.map((l) => `<td>${l.map((r, i) => play(APP + r.file, String(i + 1))).join(" ") || "–"}</td>`).join("")}</tr>` : ""; }).join("");
const said = [...new Set(files.filter((r) => r.kind === "line").map((r) => r.says))].map((s) => `<tr><td>${esc(s)}</td>${Object.keys(WHO).map((f) => { const r = files.find((q) => q.figure === f && q.says === s && q.kind === "line"); return `<td>${r ? play(APP + r.file, "Play") : "–"}</td>`; }).join("")}</tr>`).join(""), head = `<thead><tr><th></th>${Object.values(WHO).map((w) => `<th>${w}</th>`).join("")}</tr></thead>`;
const things = files.filter((r) => r.figure === "things").map((r) => `<tr><td>${esc(r.says)}</td><td>${play(APP + r.file, "Play")}</td></tr>`).join("");
writeFileSync(join(OUT, "index.html"), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>The three voices</title><style>
:root{color-scheme:light dark;--ink:#3b2a22;--soft:#7d675a;--page:#fff8ec;--line:#ecdcc6;--on:#e0662f}@media(prefers-color-scheme:dark){:root{--ink:#fbeede;--soft:#bda592;--page:#241a1f;--line:#453540;--on:#ff9a5c}}
body{margin:0 auto;padding:32px 20px 120px;max-width:860px;font:17px/1.5 ui-rounded,system-ui,sans-serif;color:var(--ink);background:var(--page)}h1{font-size:34px;line-height:1.15}h2{margin-top:48px}table{border-collapse:collapse;width:100%}th,td{padding:9px 10px 9px 0;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}small{display:block;color:var(--soft);font-weight:400}th b{color:var(--on);font-size:13px}p{color:var(--soft)}.p{display:inline-block;min-width:30px;padding:3px 13px;border:1.5px solid var(--line);border-radius:99px;color:var(--ink);text-decoration:none;text-align:center}.p:hover{border-color:var(--on)}.p.on{background:var(--on);border-color:var(--on);color:#fff}code{font-size:13px;overflow-wrap:anywhere}.how{font-size:14px}
</style><h1>Three figures, three voices</h1><p>The same six sentences from three candidates each. A plays in the app now. Close your eyes and press through one row: do you know at once who speaks?</p>${Object.keys(WHO).map(table).join("")}
<section><h2>All three after each other</h2><p>${LINES.map((l, i) => play(name("robin", "A", i), l, ` data-then="${name("john", "A", i)} ${name("wren", "A", i)}"`)).join(" ")}</p></section>
<section><h2>Without a word</h2><p>These play in every language. Several of each, so that nobody hears the same one twice running.</p><table>${head}<tbody>${sounds}</tbody></table></section>
${said ? `<section><h2>What they say</h2><p>The sentences that never change, in English.</p><table>${head}<tbody>${said}</tbody></table></section>` : ""}${things ? `<section><h2>Things, and the evening</h2><table><tbody>${things}</tbody></table></section>` : ""}
<script>const a=new Audio();let on=null,rest=[];const go=(src)=>{a.src=src;a.play()};document.addEventListener("click",(e)=>{const p=e.target.closest(".p");if(!p)return;e.preventDefault();const same=p===on&&!a.paused;on?.classList.remove("on");a.pause();rest=[];if(same){on=null;return}on=p;p.classList.add("on");rest=(p.dataset.then||"").split(" ").filter(Boolean);go(p.getAttribute("href"))});a.addEventListener("ended",()=>{if(rest.length)setTimeout(()=>go(rest.shift()),260);else on?.classList.remove("on")})</script></html>
`);
console.log("voices/index.html:", files.length, "sounds of the app,", Object.values(CANDIDATES).flat().length * LINES.length, "sentences of the candidates");
