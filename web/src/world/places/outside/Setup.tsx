"use client";
/**
 * MAKING AN AGENT ON A PAGE OUTSIDE THE APP: one that an assistant prepared, or one for an app that wants to talk to an
 * agent nobody has yet. All of its thinking is `useCreate`; here it is only drawn. What is being asked right now stands in
 * the sky, so the page around it is told (`onSky`) and nothing is said twice.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { isWallTooWide } from "@merrymen/core";
import type { Grant } from "@/lib/session";
import { PRIVY_BETA, type AccountState } from "@/terminal/HostedControls";
import { Mist, Note } from "../../kit/paper";
import { Aside, Plate } from "../../kit/plate";
import { Stones } from "../../kit/stones";
import { useCreate, type Create } from "../../logic/useCreate";
import { useWords } from "../../words";
import { faultWords, statusWords } from "../first/readable";
import { FIRST } from "../first/words";
import type { Who } from "./pictures";
import { SignIn } from "./SignIn";
import { Again, Prepared, Signing, useHandOver } from "./setup-parts";
import { Agent, Backup, Connected, Limits, Market, Quick } from "./setup-steps";
import { createLabel } from "./setup-words";

/** What stands above the hill just now. Null: whatever the page itself is called. */
export type Sky = { title: string; who: Who } | null;

function skyOf(c: Create, assistant: boolean): Sky {
  switch (c.phase) {
    case "failed": return null;
    case "signed-out": return { title: assistant ? "One quick sign-in." : "Meet your merryman.", who: "wave" };
    case "declined": return { title: "Setup declined.", who: "wave" };
    case "exists": return { title: "Your agent is already set up.", who: "thumb" };
    case "resume": return { title: "Resume your saved wallet.", who: "holdout" };
    case "no-signer": return { title: "Use a protected signing wallet.", who: "holdout" };
    case "check-failed": return { title: "Couldn’t check your saved wallet.", who: "palms" };
    case "invalid": return { title: "Review your setup again.", who: "palms" };
    case "loading": case "checking": return null;
  }
  switch (c.step) {
    case "quick": return { title: "Meet your merryman.", who: "wave" };
    case "agent": return { title: "Meet your next agent.", who: "wave" };
    case "market": return { title: "What should it trade?", who: "holdout" };
    case "limits": return { title: assistant ? "Your limits. Your call." : "A little freedom. Clear limits.", who: "holdout" };
    case "backup": return { title: "Your agent has a home.", who: "holdout" };
    case "fund": return c.armed ? { title: assistant ? "Wallet connected." : "Ready when you are.", who: "thumb" } : { title: "One last connection.", who: "palms" };
  }
}

export function Setup({ account, accountFailed = false, retrying = false, assistantProposalId, onRefresh, onSignedIn, onBack, onDone, onFund, onSky }: {
  account: AccountState | null; accountFailed?: boolean; retrying?: boolean; assistantProposalId?: string;
  onRefresh: () => void; onSignedIn: () => void; onBack: () => void; onDone: () => void; onFund: (grant: Grant) => void; onSky?: (sky: Sky) => void;
}) {
  const c = useCreate({ account, accountFailed, assistantProposalId, onRefresh, onBack, onDone }), assistant = !!assistantProposalId, { phase, step, busy, error, status, grant, blockedReview: blocked } = c;
  const sky = skyOf(c, assistant), title = sky?.title ?? null, who = sky?.who ?? null;
  useLayoutEffect(() => { onSky?.(title && who ? { title, who } : null); }, [title, who]); // eslint-disable-line react-hooks/exhaustive-deps
  // Real money is what an agent is for, so that is what stands there. Practice is one tap away, and nothing is real before
  // the owner has ticked it, signed it and put money of their own in.
  const began = useRef<string | null>(null), asked = c.reviewedSetup?.setup ? c.reviewedSetup.id : "own", { setPaper } = c;
  useEffect(() => { if (step !== "limits" || began.current === asked) return; began.current = asked; setPaper(false); }, [step, asked, setPaper]);
  // Declining and making are both "busy". Only what will be signed goes through the hoops.
  const [makes, setMakes] = useState(false), [born, setBorn] = useState(false), made = (go: () => void) => () => { setMakes(true); setBorn(true); go(); };
  useHandOver(born && c.armed, account?.session.hosted ? account.session.address : null);

  const first = useWords("first", FIRST), told = error && faultWords(first, error), failed = told ? <Note tone="warn">{told}{isWallTooWide(told) && <> <a href="/settings#token">Review custom tokens</a></>}</Note> : null, again = <Again retrying={retrying} onRetry={onRefresh} />;
  const review = blocked?.kind === "review" ? <><Prepared setup={blocked.setup} /><div className="o-acts"><Plate small busy={busy} onPress={() => void c.declineSetup()}>{busy ? "Declining setup…" : "Decline setup"}</Plate></div>{failed}</>
    : blocked?.kind === "error" ? <Note tone="warn">{faultWords(first, blocked.fault)}</Note> : blocked ? <Mist>Loading your assistant&apos;s setup…</Mist> : null;

  if (phase === "failed") return <><p role="status">{retrying ? "Trying to load your account again…" : assistant ? "We couldn't load your account. Try again before signing." : <>We couldn&apos;t load your account. It will retry on its own.</>}</p><div className="o-acts">{again}</div></>;
  if (phase === "loading") return <Mist>Loading your account</Mist>;
  if (phase === "signed-out") return <><p>{assistant ? "Sign in with the same account you connected to your assistant. Your chosen name and strategy will be waiting here." : "Sign in with email or X. Then you name it, dress it and set its limits."}</p><SignIn onDone={onSignedIn} /></>;
  if (phase === "declined") return <><p>No wallet was created and no settings changed. Return to your chat if you want a different setup.</p><p><a href="/connect/apps">Connected apps</a></p></>;
  if (phase === "exists") return <><p>{assistant ? "You can return to your chat to check its current status and manage it. No new wallet is needed." : "Open your agent to view its portfolio, or manage its wallet on this device."}</p>
    <div className="o-acts">{assistant ? <Plate href="/agent">Open your agent</Plate> : <Plate onPress={onDone}>Open agent</Plate>}<Aside href="/grant">Manage existing wallet</Aside></div>{review}</>;
  if (phase === "resume") return <><p>This account already has a wallet. Open the Permission page to finish any pending revocation and review its next permission before trading resumes.</p><div className="o-acts"><Plate href="/grant#resign">Resume wallet setup</Plate></div>{review}</>;
  if (phase === "no-signer") return <><p>A new agent for real money needs a wallet that Privy keeps for you, so that its key never lies in this browser.</p>
    {PRIVY_BETA ? <><p>Sign in with X or email, then wait for your signing wallet to become ready.</p><SignIn onDone={onSignedIn} /><div className="o-acts">{again}</div></> : <p>Whoever runs this copy of Merrymen has not switched on the sign-in that makes such a wallet, so no new agent can be made here yet.</p>}
    <p><a href="/grant">Manage an existing wallet</a></p></>;
  if (phase === "checking") return <><Mist>{c.reading === "saved-wallet" ? "Checking your saved wallet" : c.reading === "setup" ? "Loading your setup" : "Loading your assistant's setup"}</Mist>{review}</>;
  if (phase === "check-failed") return <><p>Restore access to browser storage and reload before creating or replacing a permission.</p><p><a href="/grant#resign">Open the Permission page</a></p><div className="o-acts">{again}</div>{review}</>;
  if (phase === "invalid") return <><Note tone="warn">{c.reviewedSetup?.fault ? faultWords(first, c.reviewedSetup.fault) : "This setup link is invalid. Return to your assistant for a new setup."}</Note><p>{assistant ? "Return to the same chat and ask your assistant for a fresh setup link." : <a href="/create">Start a new setup</a>}</p></>;

  const called = (stage: string) => (stage === "fund" ? "Connected" : assistant && stage === "limits" ? "Review & sign" : stage[0]!.toUpperCase() + stage.slice(1)), at = { c, assistant, made };
  return <>
    {step !== "quick" && <Stones label="Setup progress" at={c.steps[c.index] ?? null} items={c.steps.map((stage, i) => ({ id: stage, label: called(stage), state: i < c.index ? "done" as const : "missing" as const }))} />}
    {busy && makes ? <Signing c={c} title={step === "quick" ? "Setting up your merryman…" : grant ? "One last connection." : createLabel(c, assistant)} /> : <>
      {c.reviewedSetup?.setup && !grant && <Prepared setup={c.reviewedSetup.setup} guide />}
      {step === "quick" ? <Quick {...at} /> : step === "agent" ? <Agent {...at} /> : step === "market" ? <Market {...at} />
        : step === "limits" ? <Limits {...at} retrying={retrying} onRefresh={onRefresh} onSignedIn={onSignedIn} />
        : step === "backup" && grant ? <Backup {...at} /> : step === "fund" && grant ? <Connected {...at} onFund={() => onFund(grant)} /> : null}
      {status && <p role="status" className="o-quiet">{statusWords(first, status)}</p>}{failed}
    </>}
  </>;
}
