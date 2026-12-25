/**
 * THE NAME OF THE LOGIN COOKIE, and nothing else, so that a page may ask whether a request carried one without
 * loading what checks it (lib/auth.ts reaches the nonce store, and a page's render reaches no database).
 *
 * WHETHER IT IS THERE IS NOT WHETHER IT IS GOOD. Only lib/auth.ts can say who somebody is.
 */
export const SESSION_COOKIE = "mm_session";
