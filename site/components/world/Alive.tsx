"use client";
/**
 * SOMEBODY WHO BREATHES, over any ground. The film holds the colours in its upper half and the shape in its lower half;
 * a very small program lays the one into the other, so one file is enough for every browser and the evening shows through.
 * Until it plays, and wherever it may not (less movement, saved data, no graphics), the drawn picture stands there: it is
 * the first picture of the same film, so nothing jumps.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

const VERTEX = "attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FRAGMENT = "precision mediump float;uniform sampler2D t;uniform float e;varying vec2 u;void main(){float y=clamp(u.y,e,1.-e);vec3 c=texture2D(t,vec2(u.x,y*.5)).rgb;float a=clamp((texture2D(t,vec2(u.x,.5+y*.5)).g-.05)/.9,0.,1.);gl_FragColor=vec4(min(c,vec3(a)),a);}";

export function Alive({ film, w, h, className, style, children }: { /** Without its ending: `.av1.mp4` and `.mp4` lie beside each other. */ film: string; w: number; h: number; className?: string; style?: CSSProperties; /** The picture that stands there first. */ children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null), video = useRef<HTMLVideoElement>(null), [on, setOn] = useState(false);
  useEffect(() => {
    const c = canvas.current, v = video.current, saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData, less = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!c || !v || saves || less.matches) return; v.muted = true; // without this a phone would wait for a touch
    const gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }); if (!gl) return;
    const part = (kind: number, text: string) => { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); return s; }, program = gl.createProgram()!;
    gl.attachShader(program, part(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, part(gl.FRAGMENT_SHADER, FRAGMENT)); gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); const at = gl.getAttribLocation(program, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, x); gl.uniform1f(gl.getUniformLocation(program, "e"), 1 / h);
    let off = false, seen = true, raf = 0, was = -1, shown = false; const has = typeof (v as { requestVideoFrameCallback?: unknown }).requestVideoFrameCallback === "function";
    const paint = () => { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (!shown) { shown = true; setOn(true); } } catch { off = true; setOn(false); } };
    const next = () => { if (off || !seen) return; if (has) v.requestVideoFrameCallback(() => { if (off) return; paint(); next(); }); else raf = requestAnimationFrame(() => { if (v.readyState >= 2 && v.currentTime !== was) { was = v.currentTime; paint(); } next(); }); };
    const held = () => document.documentElement.hasAttribute("data-stopped"), go = () => { if (off || !seen || held()) return; v.play().then(next, () => { /* a phone that saves its battery keeps the picture */ }); };
    const lost = (e: Event) => { e.preventDefault(); off = true; setOn(false); }, stop = () => { if (held()) v.pause(); else go(); };
    const look = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; if (seen) go(); else { cancelAnimationFrame(raf); v.pause(); } });
    // The words and the picture come first. The film is only asked for when the page has nothing else to do.
    const start = () => { if (off) return; if (v.childElementCount) { look.observe(c); return; } for (const [end, type] of [[".av1.mp4", 'video/mp4; codecs="av01.0.05M.08"'], [".mp4", 'video/mp4; codecs="avc1.640028"']] as const) { const s = document.createElement("source"); s.src = film + end; s.type = type; v.append(s); } v.load(); look.observe(c); };
    const soon = () => { if ("requestIdleCallback" in window) window.requestIdleCallback(start, { timeout: 1500 }); else setTimeout(start, 200); };
    if (document.readyState === "complete") soon(); else window.addEventListener("load", soon, { once: true });
    c.addEventListener("webglcontextlost", lost); window.addEventListener("merrymen:stop", stop);
    return () => { off = true; cancelAnimationFrame(raf); look.disconnect(); v.pause(); window.removeEventListener("load", soon); window.removeEventListener("merrymen:stop", stop); c.removeEventListener("webglcontextlost", lost); };
  }, [film, h]);
  return <div className={`alive ${className ?? ""}`} data-on={on || undefined} style={style} aria-hidden="true">{children}<video ref={video} muted loop playsInline preload="none" tabIndex={-1} disablePictureInPicture /><canvas ref={canvas} width={w} height={h} /></div>;
}
