/**
 * Loaded before anything else in the worker, and in main.ts before anything of the product is. Addresses the product
 * has built in go to their stand-in on this computer; no other connection leaves it. The copy of the chain runs
 * without it: Hardhat makes its connections outside Node, and the only address it is given is on this computer. REHEARSE_ROUTES: {"https://host": "http://127.0.0.1:port"}.
 */
import { syncBuiltinESMExports } from "node:module";
import net from "node:net";
import threads from "node:worker_threads";

const routes = JSON.parse(process.env.REHEARSE_ROUTES ?? "{}");
const native = globalThis.fetch, connect = net.Socket.prototype.connect, seen = new Set();
const here = (host) => host === "127.0.0.1" || host === "::1" || host === "localhost";

export const nativeFetch = native;
export function reroute(more) { Object.assign(routes, more); }

globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const to = routes[url.origin];
  if (to) {
    const moved = `${to}${url.pathname}${url.search}`;
    return native(input instanceof Request ? new Request(moved, input) : moved, init);
  }
  if (here(url.hostname)) return native(input, init);
  if (!seen.has(url.hostname)) { seen.add(url.hostname); console.log(`[fence] refused: ${url.hostname}`); }
  return Promise.reject(new TypeError(`fetch failed: ${url.hostname} is outside the rehearsal`));
};

// Whatever ends the rehearsal ends the worker too.
const parent = process.ppid;
setInterval(() => { if (process.ppid !== parent) process.exit(); }, 1_000).unref();

/** Where a socket is told to go, in each of the ways connect() is called: (options), (path) and (port, host). */
const goal = ([first, second]) => {
  const o = Array.isArray(first) ? first[0] : first;
  if (typeof o === "object" && o !== null) return o.host ?? (o.path ? "127.0.0.1" : "localhost");
  if (typeof o === "string" && Number.isNaN(Number(o))) return "127.0.0.1";
  if (typeof o !== "number" && typeof o !== "string") return "an address nobody can read";
  return typeof second === "string" ? second : "localhost";
};
// Whatever does not go through fetch ends here.
net.Socket.prototype.connect = function (...args) {
  const host = goal(args);
  if (here(host) || host === process.env.REHEARSE_SOURCE_HOST) return connect.apply(this, args);
  queueMicrotask(() => this.destroy(new Error(`${host} is outside the rehearsal`)));
  return this;
};
// A thread started from a file loads this one too; one made of a text does not.
const { Worker } = threads;
threads.Worker = class extends Worker {
  constructor(from, options) {
    if (options?.eval) throw new Error("A thread made of a text is outside the rehearsal");
    super(from, options);
  }
};
syncBuiltinESMExports();
