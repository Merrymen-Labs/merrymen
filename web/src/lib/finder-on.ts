/** Whether the coin finder works here: the same variable that starts it (docs/hosted-deploy.md). Off, nothing of it is asked and the Market is the one it always was. */
export const finderOn = (): boolean => process.env.MERRYMEN_FINDER?.trim() === "1";
