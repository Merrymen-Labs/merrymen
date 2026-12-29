/** The one address outside this computer that a rehearsal may read, and it only reads it. */
export const SOURCE = "https://rpc.mainnet.chain.robinhood.com";

/** Throws unless every address is on this computer: a rehearsal that reached the real chain would trade on it. */
export function onlyHere(addresses: Readonly<Record<string, string | undefined>>, source: string = SOURCE): void {
  if (source !== SOURCE) throw new Error(`Refused: the copy is taken from ${SOURCE} and from nowhere else.`);
  for (const [name, address] of Object.entries(addresses)) {
    let url: URL | null = null;
    try { url = new URL(address ?? ""); } catch { /* no address at all */ }
    if (url?.protocol !== "http:" || url.hostname !== "127.0.0.1" || url.username || url.password) {
      throw new Error(`Refused: ${name} is not on 127.0.0.1.`);
    }
  }
}
