/**
 * WHERE THIS OWNER'S APP IS, for every sentence of the worker that gives an address.
 *
 * An override wins (a self-hoster behind a domain). Hosted children get
 * MERRYMEN_HOSTED from the orchestrator, so they can tell; everybody else runs
 * the app on their own machine. It imports nothing but that question, because the
 * hold process may say an address too and must not pull in the ledger.
 */
import { isHostedMode } from "../../packages/core/src/index";

export function appBase(): string {
  const override = process.env.MERRYMEN_DASHBOARD_URL?.trim();
  if (override) return override.replace(/\/+$/, "");
  return isHostedMode() ? "https://app.merrymen.dev" : "http://localhost:3100";
}

/** A whole address: `appLink("/grant#permission-security")`. */
export const appLink = (path: string): string => `${appBase()}${path}`;
