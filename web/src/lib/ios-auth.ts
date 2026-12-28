/**
 * Where a sign-in with X from inside the iPhone app comes back. The phone hands this address only to the app that our
 * website names (phone/ios/README.md). A scheme of the app's own would not do: any app on the phone may claim one.
 */
export const IOS_AUTH_URL = "https://app.merrymen.dev/auth/ios";

/** Privy is told to come back there only by a build of the iPhone app that says it can take the return; everywhere else it comes back to where it was asked. */
export function iosAuthReturnUrl(origin: string, userAgent: string): string | undefined {
  return origin === "https://app.merrymen.dev" && /(?:^|\s)MerrymenShell\/1 \(ios; [\d.]+; return\)/.test(userAgent) ? IOS_AUTH_URL : undefined;
}
