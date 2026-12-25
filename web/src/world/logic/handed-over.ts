/**
 * NOBODY ANSWERED THE HAND-OVER: WHAT THE SERVER HOLDS TELLS IT.
 *
 * A signed permission is handed over, and the line can drop after the server took it. That is no refusal, and signing
 * another would end the one that holds. So the server is asked what it has, and only this very permission counts. A
 * refusal in the server's own words is believed as it is, and nobody is asked.
 */
import { sameGrantPermission, type Grant, type GrantHandoff, type GrantPermissionView } from "@/lib/session";
import { ACT_ANSWER_MS, routeAnswer } from "@/terminal/order-follow";

/** How the hand-over says that nobody answered (lib/session.ts, postGrant). handed-over.test.ts holds the two together. */
export const NO_ANSWER = "couldn't reach the server to hand over the grant";

export async function handedOver(signed: Grant, said: GrantHandoff, url = "/api/grants"): Promise<GrantHandoff> {
  if (said.ok || !said.error?.startsWith(NO_ANSWER)) return said;
  const now = await routeAnswer<{ exists?: boolean; grant?: GrantPermissionView }>(url, { cache: "no-store" }, ACT_ANSWER_MS);
  return now?.ok && now.body?.exists === true && sameGrantPermission(now.body.grant, signed) ? { ok: true } : said;
}
