/** What the phone writes under its own question for a face or a code, at most 120 letters, and what the page says when the answer was no. */
export const KNOWN = {
  out: "Money leaves your account.",
  permission: "You sign a new permission.",
  key: "Your key is about to be shown.",
  no: "Your phone didn't say that it was you, so nothing was done.",
} as const;
