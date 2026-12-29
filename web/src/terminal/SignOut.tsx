/**
 * THE SIGN-OUT BUTTON, DRAWN. It has to end both sessions, Privy's first: the
 * order and why are in world/logic/useSignOut.ts.
 *
 * TWO COMPONENTS, NOT A CONDITIONAL HOOK. `Providers` renders NO PrivyProvider
 * when Privy is disabled for a deployment, so `usePrivy()` would throw there.
 * The branch is on a build-time flag and each component calls its hooks
 * unconditionally.
 */
"use client";

import { privyEnabled } from "@/lib/privy-client";
import { useSignOutServerOnly, useSignOutWithPrivy } from "@/world/logic/useSignOut";

interface SignOutProps {
  after: () => void;
  className?: string;
  label?: string;
  disabled?: boolean;
  onStart?: () => void;
  /** Account switching requires complete logout: report failure instead of calling after. */
  onError?: (message: string) => void;
}

function Button({
  onClick,
  busy,
  className,
  label = "Sign out",
  disabled = false,
}: {
  onClick: () => void;
  busy: boolean;
  className?: string;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button className={className} onClick={onClick} disabled={busy || disabled}>
      {busy ? "Signing out…" : label}
    </button>
  );
}

function SignOutWithPrivy({ after, className, label, disabled, onStart, onError }: SignOutProps) {
  const { busy, signOut } = useSignOutWithPrivy({ after, onStart, onError });
  return (
    <Button
      className={className}
      label={label}
      disabled={disabled}
      busy={busy}
      onClick={signOut}
    />
  );
}

function SignOutServerOnly({ after, className, label, disabled, onStart, onError }: SignOutProps) {
  const { busy, signOut } = useSignOutServerOnly({ after, onStart, onError });
  return (
    <Button
      className={className}
      label={label}
      disabled={disabled}
      busy={busy}
      onClick={signOut}
    />
  );
}

export function SignOut(props: SignOutProps) {
  return privyEnabled() ? (
    <SignOutWithPrivy {...props} />
  ) : (
    <SignOutServerOnly {...props} />
  );
}
