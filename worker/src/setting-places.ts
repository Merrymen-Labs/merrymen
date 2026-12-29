/**
 * WHERE A SETTING STANDS IN THE APP, for a refusal that has to say so.
 *
 * The catalogue (packages/core/src/settings-catalog.ts) knows a place for every
 * setting, and it is one of the sources the phones' apps are built from: the
 * places in it are the ones those apps have. Whoever reads the refusal in
 * Telegram or on the web looks for it in the web app, so its place is put in
 * on the way out.
 *
 * Only a setting that no sentence may change names a place at all (a key, a
 * list, a token's address), so only those stand here. A new one of that kind has
 * to be added: web/src/world/logic/directions.test.ts asks the catalogue for
 * them all, and the page whether the line is there.
 */
import { catalogEntry, type Proposal } from "../../packages/core/src/index";

const AI_KEY = "Settings → My AI → “The key to my AI”";
export const PLACE_IN_THE_APP: Readonly<Record<string, string>> = {
  customTokens: "Settings → What I buy → “A coin by its address”",
  telegramAllowlist: "Settings → Telegram → “Who may command me”",
  telegramBotToken: "Settings → Telegram",
  xPosting: "Settings → Telegram → “Posting on X”",
  anthropicApiKey: AI_KEY,
  groqApiKey: AI_KEY,
  llmApiKey: AI_KEY,
};

/** The same proposal, its refusals naming the places of the web app. */
export function inTheApp(p: Proposal): Proposal {
  return {
    ...p,
    refused: p.refused.map((r) => {
      const theirs = r.key ? catalogEntry(r.key)?.where : undefined, ours = r.key ? PLACE_IN_THE_APP[r.key] : undefined;
      return theirs && ours ? { ...r, reason: r.reason.replace(theirs, () => ours) } : r;
    }),
  };
}
