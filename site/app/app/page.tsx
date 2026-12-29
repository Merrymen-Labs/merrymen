import type { Metadata } from "next";
import Link from "next/link";
import { IosBetaForm } from "@/components/IosBetaForm";
import { Page } from "@/components/world/Page";
import { Sky } from "@/components/world/Sky";
import { ANDROID, androidOffer } from "@/lib/downloads";

/**
 * /app: merrymen on a phone. Composed at 390px, because most people come here
 * from a post they read on a phone.
 *
 * EVERY CLAIM HERE IS BACKED BY SHIPPED CODE. This page used to describe the
 * Expo demo in mobile/ (a key born on the phone, a seed quiz, signing by thumb):
 * a different app from the one owners use, with made-up numbers. What works on
 * a phone today is the hosted app in the browser, so that is what it says. The
 * Android app from android-native/ appears by itself once lib/downloads.ts has
 * one worth offering.
 */

const GITHUB = "https://github.com/millw14/merrymen";
const HOSTED_APP = "https://app.merrymen.dev";

export const metadata: Metadata = {
  title: "In your pocket: merrymen on your phone",
  description:
    "Open app.merrymen.dev in your phone's browser and sign in with X or email. See what your agent holds, why it traded and which orders were refused, talk to it, stop it, and take your money back out. There is a waiting list for iPhone.",
};

/** A drawn phone with somebody of the camp in it. It shows no numbers: they would be made up. */
function Phone() {
  return (
    <div className="phone" role="img" aria-label="A drawn phone. In it stands an agent in the evening and says: Hello. I bought something. Here is why.">
      <Sky />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <picture><source type="image/avif" srcSet="/world/home-s.avif" /><img className="phone-land" src="/world/home-s.webp" alt="" loading="lazy" decoding="async" /></picture>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <picture><source type="image/avif" srcSet="/world/robin.avif" /><img className="phone-who" src="/world/robin.webp" alt="" loading="lazy" decoding="async" /></picture>
      <p className="bubble" aria-hidden="true">Hello. I bought something.</p>
      <div className="phone-hill" aria-hidden="true">Do you want to know why?</div>
    </div>
  );
}

export default function AppPage() {
  const android = androidOffer();
  return (
    <Page title="In your pocket." who="a52" says="Put me on your home screen." plain>
      <div className="duo">
        <div>
          <p className="lead">
            Open Merrymen in your phone&apos;s browser and sign in with X or email. There is nothing to
            install: your agent runs on our servers, not on your phone.
          </p>
          <div className="ways">
            <a className="board board-l" href={HOSTED_APP}>Open the app</a>
            <a className="look" href="#ios">The iPhone waiting list</a>
          </div>
          <p className="small" style={{ marginTop: 14 }}>Add it to your home screen, and it opens like any other app.</p>
          <h2 style={{ marginTop: 44 }}>What it holds. What it did. Why.</h2>
          <p>
            You see what your agent is worth, what it holds and what it did, each time with the reason,{" "}
            <strong>also the orders that were refused</strong>. An order your limits turned back is part of
            the record.
          </p>
        </div>
        <Phone />
      </div>

      <div className="part">
        <h2>Three things to know first</h2>
        <div className="cards cards-3">
          <div className="card">
            <h3>Your key stays yours</h3>
            <p>
              Signing in with X or email gives you a wallet of your own, kept by Privy. We never see its
              key. We hold only your agent&apos;s key, and that one can trade inside the permission you
              signed but <strong>cannot take money out</strong>.
            </p>
          </div>
          <div className="card">
            <h3>You see the limits, then you sign</h3>
            <p>
              How much per buy, how much a day and how many days it lasts are on the screen before you
              sign. Your account contract checks the size of each buy, what may be traded and the end
              date. Our software counts the rest.
            </p>
          </div>
          <div className="card">
            <h3>Stopping is free</h3>
            <p>
              Stop your agent from your phone whenever you like. There is no network fee, and nothing
              leaves your account.
            </p>
          </div>
        </div>
      </div>

      <div className="duo">
        <div>
          <h2>Take it back out.</h2>
          <p>
            Your money goes to a wallet you choose. That takes <strong>your own signature</strong> and a
            little ETH for the network fee. Your agent cannot do it, and neither can we.
          </p>
        </div>
        <div className="callout">
          <strong>Do you still have the Android demo?</strong> Until December 2026 this page offered an
          Android demo. Every number in it was made up, it never traded, and it has nothing to do with your
          agent. If you made a recovery phrase in it, write the phrase down before you remove it: the demo
          keeps no backup.
        </div>
      </div>

      <div className="duo" id="ios">
        <div>
          <h2>Now, in your browser.</h2>
          <p>
            Android or iPhone: open app.merrymen.dev and sign in. It is the same agent, the same account and
            the same places as on a computer.
          </p>
          <a className="board" href={HOSTED_APP}>Open the app</a>
          {android && (
            <p style={{ marginTop: 14 }}>
              Would you rather have an app? <a href={android.url}>Download for Android</a>, {ANDROID.version},{" "}
              {android.size}, for Android 8 or newer. Remove the old demo first. Anything that needs your
              signature opens the same web pages inside it.
            </p>
          )}
        </div>
        <div>
          <h2>Later, on iPhone.</h2>
          <p>There is no iPhone app yet. You can put your email on the waiting list.</p>
          <IosBetaForm />
        </div>
      </div>
      <p className="small" style={{ marginTop: 44 }}>
        Everything the app talks to is open: <a href={GITHUB}>read the code</a>, or start with the{" "}
        <Link href="/docs">docs</Link>.
      </p>
    </Page>
  );
}
