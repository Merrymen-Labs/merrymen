import { isHostedMode } from "@merrymen/core";
import { cookies, headers } from "next/headers";

import { Providers } from "@/terminal/Providers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, normalizeLocale } from "@/lib/locale";
import { finderOn } from "@/lib/finder-on";
import { perpsOffered } from "@/lib/perps-enabled";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { solanaEnabled } from "@/lib/solana-enabled";
import { Named } from "@/world/frame/named";
import { WorldApp } from "@/world/WorldApp";
import { tongueOf } from "@/world/tongues";

// The whole app mounts here and nowhere else, so this is the one place a
// provider has to sit for every place in it to be inside it. Still a SERVER
// component — it imports a client module and passes a client element as
// children, which does not make this file client code.

/**
 * WHY THIS ROUTE GROUP IS RENDERED PER REQUEST, AND WHAT THAT BOUGHT.
 *
 * Reading a cookie here is the first request-time read in the app, and it costs
 * these nineteen routes their static rendering. That is a real cost and it was
 * taken deliberately, because the alternative is worse for the person this work
 * is for.
 *
 * COPY IS NOT A FIGURE. `format.ts` may read `html[lang]` from the DOM because
 * every figure is null at SSR, so what the server renders is an em dash in any
 * language. Text has no such property: it renders on the first paint with no
 * data behind it. A server that guessed English while the reader had chosen
 * Spanish would hand React two different sentences for the same node, and React
 * would resolve that by replacing the text the reader is already looking at.
 *
 * This cookie read supplies the language, and the one book of words that belongs
 * to it. The root layout now
 * also reads the request's CSP nonce, so all rendered documents are dynamic.
 * The render reaches no database — `mounted.test.ts` proves that by walking
 * the import graph — so the cost is CPU, not a round trip.
 *
 * The `<html lang>` attribute is NOT set from here. It is still written by the
 * inline script in the root layout, before the first paint, so the font stacks
 * resolve without this route group having to be involved.
 *
 * THE FIRST PICTURE IS FINISHED HERE. Two more things of the request are read, because without them the first seconds
 * would be a picture that is thrown away. What kind of machine asks (`seen`) decides whether the page is laid out for a
 * phone or a wide window; the first script measures and corrects it. And where many people have an agent, a request
 * without a login cookie comes from nobody (`stranger`): the page says at once what this is, instead of "one moment".
 * It is only a first answer: the same read as before asks who is signed in, and what it says is what counts.
 */
export default async function AppLayout() {
  const jar = await cookies();
  const locale = normalizeLocale(jar.get(LOCALE_COOKIE)?.value) ?? DEFAULT_LOCALE;
  const from = await headers(), phone = from.get("sec-ch-ua-mobile") === "?1" || /Android|iPhone|iPod|Mobile/i.test(from.get("user-agent") ?? "");
  const seen = phone ? "phone" : "wide", stranger = isHostedMode() && !jar.has(SESSION_COOKIE);
  return (
    <>
      <Named nonce={from.get("x-nonce") ?? undefined} stranger={stranger} light={from.get("save-data") === "on"} />
      <Providers locale={locale} solana={solanaEnabled()}>
        <WorldApp solana={solanaEnabled()} perps={perpsOffered()} finder={finderOn()} tongue={await tongueOf(locale)} seen={seen} stranger={stranger} />
      </Providers>
    </>
  );
}
