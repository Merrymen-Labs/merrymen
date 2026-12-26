import { type GrantPurpose } from "@merrymen/core";
import { walletUrl } from "./wallet-param";

/**
 * AN OWNER'S OWN INSTALL WITH NO BUNDLER CANNOT CANCEL A PERMISSION: the relay
 * answers 503 to every call. A renewal and a restore ask this before they stop
 * anything, as they ask about the fee. Hosted answers `clientSide` and has the
 * house's; an answer that cannot be read refuses nothing.
 */
export async function assertInstallHasBundler(purpose: GrantPurpose = "spot"): Promise<void> {
  let ctx: { clientSide?: unknown; hasBundler?: unknown };
  try {
    const r = await fetch(walletUrl("/api/recover", purpose), { cache: "no-store" });
    if (!r.ok) return;
    ctx = (await r.json()) as typeof ctx;
  } catch {
    return;
  }
  if (ctx?.clientSide !== true && ctx?.hasBundler === false) {
    throw new Error("This install has no bundler: add your Pimlico key in Settings → For experts, then try again. Nothing was stopped or signed.");
  }
}
