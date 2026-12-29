/**
 * WHAT MERRYMEN.DEV OFFERS TO INSTALL: one record, read by every page.
 *
 * Two pages used to carry their own version numbers and links, and both kept
 * offering old builds for months after newer ones, or fixes to them, existed.
 *
 * A build is offered only if it is safe to put money behind. The permission an
 * agent trades with is frozen in the owner's signature: updating the app later
 * does not repair a loose one, the owner has to sign again. So an old installer
 * is not a slightly worse new one, and a warning beside its button is no fix.
 *
 * TO OFFER A NEW BUILD: publish the file first, then change its entry here, all
 * of it together. Link the exact file, never the releases page or "latest":
 * this link is right or it is broken, and a broken link is the failure you want,
 * not a quiet download of something else. No page may name a version or a
 * release file itself (site/app/downloads.test.ts).
 */
const RELEASES = "https://github.com/millw14/merrymen/releases/download";

/**
 * The first version whose wallet permission carries the fixes of 18 and 30
 * August 2026 (48614bb97, c6e9a7ffe). Before it, a stolen agent key could move
 * the shares and coins an agent held out of the account.
 */
export const TIGHTER_PERMISSION_SINCE = "0.21.0";

/**
 * The first Android version whose Stop button works. The server refuses a stop
 * that does not say what it is for (web/src/app/api/grants/route.ts), and 0.4.1
 * does not say it: the owner presses Stop and the agent keeps trading.
 */
export const FIRST_ANDROID_THAT_STOPS = "0.5.0";

/**
 * On npm, which is also what both one-line installers fetch.
 *
 * "Create and fund a wallet" in app/docs/page.tsx describes today's code, which
 * starts on mainnet and needs a signed-in owner for a new real-money wallet
 * (web/src/lib/session.ts), and beside it what 0.20.0 does: it starts on testnet
 * and makes a wallet with nothing to connect. What it says of the older version
 * stands there only while npmWarning() below has something to say, so it goes by
 * itself when this moves on.
 */
export const NPM = { version: "0.20.0", released: "2 August 2026" };

/** The Windows desktop app. `carries` is the merrymen version packed inside it. */
export const WINDOWS = { version: "0.1.7", carries: "0.19.1", size: "147 MB" };

/**
 * The Android app from android-native/. Never the Expo project in mobile/: that
 * is a demo with made-up numbers (android-native/RELEASING.md).
 */
export const ANDROID = { version: "0.4.1", size: "2.4 MB" };

export interface Offer {
  version: string;
  size: string;
  url: string;
}

/** Is version `a` older than `b`? Plain x.y.z numbers, which is all these are. */
export function older(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  }
  return false;
}

/** The Windows installer to offer, or null while the only one is too old. */
export function windowsOffer(build = WINDOWS): Offer | null {
  if (older(build.carries, TIGHTER_PERMISSION_SINCE)) return null;
  return {
    version: build.version,
    size: build.size,
    url: `${RELEASES}/desktop-v${build.version}/merrymen.Setup.${build.version}.exe`,
  };
}

/** The Android app to offer, or null while the only one cannot stop an agent. */
export function androidOffer(build = ANDROID): Offer | null {
  if (older(build.version, FIRST_ANDROID_THAT_STOPS)) return null;
  return {
    version: build.version,
    size: build.size,
    url: `${RELEASES}/android-v${build.version}/merrymen-${build.version}.apk`,
  };
}

/** What to say beside the install command, or null once npm has the tighter permission. */
export function npmWarning(build = NPM): string | null {
  if (!older(build.version, TIGHTER_PERMISSION_SINCE)) return null;
  return `It installs version ${build.version}, from ${build.released}. Use it to practise, and don't put money in a wallet you sign with it: its permission is looser than today's.`;
}
