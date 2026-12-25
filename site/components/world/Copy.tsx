"use client";
import { useState } from "react";
import { Art } from "./Art";

/** A line to be copied, and the button that does it. The words stay selectable for whoever has no button. */
export function Copy({ text, label = "Copy", children }: { text: string; label?: string; children?: React.ReactNode }) {
  const [done, setDone] = useState(false);
  return <div className="copy"><pre className="code"><code>{children ?? text}</code></pre>
    <button type="button" className="copy-b" onClick={() => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); }, () => { /* not allowed here: the words can still be selected */ }); }}><Art name={done ? "check" : "copy"} size={24} /><span aria-live="polite">{done ? "Copied" : label}</span></button></div>;
}
