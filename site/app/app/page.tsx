import type { Metadata } from "next";
import Link from "next/link";
import { IosBetaForm } from "@/components/IosBetaForm";
import { Icon } from "@/components/Icon";
import { ANDROID, androidOffer } from "@/lib/downloads";

/**
 * /app — merrymen on a phone. Mobile-first BY DESIGN: most visitors arrive from
 * a Telegram post on a phone, so the layout is composed at 390px and the
 * desktop view is the adaptation, not the other way round.
 *
 * EVERY CLAIM HERE IS BACKED BY SHIPPED CODE. This page used to describe the
 * Expo demo in mobile/ (a key born on the phone, a seed quiz, signing by thumb):
 * a different app from the one owners use, with made-up numbers. What works on
 * a phone today is the hosted app in the browser, so that is what it says. The
 * Android app from android-native/ appears by itself once lib/downloads.ts has
 * one worth offering.
 *
 * The art is generated (Higgsfield, outlaw-noir brief) and lives in
 * public/app/. Decorative only — alt text tells the truth, and the page reads
 * fine with images off.
 */

const GITHUB = "https://github.com/millw14/merrymen";
const HOSTED_APP = "https://app.merrymen.dev";

export const metadata: Metadata = {
  title: "The band, in your pocket — merrymen on your phone",
  description:
    "Open app.merrymen.dev in your phone's browser and sign in with X or email. See what your agent holds, why it traded and which orders were refused, talk to it, stop it, and take your money back out. iOS waiting list open.",
};

export default function AppPage() {
  const android = androidOffer();
  return (
    <section className="apppage">
      {/* ── hero: the archer, the phone as the lantern ── */}
      <header className="app-hero">
        <div className="app-hero-art" aria-hidden="true" />
        <div className="app-hero-veil" aria-hidden="true" />
        <div className="wrap app-hero-inner">
          <div className="tag" data-reveal="fade"><span className="n">—</span> on your phone</div>
          <h1 data-reveal="mask">
            The band,<br />in your pocket.
          </h1>
          <p className="app-lede" data-reveal="up">
            Open merrymen in your phone&apos;s browser and sign in with X or email.{" "}
            <strong>Nothing to install.</strong> Your agent runs on our servers, not on your phone.
          </p>
          <div className="app-hero-cta" data-reveal="up">
            <a className="btn btn-primary has-box" href={HOSTED_APP}>
              <Icon name="arrow" size={15} /> Open the app
            </a>
            <a className="btn btn-ghost" href="#ios">
              iOS waiting list
            </a>
          </div>
          <p className="app-hero-fine" data-reveal="fade">
            Add it to your home screen and it opens like any other app.
          </p>
        </div>
      </header>

      {/* ── the phone itself: an illustration, and labelled as one ── */}
      <div className="wrap app-phone-section">
        <div className="app-phone-copy">
          <div className="tag" data-reveal="fade"><span className="n">01</span> the camp, at a glance</div>
          <h2 data-reveal="mask">What it holds. What it did. Why.</h2>
          <p data-reveal="up">
            What your agent is worth, what it holds and what it did, with the reason for each —{" "}
            <strong>including the orders that were refused</strong>. An order your limits turned back
            is part of the record, not something to hide.
          </p>
          <p className="app-hero-fine" data-reveal="fade">The phone is an illustration, with made-up numbers.</p>
        </div>
        <div className="app-phone-stage" data-reveal="up">
          <div className="app-phone" role="img" aria-label="An illustration with made-up numbers: an agent's balance, its positions and its recent decisions, two of them refused">
            <div className="app-phone-notch" aria-hidden="true" />
            <div className="app-screen">
              <div className="scr-row scr-top">
                <span className="scr-name">🏹 Will Scarlet</span>
                <span className="scr-dot" />
              </div>
              <div className="scr-equity">
                <span className="scr-big">1,247.82</span>
                <span className="scr-unit">USDG</span>
              </div>
              <div className="scr-delta">▲ +12.40 today</div>
              <svg className="scr-spark" viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="sparkfill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--lime)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="var(--lime)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M0,46 L20,44 L40,47 L60,40 L80,42 L100,35 L120,38 L140,30 L160,33 L180,26 L200,29 L220,22 L240,25 L260,18 L280,21 L300,14 L300,64 L0,64 Z" fill="url(#sparkfill)" />
                <path d="M0,46 L20,44 L40,47 L60,40 L80,42 L100,35 L120,38 L140,30 L160,33 L180,26 L200,29 L220,22 L240,25 L260,18 L280,21 L300,14" fill="none" stroke="var(--lime)" strokeWidth="2" strokeLinejoin="round" />
              </svg>
              <div className="scr-split">
                <div><span className="scr-label">cash</span><span className="scr-val">402.10</span></div>
                <div><span className="scr-label">vault</span><span className="scr-val">610.00</span></div>
                <div><span className="scr-label">positions</span><span className="scr-val">235.72</span></div>
              </div>
              <div className="scr-list">
                <div className="scr-li"><span>QQQ</span><span className="scr-ok">landed · buy 16.60</span></div>
                <div className="scr-li"><span>WIF</span><span className="scr-ok">landed · buy 25.00</span></div>
                {/*
                  REFUSALS READ AS WORDS HERE BECAUSE THEY DO IN THE PRODUCT.
                  These rows used to show the raw rule slugs — `no-exit`,
                  `daily-cap` — which is exactly what a beta owner pasted back
                  to us asking what it meant. The terminal now renders
                  `rejectRuleLabel(rule)` (web/src/terminal/live.ts), so a mock
                  showing slugs advertises a product that no longer exists.

                  Shortened from the real labels in worker/src/thesis-policy.ts,
                  which is the authority — this page is a standalone Vercel app
                  with no workspace dependency, so it cannot import them. Keep
                  them faithful by hand, or drop the row.
                */}
                <div className="scr-li"><span>PEPE</span><span className="scr-no">refused · permission cannot sell it</span></div>
                <div className="scr-li"><span>QQQ</span><span className="scr-ok">vault · park 50.00</span></div>
                <div className="scr-li scr-fade"><span>TSLA</span><span className="scr-no">refused · past today&apos;s spending cap</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── the three truths ── */}
      <div className="wrap app-truths">
        <div className="tag" data-reveal="fade"><span className="n">02</span> what makes it different</div>
        <h2 data-reveal="mask">Paranoid where it counts.</h2>
        <div className="app-truth-grid">
          <article className="app-truth" data-reveal="up">
            <h3>Your key stays yours</h3>
            <p>
              Signing in with X or email gives you a wallet of your own, kept by Privy. We never see
              its key. We hold only your agent&apos;s key, and that one can trade inside the
              permission you signed but <strong>cannot withdraw</strong>.
            </p>
          </article>
          <article className="app-truth" data-reveal="up">
            <h3>You see the limits, then you sign</h3>
            <p>
              How much per buy, how much a day, how many trades and the day it ends are on the screen
              before you sign. Your account contract checks the size of each buy, what may be traded
              and the end date. Our software counts the rest.
            </p>
          </article>
          <article className="app-truth" data-reveal="up">
            <h3>Stopping is free</h3>
            <p>
              Stop your agent from your phone whenever you like. There is no network fee, and nothing
              leaves your account.
            </p>
          </article>
        </div>
      </div>

      {/* ── the campfire: sweep home ── */}
      <div className="app-camp">
        <div className="app-camp-art" aria-hidden="true" />
        <div className="app-camp-veil" aria-hidden="true" />
        <div className="wrap app-camp-inner">
          <div className="tag" data-reveal="fade"><span className="n">03</span> the way home</div>
          <h2 data-reveal="mask">Take it back out.</h2>
          <p data-reveal="up">
            Withdraw sends your money to a wallet you choose. It takes <strong>your own
            signature</strong> and a little ETH for the network fee. Your agent cannot do it, and
            neither can we.
          </p>
        </div>
      </div>

      {/* ── the honesty strip ── */}
      <div className="wrap app-honest" data-reveal="up">
        <div className="app-honest-card">
          <h3>Still have the Android demo?</h3>
          <p>
            Until December 2026 this page offered an Android demo. Every number in it was made up, it
            never traded, and it has nothing to do with your agent. If you made a recovery phrase in
            it, write the phrase down before you remove it: the demo keeps no backup.
          </p>
        </div>
      </div>

      {/* ── get it ── */}
      <div className="wrap app-get" id="ios">
        <div className="tag" data-reveal="fade"><span className="n">04</span> ride with us</div>
        <h2 data-reveal="mask">Get it on your phone.</h2>
        <div className="app-get-grid">
          <div className="app-get-card" data-reveal="up">
            <h3>In your browser — now</h3>
            <p>
              Android or iPhone: open app.merrymen.dev and sign in. It is the same agent, the same
              account and the same screens as on a computer.
            </p>
            <a className="btn btn-primary has-box" href={HOSTED_APP}>
              <Icon name="arrow" size={15} /> Open the app
            </a>
            {android && (
              <p>
                Prefer an app? <a className="link" href={android.url}>Download for Android</a> ·{" "}
                {ANDROID.version} · {android.size}, for Android 8 or newer. Remove the old demo first.
                Anything that needs your signature opens the same web screens inside it.
              </p>
            )}
          </div>
          <div className="app-get-card" data-reveal="up">
            <h3>iOS — the waiting list</h3>
            <p>
              No build yet, and we won&apos;t pretend otherwise. You can join the waiting list.
            </p>
            <IosBetaForm />
          </div>
        </div>
        <p className="app-get-foot" data-reveal="fade">
          Everything the app talks to is open — <a className="link" href={GITHUB}>read the code</a>,
          or start with the <Link className="link" href="/docs">docs</Link>.
        </p>
      </div>
    </section>
  );
}
