"use client";
/**
 * /home#start: STARTING AGAIN, from the sign-in to the last hoop. What was begun here stays here until it is known how it
 * ended, however often the account is read meanwhile. An agent that is not stopped is said to be just that, and nothing is
 * signed for it; so whoever comes back here afterwards is led home.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { privyEnabled } from "@/lib/privy-client";
import { useFrame, useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { useNow } from "../../frame/now";
import { useQuiet } from "../../frame/show";
import { Plate, Say, Trouble, Why } from "../../kit";
import type { Kind } from "../../logic/sentence";
import { START } from "../../logic/stop-words";
import { useStartAgain, type StartAgainPhase } from "../../logic/useStartAgain";
import { useWords } from "../../words";
import { useWalletComing } from "../first/signed-in";
import { FIRST } from "../first/words";
import { useStay } from "../money/huts/stay";
import { SignIn } from "../money/sign-in";
import { Out, Permission, Reading, Renew, Unread } from "./start";
import { Deal } from "./start-deal";
import { Hand } from "./start-hand";
import { HOME } from "./words";

export type Stands = "reading" | "unreached" | "nobody" | "runs" | "check" | "unread" | "renew" | "connect" | "deal" | "hand";
/** What this page shows. `kind` is Home's own sentence, so both always say the same about the same agent. */
export function standsOf({ phase, kind, entering, coming }: { phase: StartAgainPhase; kind: Kind; /** In the middle of signing in. */ entering: boolean; /** The wallet of the sign-in may still be on its way. */ coming: boolean }): Stands {
  // What was begun here comes before everything the account says meanwhile.
  if (phase === "signing" || phase === "signed" || phase === "not-stored") return "hand";
  // The boards somebody has pressed stay, also when the wallet is here before the sign-in is through.
  if (entering) return "connect";
  switch (kind) {
    case "stopped": return phase === "number" ? "deal" : phase === "renew" || phase === "unread" ? phase : phase === "connect" && !coming ? "connect" : "reading";
    case "unreached": return "unreached"; case "visitor": return "nobody"; case "check": return "check";
    // A stop on its way: the next look at the account says how it ended.
    case "reading": case "stopping": return "reading";
    default: return "runs";
  }
}

export default function StartPage() {
  const o = useOwner(), { s } = useNow(), { calm, back } = useFrame(), say = useWords("home", HOME), start = useWords("start", START), it = useStartAgain({ account: o.account, accountFailed: o.accountFailed, refreshAccount: o.refreshAccount });
  const [entering, setEntering] = useState(false), coming = useComing(it.phase === "connect" && !entering), stands = standsOf({ phase: it.phase, kind: s.kind, entering, coming });
  useStay(it.phase === "signing", start("wait")); useQuiet(stands === "connect" || stands === "deal" || stands === "hand", "starting again");
  const box = useOpened(stands, calm), home = <div className="fi-one"><Plate href="/home">{start("home")}</Plate></div>;

  const what = (): ReactNode => {
    switch (stands) {
      case "reading": return <Reading />;
      case "unreached": return <Trouble onRetry={o.refreshAccount}>{say("unreached")}</Trouble>;
      case "nobody": return <><Say size="m">{start("nobody")}</Say>{home}</>;
      case "runs": return <><Say size="m">{start("runs")}</Say>{home}</>;
      case "check": return <><Say size="m">{say("check")}</Say><Why>{say("checkWhy")}</Why>{home}</>;
      case "unread": return <Unread it={it} />;
      case "renew": return <Renew it={it} />;
      case "connect": return <Connect onBusy={setEntering} onDone={o.invalidateOwnerView} />;
      case "deal": return <Deal it={it} onNot={back} />;
      case "hand": return <Hand it={it} home={home} />;
    }
  };
  return <OnHill label={start("bow")} top="rest" className="fi"><div className="fi-front fi-mid home-begin" data-stands={stands} ref={box} tabIndex={-1}>{what()}</div></OnHill>;
}

/** The sign-in itself, and not a way to another page. */
function Connect({ onBusy, onDone }: { onBusy: (on: boolean) => void; onDone: () => void }) {
  const start = useWords("start", START), first = useWords("first", FIRST);
  if (!privyEnabled()) return <><Say size="m">{start("noSignIn")}</Say><p className="home-row"><Out /><Permission /></p></>;
  return <><Say size="m">{start("connect")}</Say><p className="fi-text">{first("cWhyBack")}</p><SignIn onBusy={onBusy} onDone={onDone} /><p className="home-row"><Out /></p></>;
}

/** How long the wallet that comes with a sign-in may take after the page has opened: once the sign-in service is there, and in any case. */
const SOON_MS = 4_000, LATE_MS = 12_000;
/** Until then nobody is asked to connect who has only just opened the page. */
function useComing(on: boolean): boolean {
  const coming = useWalletComing(), [over, setOver] = useState(!privyEnabled());
  useEffect(() => { if (!on || !privyEnabled()) return; setOver(false); const t = setTimeout(() => setOver(true), coming ? LATE_MS : SOON_MS); return () => clearTimeout(t); }, [on, coming]);
  return on && !over;
}

/** The hill first takes the height of what stands on it now; before that nobody can say where anything lies. */
const SETTLES_MS = 90;
/** What comes next is read from its beginning, also by whoever listens to it; and whoever comes back from signing with nothing signed comes to the reason. What only finished reading takes nobody along. */
function useOpened(stands: Stands, calm: boolean) {
  const box = useRef<HTMLDivElement>(null), was = useRef(stands);
  useEffect(() => {
    if (was.current === stands) return; const before = was.current, el = box.current; was.current = stands; if (!el || before === "reading" || stands === "reading") return;
    el.focus({ preventScroll: true });
    const t = setTimeout(() => {
      const hill = el.closest<HTMLElement>(".fhill"), why = before === "hand" ? el.querySelector<HTMLElement>('[role="alert"]') : null; if (!hill) return;
      let y = 0; if (why) for (let e: Element | null = why; e instanceof HTMLElement && e !== hill; e = e.offsetParent) y += e.offsetTop;
      hill.scrollTo({ top: why ? Math.max(0, y - (hill.clientHeight - why.offsetHeight) / 2) : 0, behavior: calm ? "auto" : "smooth" });
    }, SETTLES_MS);
    return () => clearTimeout(t);
  }, [stands, calm]);
  return box;
}
