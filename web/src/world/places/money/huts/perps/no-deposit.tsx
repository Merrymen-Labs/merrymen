"use client";
/** ADDING MONEY TO PERPS: there is nothing to add. The same page wherever it is asked, also where Perps is not offered. */
import { useId } from "react";
import { useOwner } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { Face, Gold, Plate, Say, Why } from "../../../../kit";
import { INK } from "../../../../kit/hand";
import { useMyLook } from "../../../../logic/looks";
import { useWords } from "../../../../words";
import { Golds } from "../drawn";
import { PERPS_BACK } from "../words";

/** Money that nobody would take for real: drawn with a crayon, and the agent is on it. */
function Bill({ slug, look }: { slug: string | null; look?: unknown }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return <div className="hut-bill" aria-hidden="true"><svg viewBox="0 0 250 132" width="250" height="132" focusable="false">
    <defs><clipPath id={id}><path d="M9 13C70 5 178 6 241 10C247 44 246 88 242 118C176 126 74 126 10 121C4 88 4 46 9 13Z" /></clipPath></defs>
    <path d="M9 13C70 5 178 6 241 10C247 44 246 88 242 118C176 126 74 126 10 121C4 88 4 46 9 13Z" transform="translate(3 6)" fill={INK} opacity={0.35} />
    <path d="M9 13C70 5 178 6 241 10C247 44 246 88 242 118C176 126 74 126 10 121C4 88 4 46 9 13Z" fill="#bfe3a0" stroke={INK} strokeWidth={3.6} strokeLinejoin="round" />
    <g clipPath={`url(#${id})`} fill="none" stroke="#6aa336" strokeWidth={3} strokeLinecap="round"><path d="M21 24C84 17 168 18 229 22C233 46 232 84 229 108C168 114 82 114 22 110C17 84 17 48 21 24Z" /><path d="M32 96C52 82 60 104 78 92M172 40C190 28 200 50 218 38M176 97C188 89 200 103 216 94M34 41C48 30 58 50 74 38" opacity={0.8} /></g>
    <path d="M125 26C152 26 163 45 163 66C163 90 148 106 125 106C101 106 87 89 87 66C87 44 99 26 125 26Z" fill="#eaf7d9" stroke={INK} strokeWidth={3} />
  </svg><span className="hut-bill-f"><Face slug={slug} look={look} size={74} /></span></div>;
}

export function NoDeposit() {
  const say = useWords("perps-back", PERPS_BACK), o = useOwner(), mine = useMyLook(o.mineSlug ?? null, o.account?.session.address ?? null);
  return <OnHill key="no-deposit" label={say("noDeposit")} title={say("noDepositShort")} className="hut">
    <Bill slug={o.mineSlug ?? null} look={mine.look ?? undefined} />
    <Say>{say("noDeposit")}</Say><Why>{say("noDepositWhy")}</Why>
    <div className="hut-boards"><Plate href={o.modeOffered ? "/perps" : "/money"}>{say(o.modeOffered ? "noDepositBack" : "back")}</Plate></div>
    <Golds quiet><Gold small href="/withdraw?wallet=perps">{say("out")}</Gold></Golds>
  </OnHill>;
}
