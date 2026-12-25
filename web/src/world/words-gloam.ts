/**
 * FROM A PRIVATE BALANCE IN GLOAM. Two pages offer it, Money and the one that shows the deposit address to somebody who came
 * from another app, and both say it in these words: what this way hides and what it doesn't, what it costs, and that only what
 * arrives is counted. The phones' own catalogue (lib/messages) says the same.
 */
export const GLOAM = {
  title: "Fund from Gloam (beta)",
  body: "Pay this agent from your private USDG balance in Gloam. With Hide my wallet enabled and its relay available, the payment comes from Gloam's pool and the relay submits it instead of your wallet.",
  public: "Your agent's address, owning wallet, balance and trades remain visible on chain. Deposits into Gloam and payouts to the agent also show their amounts and times, which can still link them. This funding route does not make the agent private.",
  beta: "Gloam is in beta. Review its fees and the USDG your agent will receive before confirming in Gloam. Merrymen credits only the USDG that arrives.",
  steps: "Copy the address, open Gloam, choose Robinhood Chain mainnet and USDG, then paste it into Pay with Hide my wallet on. Check the full recipient address before confirming. Robinhood Chain only: USDG sent on another network does not fund this agent.",
  unchanged: "Your agent's permission, limits and recovery do not change. It arrives as an ordinary deposit, and your balance updates once it is recorded.",
  copy: "Copy agent address",
  copying: "Copying address…",
  copied: "Address copied. Open Gloam, paste it into Pay and check it matches the agent address.",
  copyFailed: "The address was not copied. Select and copy the full address below before opening Gloam. Do not use an older address from your clipboard.",
  open: "Open Gloam",
} as const;
