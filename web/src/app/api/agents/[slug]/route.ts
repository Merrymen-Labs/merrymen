/**
 * AN AGENT'S PUBLIC PAGE, read once for everybody who opens it.
 *
 * It is made of some thirty questions, and a page that is passed around is
 * opened by many people in the same minute. No session is read here and none
 * may be: the owner's own view is ./own.
 *
 * Its dollars are the owner's to publish, so what is kept goes the moment
 * somebody stops (shown-dollars.ts), and no browser or edge may store it.
 */
import { NextResponse } from "next/server";
import { readAgent, readAgentSummary } from "@/lib/read-agent";
import { readTheses } from "@/lib/read-theses";
import { walletNotSupported } from "@/lib/route-guard";
import { sharedAnswers } from "@/lib/shared-answer";
import { sharedJson, unreadJson } from "@/lib/shared-json";
import { onDollarsChange } from "@/lib/shown-dollars";

export const dynamic = "force-dynamic";

const MISSING = { error: "Agent not found" };

async function readPage(key: string): Promise<object> {
  const [view, slug] = key.split("/") as [string, string];
  if (view === "summary" || view === "activity") {
    const summary = await readAgentSummary(slug); // throws when it could not be read
    if (!summary) return MISSING;
    if (view === "summary") return summary;
    return { ...(await readTheses({ agentSlug: slug, limit: 40, figures: false })), figuresIncluded: false };
  }
  const agent = await readAgent(slug);
  if (!agent) {
    // The same null for a name nobody has and for a ledger that did not
    // answer. The summary knows which: it throws for the second.
    if (await readAgentSummary(slug)) throw new Error("the page could not be read");
    return MISSING;
  }
  if (view === "details") return agent;
  const activity = await readTheses({ agentSlug: slug, limit: 40 });
  return { ...agent, theses: activity.theses, thesesRead: activity.source !== "none" };
}

const pages = sharedAnswers<object>({
  read: readPage,
  // A page that says something of itself was not read is given out, and never
  // kept: the next question may find it there.
  ok: (page) => {
    const { source, thesesRead, equityRead } = page as { source?: string; thesesRead?: boolean; equityRead?: boolean };
    return source !== "none" && thesesRead !== false && equityRead !== false;
  },
  freshMs: 5_000,
  staleMs: 30_000,
  keepMs: 10 * 60_000,
  waitMs: 1_900,
  ours: true,
  max: 400,
});
onDollarsChange(pages.forget);

export async function GET(req: Request, {params}:{params:Promise<{slug:string}>}) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const {slug}=await params;
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(slug)) return NextResponse.json({error:"Invalid agent"},{status:400});
  const asked = new URL(req.url).searchParams.get("view");
  const view = asked === "summary" || asked === "activity" || asked === "details" ? asked : "full";
  const got = await pages.get(`${view}/${slug}`);
  if (!got.value) return unreadJson("agent-unread", "This agent could not be read right now.");
  if (got.value === MISSING) return NextResponse.json(MISSING, { status: 404 });
  return sharedJson({ ...got, value: got.value }, "no-store");
}
