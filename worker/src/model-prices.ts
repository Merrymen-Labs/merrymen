/**
 * WHAT A QUESTION TO A MODEL COSTS, in dollars for a million tokens in and out.
 *
 * The same list as the Brain's (services/brain/brain/budget.py, which says where
 * the figures are from); model-prices.test.ts compares the two. Where another
 * host asks another price, MERRYMEN_MODEL_PRICES says so: a list with commas of
 * `model=in/out`, or `second:model=in/out` for the host that stands in
 * (model-hosts.ts).
 */
export const MODEL_PRICES: Readonly<Record<string, readonly [tokensIn: number, tokensOut: number]>> = {
  "openai/gpt-oss-120b": [0.33, 0.71],
  "openai/gpt-oss-20b": [0.17, 0.36],
  "qwen/qwen3.8-27b": [0.8, 4],
  "llama-3.3-70b-versatile": [0.59, 0.79],
  "llama-3.1-8b-instant": [0.05, 0.08],
  "moonshotai/kimi-k2-instruct-0905": [1, 3],
  "qwen/qwen3-32b": [0.29, 0.59],
};

/** The operator's own price for `name`, or null: not set, or not a price. */
function setPrice(raw: string | undefined, name: string): readonly [number, number] | null {
  for (const entry of (raw ?? "").split(",")) {
    const at = entry.lastIndexOf("=");
    if (at < 1 || entry.slice(0, at).trim() !== name) continue;
    const m = /^\s*(\d{1,3}(?:\.\d+)?)\/(\d{1,3}(?:\.\d+)?)\s*$/.exec(entry.slice(at + 1));
    if (m) return [Number(m[1]), Number(m[2])];
  }
  return null;
}

/** One answer in micro-dollars. Null when nobody has said what this model costs, or the host not what it used: that is not "nothing". */
export function answerCost(
  host: { provider: string; model: string },
  tokensIn: unknown,
  tokensOut: unknown,
  env: Readonly<Record<string, string | undefined>> = process.env,
): number | null {
  if (typeof tokensIn !== "number" || typeof tokensOut !== "number" || !(tokensIn >= 0) || !(tokensOut >= 0)) return null;
  const set = env.MERRYMEN_MODEL_PRICES;
  const price = setPrice(set, `${host.provider}:${host.model}`) ?? setPrice(set, host.model) ?? MODEL_PRICES[host.model];
  // Dollars for a million tokens are micro-dollars for one.
  return price ? tokensIn * price[0] + tokensOut * price[1] : null;
}
