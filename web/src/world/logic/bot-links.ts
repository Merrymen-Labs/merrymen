/**
 * WHERE A BOT IS OPENED, only for a name that can be a bot's. A linked chat needs the bot's address and never another code.
 */
export const openBotHref = (botUsername: string | null): string | null =>
  typeof botUsername === "string" && /^[A-Za-z0-9_]{2,29}bot$/i.test(botUsername) ? `https://t.me/${botUsername}` : null;

/**
 * Carries the code into the chat, so that nobody has to type it. Only to a name that can be a bot's, by the rule above:
 * whoever gets this code controls the agent.
 */
export const linkHref = (botUsername: string | null, code: string): string | null => {
  const bot = openBotHref(botUsername);
  return bot ? `${bot}?start=${code}` : null;
};
