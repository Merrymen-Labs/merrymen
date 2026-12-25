import { isHostedMode } from "@merrymen/core";
import { sharedRead } from "./read-discoveries";

let begun = false;
/**
 * WHOEVER LOOKS WHETHER A NEW SERVER RUNS ASKS FOR ITS VERSION OR ITS HEALTH
 * FIRST. The coin list takes about a minute to make and lives in this process,
 * so it is begun there, and the first visitor finds it. Once, only on the hosted
 * app, and nobody waits for it.
 */
export function beginTheList(read: () => Promise<unknown> = sharedRead): void {
  if (begun || !isHostedMode()) return;
  begun = true;
  read().catch(() => {});
}
