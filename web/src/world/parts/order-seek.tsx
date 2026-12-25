"use client";
/**
 * WHICH COIN IS MEANT? "Snipe pepe with $5" names a coin nobody has looked up yet. So it is looked up first, and only when
 * the name means one coin that may be bought does it become a question with a yes, about that one coin and its address.
 * Looking up places nothing (app/api/snipe/route.ts).
 */
import { useEffect, useState, type ReactNode } from "react";
import { commandPayload, type ChatCommand } from "@/lib/chat-commands";
import { SLOW_DOWN } from "@/lib/pace-words";
import type { Proposal } from "@/terminal/chat-controller";
import { routeAnswer, SNIPE_LOOKUP_MS } from "@/terminal/order-follow";
import { useOwner } from "../frame/frame";
import { Gold, YesCard } from "../kit";
import { coinHref } from "../logic/place";
import { ownedBy } from "../logic/settings-save";
import { addressOf } from "../logic/shared-name";
import { HOMETALK } from "../places/home/talk/words";
import { useWords } from "../words";
import { PutAway } from "./order-ask";
import { askedName } from "./order-facts";
import { useCardComes } from "./order-lib";

type Found = { is: "looking" } | { is: "lost" } | { is: "fast" } | { is: "many" } | { is: "none" } | { is: "not-mine"; id: string } | { is: "said"; words: string };
type Answer = { outcome?: string; say?: string; error?: string; code?: string; target?: { symbol?: string; address?: string } };

export function Seek({ p, cmd, quiet }: { p: Proposal; cmd: ChatCommand; quiet: boolean }) {
  const say = useWords("talk", HOMETALK), { account, chat } = useOwner(), session = account?.session ?? null, name = askedName(p.args), known = addressOf(name), what = known ? `${known.slice(0, 6)}…${known.slice(-4)}` : name.toUpperCase();
  const [found, set] = useState<Found>({ is: "looking" }), [turn, setTurn] = useState(0), box = useCardComes(say("seeking", { coin: what }), quiet);
  useEffect(() => {
    let on = true; set({ is: "looking" }); const owner = session?.hosted ? session.address : null;
    void routeAnswer<Answer>("/api/snipe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ownedBy(owner, commandPayload(cmd, p.args))) }, SNIPE_LOOKUP_MS).then((r) => {
      if (!on) return; const a = r?.body, id = addressOf(a?.target?.address), symbol = a?.target?.symbol;
      if (!r || !a) set({ is: "lost" }); else if (a.code === SLOW_DOWN) set({ is: "fast" });
      else if (r.ok && a.outcome === "resolved" && id && symbol) chat.setProposal({ id: "buy", args: { symbol, usdgAmount: Number(p.args.usdgAmount), address: id, name: symbol } });
      else if (r.ok && a.outcome === "ambiguous") set({ is: "many" });
      else if (r.ok && a.outcome === "not-found") set({ is: "none" });
      else if (r.ok && a.outcome === "needs-signature" && id) set({ is: "not-mine", id });
      else set(a.say || a.error ? { is: "said", words: (a.say || a.error)! } : { is: "lost" });
    });
    return () => { on = false; };
  }, [turn]); // eslint-disable-line react-hooks/exhaustive-deps
  const market = <Gold small href="/markets">{say("market")}</Gold>;
  const dead: ReactNode = found.is === "looking" ? say("seekWait") : found.is === "lost" || found.is === "fast" ? <>{say(found.is === "fast" ? "seekFast" : "seekLost")} <Gold small onPress={() => setTurn(turn + 1)}>{say(found.is === "fast" ? "askAgain" : "tryNow")}</Gold></>
    : found.is === "many" ? <>{say("shared")} {say.with("sharedOpen", { market })}</> : found.is === "none" ? say.with("seekNone", { market })
    : found.is === "not-mine" ? <>{say("seekNotMine")} <Gold small href={coinHref(found.id)}>{say("openCoin")}</Gold></> : found.words;
  return <div ref={box} className="t-card"><YesCard title={say("seeking", { coin: what })} lines={[]} yes={say("yes")} no={say("no")} onYes={() => {}} onNo={() => chat.setProposal(null)} dead={<>{dead} <PutAway /></>} /></div>;
}
