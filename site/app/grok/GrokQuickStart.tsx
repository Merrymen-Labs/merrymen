"use client";

import { useId, useRef, useState } from "react";
import { Art } from "../../components/world/Art";

const SETUP_PROMPT = "Set up a practice Merryman for me. Check my setup first and reuse anything already prepared. Send me one link to review the setup and sign in Merrymen, then check whether it is running.";

/** The text stays visible and selectable when clipboard access is unavailable. */
function CopyField({ label, value, action }: { label: string; value: string; action: string }) {
  const labelId = useId();
  const valueRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState<"idle" | "copied" | "manual">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied("copied");
    } catch {
      const element = valueRef.current;
      if (element) {
        element.focus();
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(element);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopied("manual");
    }
  }

  return (
    <div className="paste">
      <span id={labelId}>{label}</span>
      <div className="copy">
        <code className="code" ref={valueRef} tabIndex={0} aria-labelledby={labelId}>{value}</code>
        <button className="copy-b" type="button" aria-label={action} onClick={() => void copy()}>
          <Art name={copied === "copied" ? "check" : "copy"} size={24} /><span>{copied === "copied" ? "Copied" : action}</span>
        </button>
      </div>
      <span role="status" aria-live="polite">
        {copied === "copied" ? `${label} copied.` : copied === "manual" ? "Automatic copy is unavailable. The text is selected; copy it or select it manually." : ""}
      </span>
    </div>
  );
}

export function GrokQuickStart({ server }: { server: string }) {
  return (
    <>
      <h2 id="setup">Three steps, then just ask</h2>
      <p>Connect your account once. Come back to the same chat whenever you want to know something.</p>
      <ol className="steps-l">
        <li>
          <h3>Add Merrymen to Grok</h3>
          <p>You do this by hand, once. Open <strong>Plugins → Connectors → New Connector → Custom</strong>. Enter these details, then choose <strong>Add Connector</strong>.</p>
          <CopyField label="Name" value="Merrymen" action="Copy name" />
          <CopyField label="Server URL" value={server} action="Copy address" />
          <p>
            <a href="https://grok.com/connectors" target="_blank" rel="noopener noreferrer">
              Open Grok connectors<span className="sr-only"> (opens in a new tab)</span>
            </a>{" "}
            leads to the settings. Asking the chat to find Merrymen does not install it.
          </p>
        </li>
        <li>
          <h3>Make it yours</h3>
          <p>Sign in to Merrymen with email or X, or create your account. Choose which agent to share with Grok, and what Grok may do.</p>
          <p>Do you want to make one from the chat? Allow <strong>Prepare agent setups and suggest setting changes</strong> on the page that asks you. That only lets it prepare things. You still approve the setup and the limits of the wallet yourself.</p>
        </li>
        <li>
          <h3>Start talking</h3>
          <p>Go back to Grok and send this message. Follow the link it gives you to look at your setup and sign, then ask Grok to check the result. It starts with pretend money.</p>
          <CopyField label="First message" value={SETUP_PROMPT} action="Copy setup prompt" />
          <p>A connection or a draft is only the start. When you ask for the status, you hear whether your agent is running.</p>
        </li>
      </ol>
    </>
  );
}
