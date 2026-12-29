"use client";
/** THE LINE UNDER AN ACT THAT IS SHOWN ONCE MORE: forwards, backwards, and as slowly as the finger goes. Let go, and it plays on from there. */
import { useEffect, useRef } from "react";
import { useFrame } from "../../frame/frame";

/** As long as a buy or a sale; the engine counts its moments the same way. */
const WHOLE_MS = 9000, PARTS = 1000;

export function Wind({ label }: { label: string }) {
  const { world } = useFrame(), el = useRef<HTMLInputElement>(null), held = useRef(false), from = useRef(0);
  useEffect(() => { from.current = performance.now(); return world.each(() => { if (!held.current && el.current) el.current.value = String(Math.round(((performance.now() - from.current) / WHOLE_MS) * PARTS)); }); }, [world]);
  const wind = () => { held.current = true; world.scrub(Number(el.current!.value) / PARTS); };
  const go = () => { if (!held.current) return; held.current = false; from.current = performance.now() - (Number(el.current!.value) / PARTS) * WHOLE_MS; world.scrub(-1); };
  return <input ref={el} data-wind="" className="home-wind" type="range" min={0} max={PARTS} step={5} defaultValue={0} aria-label={label} onInput={wind} onPointerUp={go} onPointerCancel={go} onKeyUp={go} onBlur={go} />;
}
