/**
 * WHERE A SELF-HOSTED INSTALL SENDS ITS OWNER'S OWN OPERATIONS: the bundler they
 * chose in Settings, else the one in the environment.
 *
 * One definition, because there were two readers and they disagreed. The
 * server-side sweep (/api/recover) read the saved key; the browser's relay
 * (/api/bundler) read only the environment, where nothing in the CLI ever puts
 * it. So an owner who had pasted their key exactly where they were told could
 * withdraw, and could not cancel a permission — which is the step a renewal
 * takes right after stopping the agent.
 *
 * NEVER FOR HOSTED MODE. There the file is nobody's and the key is the house's.
 * Each caller asks isHostedMode() first.
 */
import { readFile } from "node:fs/promises";
import { pimlicoBundlerUrl, type MerrymenSettings } from "@merrymen/core";
import { homePaths } from "@merrymen/home";

/** What this install has saved, or nothing: a missing or broken file reads as no settings, never as an error. */
export async function readInstallSettings(): Promise<MerrymenSettings> {
  try {
    return JSON.parse((await readFile(homePaths.settings(), "utf8")).replace(/^\uFEFF/, "")) as MerrymenSettings;
  } catch {
    return {};
  }
}

/** The effective bundler URL: explicit URL wins, else build Pimlico's from the key. */
export function installBundlerUrl(settings: MerrymenSettings, chainId: number): string | undefined {
  if (settings.bundlerUrl) return settings.bundlerUrl;
  if (settings.bundlerApiKey) return pimlicoBundlerUrl(chainId, settings.bundlerApiKey);
  if (process.env.MERRYMEN_BUNDLER_URL) return process.env.MERRYMEN_BUNDLER_URL;
  if (process.env.MERRYMEN_BUNDLER_API_KEY) return pimlicoBundlerUrl(chainId, process.env.MERRYMEN_BUNDLER_API_KEY);
  return undefined;
}
