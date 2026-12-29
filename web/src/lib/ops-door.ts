/**
 * THE OPERATOR'S DOOR: the one check in front of everything under /api/ops.
 *
 * INERT UNLESS MERRYMEN_OPS_TOKEN IS SET. Without it — every self-hosted install, and the hosted web until an operator
 * opts in — such a route answers as one that does not exist: 404, no body. A token shorter than 32 characters counts
 * as unset, because a guessable token on a public origin is worse than none.
 *
 * WITH IT, A BEARER TOKEN OR NOTHING, compared as SHA-256 digests in constant time, so that neither its content nor
 * its length shows in how long the answer takes. No session, no cookie: whoever asks is a script, not an owner.
 * No answer of these routes is ever stored on the way, a refusal included.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export const OPS_NO_STORE = { "cache-control": "no-store" } as const;
const MIN_TOKEN_LENGTH = 32;

const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();

/** Null: come in. Otherwise the answer whoever knocked gets. */
export function opsDoor(req: Request): NextResponse | null {
  const token = (process.env.MERRYMEN_OPS_TOKEN ?? "").trim();
  if (token.length < MIN_TOKEN_LENGTH) return new NextResponse(null, { status: 404, headers: OPS_NO_STORE });
  const m = /^Bearer\s+(\S+)\s*$/.exec(req.headers.get("authorization") ?? "");
  if (m && timingSafeEqual(digest(m[1]!), digest(token))) return null;
  return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: { ...OPS_NO_STORE, "www-authenticate": "Bearer" } });
}
