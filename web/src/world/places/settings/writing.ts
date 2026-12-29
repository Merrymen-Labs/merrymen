"use client";
/** WORDS THAT SOMEBODY IS WRITING. The form compares without blanks at the ends, so a blank just typed would be lost if the field showed the form; it shows what was typed, until the value changes from somewhere else (Undo, another save). */
import { useEffect, useRef, useState } from "react";
import { useTent } from "./form";

export function useWriting(key: string): [string, (text: string) => void] {
  const { f, put } = useTent(), kept = String(f.v[key] ?? ""), [text, setText] = useState(kept), mine = useRef(kept);
  useEffect(() => { if (kept.trim() !== mine.current.trim()) { mine.current = kept; setText(kept); } }, [kept]);
  return [text, (t) => { mine.current = t; setText(t); put(key, t); }];
}
