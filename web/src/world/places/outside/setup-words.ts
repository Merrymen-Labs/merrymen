/** WHAT THE SETUP SAYS IN MORE THAN ONE PLACE: each way of trading, how long a permission lasts, and an assistant's own figures. */
import { usd } from "@/lib/format";
import { INITIAL_CAPS, type Create } from "../../logic/useCreate";

/** One for every strategy that `STRATEGIES` offers (logic/useCreate.ts). */
export const WAYS: Record<string, { name: string; does: string; example: string }> = {
  "trencher": { name: "Trencher", does: "Find verified memecoin pools, with Brain reviews and automatic exits.", example: "For example, assess an active memecoin pool, buy within your limits, and monitor it for an exit. No token addresses to add." },
  "steady-basket": { name: "Steady basket", does: "Buy a little of your selected stocks on a schedule.", example: "For example, buy small amounts of your selected stocks over time instead of buying everything at once." },
  "weekend-gap": { name: "Weekend gap", does: "Buy selected tokenised stocks while their underlying market is closed, then sell when it reopens.", example: "For example, enter a selected stock after its underlying market closes and exit when its price feed becomes fresh again, within your limits." },
  "even-keel": { name: "Even keel", does: "Keep the stocks in your basket evenly weighted.", example: "For example, if one stock grows to dominate your basket, adjust positions toward your target weights." },
  "dip-hunter": { name: "Dip hunter", does: "Look for pullbacks in the stocks you follow.", example: "For example, wait for a pullback that matches the strategy before considering an entry." },
  "llm-strategist": { name: "Strategist", does: "Assess the market with AI and follow its reasoning.", example: "For example, assess current market information, explain a proposed move, and check it against your limits." },
};
/** How long it runs, and that renewing it is the owner's to do. */
export const RENEWAL = `Lasts ${INITIAL_CAPS.expiryDays} days, then you renew it`;
export const STATUS_PROMPT = "Check my Merryman's setup and current worker status, then show me what I can manage here.";
export const RISK_LABELS: Record<string, string> = { strategistStopLossBps: "Stop loss", takeProfitBps: "Take profit", buyPerTickUsdg: "Amount per buy", llmMaxActionUsdg: "Maximum AI trade", slippageBps: "Slippage" };
/** One prepared strategy setting as the owner reads it: a share, or dollars. */
export const riskFigure = (key: string, value: number) => (key.endsWith("Bps") ? `${value / 100}%` : usd(value));

/** The words of the last bow. What an assistant prepared is approved with it, and practice is never called live. */
export function createLabel({ busy, paper, reviewedSetup }: Pick<Create, "busy" | "paper" | "reviewedSetup">, assistant: boolean): string {
  if (busy) return "Creating your agent…";
  if (reviewedSetup?.setup?.status === "awaiting_approval") return paper ? "Approve and create practice agent" : "Approve and create live agent";
  return assistant ? (paper ? "Create practice agent" : "Create live agent") : "Create agent";
}
