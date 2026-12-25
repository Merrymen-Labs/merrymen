"use client";
/** What became of a bow that keeps one thing by itself, when it did not go well. The ribbon is not there for it: nothing waits. */
import { useTent } from "../form";
export function Alone() { const { bad } = useTent(); return bad.length ? <p className="s-means s-guard" role="alert">{bad.join(" ")}</p> : null; }
