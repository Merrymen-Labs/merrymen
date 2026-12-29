/**
 * CANCELLING A PERMISSION ON AN OWNER'S OWN INSTALL, through the real handlers.
 *
 * Renewing stops the agent first and cancels the old permission second. The
 * second half asks for a recovery ticket and then relays one operation, and on
 * a self-hosted dashboard neither could work: the ticket wanted a hosted-only
 * secret nothing sets, and the relay looked for the bundler key only in the
 * environment while Settings had it. These tests start where an owner starts:
 * a home folder with a saved key, and no hosted settings at all.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { decodeFunctionData, encodeErrorResult, getAddress, keccak256, parseAbi, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ENTRYPOINT } from "@merrymen/core";
import { GET as ticketGet, POST as ticketPost } from "../app/api/recover/ticket/route";
import { GET as recoverGet } from "../app/api/recover/route";
import { POST as relayPost } from "../app/api/bundler/[chainId]/route";
import { mintSession } from "./auth";
import { assertInstallHasBundler } from "./bundler-ready";
import { mintTicket, readTicket } from "./recovery-ticket";

const ENTRY = parseAbi(["function getSenderAddress(bytes initCode)", "error SenderAddressResult(address sender)"]);
const owner = privateKeyToAccount(`0x${"11".repeat(32)}`);
/** Kernel's invalidateNonce(uint32): the only thing this relay carries besides a withdrawal. */
const REVOKE = `0x1f1b92e3${"0".repeat(63)}2` as Hex;
const HERE = "http://127.0.0.1:3100";
const SAVED = "saved-in-settings-key";
const KEYS = ["MERRYMEN_HOME", "MERRYMEN_HOSTED", "MERRYMEN_SESSION_SECRET", "MERRYMEN_BUNDLER_API_KEY", "MERRYMEN_BUNDLER_URL", "MERRYMEN_PUBLIC_ORIGIN", "DATABASE_URL"] as const;
const HOLDER = Symbol.for("merrymen.selfHostedRelaySecret");
const held = globalThis as { [HOLDER]?: string };
const before = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
const realFetch = globalThis.fetch;
let home: string;
let sentTo: string[];
let upstream: () => Response;

const save = (settings: object) => writeFileSync(path.join(home, "settings.json"), JSON.stringify(settings));

beforeEach(() => {
  home = mkdtempSync(path.join(tmpdir(), "self-hosted-relay-"));
  for (const k of KEYS) delete process.env[k];
  delete held[HOLDER];
  process.env.MERRYMEN_HOME = home;
  sentTo = [];
  upstream = () => Response.json({ jsonrpc: "2.0", id: 1, result: { acceptedByFixture: true } });
  globalThis.fetch = async (url, init) => {
    const asked = JSON.parse(String(init?.body));
    // The bundler gets one operation; everything else here is the chain being
    // asked which account this owner controls.
    if (!Array.isArray(asked) && asked.method === "eth_estimateUserOperationGas") { sentTo.push(String(url)); return upstream(); }
    const answer = (req: { id: number; method: string; params: { data: Hex }[] }) => {
      if (req.method === "eth_chainId") return { jsonrpc: "2.0", id: req.id, result: "0x1237" };
      try {
        const code = decodeFunctionData({ abi: ENTRY, data: req.params[0]!.data }).args[0];
        return { jsonrpc: "2.0", id: req.id, error: { code: 3, message: "execution reverted", data: encodeErrorResult({ abi: ENTRY, errorName: "SenderAddressResult", args: [getAddress(`0x${keccak256(code).slice(-40)}`)] }) } };
      } catch {
        return { jsonrpc: "2.0", id: req.id, error: { code: 3, message: "no class vault here" } };
      }
    };
    return Response.json(Array.isArray(asked) ? asked.map(answer) : answer(asked));
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of KEYS) { if (before[k] === undefined) delete process.env[k]; else process.env[k] = before[k]; }
  delete held[HOLDER];
  rmSync(home, { recursive: true, force: true });
});

/** What the browser does: ask, sign with the owner key, hand the signature back. */
async function armRelay(at = HERE) {
  const asked = await ticketGet(new Request(`${at}/api/recover/ticket`));
  assert.equal(asked.status, 200);
  const { nonce, message } = (await asked.json()) as { nonce: string; message: string };
  const res = await ticketPost(new Request(`${at}/api/recover/ticket`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ nonce, signature: await owner.signMessage({ message }), chainId: 4663 }),
  }));
  const body = (await res.json()) as { smartAccount?: string; error?: string };
  assert.equal(res.status, 200, body.error);
  return { smartAccount: body.smartAccount!, setCookie: res.headers.get("set-cookie")! };
}
async function cancelPermission(at = HERE) {
  const { smartAccount, setCookie } = await armRelay(at);
  return relayPost(new Request(`${at}/api/bundler/4663`, {
    method: "POST", headers: { "content-type": "application/json", cookie: setCookie.split(";")[0]! },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_estimateUserOperationGas", params: [{
      sender: smartAccount, nonce: "0x0", callData: REVOKE, callGasLimit: "0x0", verificationGasLimit: "0x0",
      preVerificationGas: "0x0", maxFeePerGas: "0x1", maxPriorityFeePerGas: "0x1", signature: "0x",
    }, ENTRYPOINT.v07] }),
  }), { params: Promise.resolve({ chainId: "4663" }) });
}

describe("an owner's own install can finish a renewal", () => {
  it("relays the cancellation with nothing set but the key saved in Settings", async () => {
    save({ bundlerApiKey: SAVED });
    const res = await cancelPermission();
    const text = await res.text();
    assert.equal(res.status, 200, text);
    assert.equal(JSON.parse(text).result.acceptedByFixture, true);
    assert.equal(sentTo.length, 1);
    assert.match(sentTo[0]!, /^https:\/\/api\.pimlico\.io\/v2\/4663\//);
    assert.ok(sentTo[0]!.includes(SAVED), "the saved key is the one used");
    // The page that offers a withdrawal and the relay that cancels agree.
    assert.equal(((await (await recoverGet(new Request(`${HERE}/api/recover`))).json()) as { hasBundler: boolean }).hasBundler, true);
  });

  it("prefers the owner's own bundler address, and never repeats it back", async () => {
    const mine = "https://bundler.example/v3/path-key-1234/4663";
    save({ bundlerUrl: mine, bundlerApiKey: SAVED });
    upstream = () => Response.json({ jsonrpc: "2.0", id: 1, error: { code: -32000, message: `refused at ${mine}` } });
    const text = await (await cancelPermission()).text();
    assert.deepEqual(sentTo, [mine]);
    assert.match(text, /refused at <bundler>/);
    assert.ok(!text.includes("path-key-1234"));
    globalThis.fetch = ((inner) => async (url, init) => {
      if (String(url) === mine) throw new Error(`could not reach ${mine}`);
      return inner(url, init);
    })(globalThis.fetch);
    const down = await cancelPermission();
    assert.equal(down.status, 502);
    assert.ok(!(await down.text()).includes("path-key-1234"));
  });

  it("says where the key goes when there is none, and sends nothing", async () => {
    const res = await cancelPermission();
    assert.equal(res.status, 503);
    assert.match(((await res.json()) as { error: string }).error, /add your Pimlico key in Settings → For experts/);
    assert.equal(sentTo.length, 0);
  });

  it("SAYS SO BEFORE ANYTHING IS STOPPED: a renewal asks this install first", async () => {
    // It was told only at the end: agent stopped, old permission still valid, no way on.
    const answers = (status = 200) => { globalThis.fetch = async (url) => status === 200 ? recoverGet(new Request(`${HERE}${String(url)}`)) : new Response("", { status }); };
    answers();
    for (const wallet of ["spot", "perps"] as const) {
      await assert.rejects(assertInstallHasBundler(wallet), /This install has no bundler: add your Pimlico key in Settings → For experts, then try again\. Nothing was stopped or signed\./);
    }
    save({ bundlerApiKey: SAVED });
    await assertInstallHasBundler();
    save({});
    // No answer is not a no, and the hosted service has its own.
    answers(500);
    await assertInstallHasBundler();
    globalThis.fetch = async () => { throw new Error("offline"); };
    await assertInstallHasBundler();
    process.env.MERRYMEN_HOSTED = "1";
    answers();
    await assertInstallHasBundler();
  });

  it("keeps the ticket on a plain http page of the owner's own machine, and Secure over https", async () => {
    assert.doesNotMatch((await armRelay()).setCookie, /;\s*Secure/i);
    const { setCookie } = await armRelay("https://desk.example");
    assert.match(setCookie, /;\s*Secure/i);
    for (const flag of [/HttpOnly/i, /SameSite=strict/i, /Path=\/api\/bundler/i]) assert.match(setCookie, flag);
  });

  it("makes a secret of its own, which is not a word anyone could guess and does not outlive the process", () => {
    const ticket = mintTicket({ smartAccount: owner.address, chainId: 4663, classVaults: [] });
    assert.ok(readTicket(ticket));
    assert.ok(held[HOLDER]!.length >= 43, "256 bits");
    delete held[HOLDER];
    assert.equal(readTicket(ticket), null, "a ticket from before a restart is signed for again");
  });

  it("still makes no sign-in session without the real secret", () => {
    assert.throws(() => mintSession(owner.address), /MERRYMEN_SESSION_SECRET is not set/);
  });
});

describe("hosted mode is exactly as strict as before", () => {
  it("refuses to sign anything without its secret", async () => {
    process.env.MERRYMEN_HOSTED = "1";
    await assert.rejects(ticketGet(new Request("https://app.example/api/recover/ticket")), /MERRYMEN_SESSION_SECRET is not set/);
    assert.throws(() => mintTicket({ smartAccount: owner.address, chainId: 4663, classVaults: [] }), /MERRYMEN_SESSION_SECRET is not set/);
    assert.equal(held[HOLDER], undefined, "and makes none up");
  });

  it("uses the house's key from the environment and never a settings file or another address", async () => {
    save({ bundlerApiKey: SAVED, bundlerUrl: "https://bundler.example/v3/not-the-house" });
    const { smartAccount, setCookie } = await armRelay();
    const cookie = setCookie.split(";")[0]!;
    // The same ticket, read by a hosted deployment that shares its secret.
    process.env.MERRYMEN_SESSION_SECRET = held[HOLDER]!;
    process.env.MERRYMEN_HOSTED = "1";
    process.env.MERRYMEN_BUNDLER_URL = "https://bundler.example/v3/also-not";
    const ask = () => relayPost(new Request("https://app.example/api/bundler/4663", {
      method: "POST", headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_estimateUserOperationGas", params: [{ sender: smartAccount, nonce: "0x0", callData: REVOKE, signature: "0x" }, ENTRYPOINT.v07] }),
    }), { params: Promise.resolve({ chainId: "4663" }) });
    const none = await ask();
    assert.equal(none.status, 503);
    assert.deepEqual(await none.json(), { error: "this deployment has no bundler configured" });
    assert.equal(sentTo.length, 0);
    process.env.MERRYMEN_BUNDLER_API_KEY = "the-house-key";
    assert.equal((await ask()).status, 200);
    assert.equal(sentTo.length, 1);
    assert.ok(sentTo[0]!.includes("the-house-key") && !sentTo[0]!.includes(SAVED));
  });
});
