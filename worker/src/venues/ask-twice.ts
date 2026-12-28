/**
 * "I WAS NOT ANSWERED" IS NOT "THERE IS NO WAY".
 *
 * A route is found with some twenty questions, and a busy node leaves some of
 * them unanswered. Those are asked once more, and only those, after the pause
 * the endpoint asked for. What is still unheard then is said, and never
 * mistaken for a pool that does not exist.
 */
import type { PublicClient } from "viem";
import { backoffMs, chainAnswered, classifyRpcError, underneath } from "../rpc-error";
import { readFirst } from "../rpc-meter";

/** An endpoint that wants to be left alone for longer than this is not asked again now: other trades wait behind this one. */
const LONGEST_PAUSE_MS = 5_000;
/** Not in the same instant, also when nobody asked for a pause. */
const PAUSE_MS = 500;
/** What has a way already waits this long at most for a better one, the pause included: a sale would be held up by a node that hangs. */
const ENOUGH_MS = 2_000;

type Question = { address?: string; functionName?: string; args?: unknown };

/**
 * Runs `round`, and once more when something was not heard. The second time
 * every question that was answered is answered from memory, a "no" as well.
 * `enough`: what the first round brought would do, so the second one is short.
 */
export async function askTwice<T>(
  client: PublicClient,
  round: (client: PublicClient) => Promise<T>,
  enough: (first: T) => boolean = () => false,
): Promise<{ rounds: T[]; unheard: unknown[] }> {
  const answers = new Map<string, Promise<unknown>>();
  let unheard: unknown[] = [], over: Promise<never> | null = null;
  const once = (ask: "simulateContract" | "readContract") => (q: Question) => {
    const key = JSON.stringify([q.address, q.functionName, q.args], (_, v) => (typeof v === "bigint" ? `${v}n` : v));
    const known = answers.get(key);
    if (known) return known;
    const asking = (client[ask] as (q: Question) => Promise<unknown>)(q), answer = over ? Promise.race([asking, over]) : asking;
    answers.set(key, answer);
    answer.catch((e) => {
      if (chainAnswered(e)) return;
      answers.delete(key);
      unheard.push(e);
    });
    return answer;
  };
  const listening = { simulateContract: once("simulateContract"), readContract: once("readContract") } as unknown as PublicClient;

  const rounds = [await round(listening)];
  const asked = Math.max(0, ...unheard.map((e) => classifyRpcError(underneath(e)).retryAfterMs ?? 0));
  const short = enough(rounds[0]!);
  if (unheard.length > 0 && asked <= (short ? ENOUGH_MS / 2 : LONGEST_PAUSE_MS)) {
    unheard = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (short) {
      over = new Promise((_, no) => { timer = setTimeout(() => no(new Error("not heard in time")), ENOUGH_MS); });
      over.catch(() => {}); // it may be over before anybody waits for it
    }
    await new Promise((r) => setTimeout(r, Math.max(asked, PAUSE_MS) + backoffMs(0)));
    rounds.push(await readFirst(() => round(listening)));
    clearTimeout(timer);
  }
  return { rounds, unheard };
}
