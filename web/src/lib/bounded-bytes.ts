/**
 * A request's body as bytes, or "too-big" the moment it is more than `limit`.
 *
 * The bytes sibling of worker/src/bounded-read.ts, for a body that is not text.
 * The length the sender declares can save the work; the count kept while
 * reading is what decides, because a sender may declare nothing, or a lie.
 */
export async function readBoundedBytes(
  req: Pick<Request, "headers" | "body">,
  limit: number,
): Promise<Uint8Array<ArrayBuffer> | "too-big"> {
  if (Number(req.headers.get("content-length")) > limit) return "too-big";
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return "too-big";
    }
    parts.push(value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.byteLength;
  }
  return whole;
}
