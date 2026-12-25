/** WHAT WENT WRONG, as somebody can read it. Under its first line a wallet's library writes the request, its details and its own version: those are for us. Whoever said no is told how to go on, and never that nothing was signed, because the first of two signatures may be given already. */
const SAID_NO = /\buser (?:rejected|denied|exited|cancell?ed)\b/i;
export const readable = (error: string, saidNo: string): string => (SAID_NO.test(error) ? saidNo : error.trim().split(/\r?\n/, 1)[0]!.trim());
