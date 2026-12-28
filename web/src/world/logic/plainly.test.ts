import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AbiErrorNotFoundError, BaseError, ContractFunctionExecutionError, HttpRequestError, RpcRequestError, TimeoutError, UserRejectedRequestError } from "viem";
import { redact } from "@/lib/recover-client";
import { plainly, UNREACHED } from "./plainly";

const url = "https://rpc.example.org/v1/abc", body = { method: "eth_chainId" };

describe("what the library that talks to the chain throws", () => {
  it("no answer is said as that, without the address it asked or the request", () => {
    for (const e of [new HttpRequestError({ url, body, details: "Failed to fetch" }), new HttpRequestError({ url, body, status: 429, details: "too many" }), new TimeoutError({ url, body })]) {
      assert.match(e.message, /rpc\.example\.org/); assert.equal(plainly(e.message), UNREACHED, e.message);
    }
  });
  it("the same where the text was cut before its end, or put together from its first line and its details", () => {
    const long = new HttpRequestError({ url, body: { method: "eth_call", params: ["0x" + "ab".repeat(400)] }, details: "Failed to fetch" });
    assert.ok(long.message.length > 600); assert.equal(plainly(redact(long)), UNREACHED); assert.equal(plainly(long.message.slice(0, 600)), UNREACHED);
    assert.equal(plainly(redact(new HttpRequestError({ url, body, details: "Failed to fetch" }))), UNREACHED);
  });
  it("a reason is kept: from the first line, or from the details where the first line has none", () => {
    assert.equal(plainly(new RpcRequestError({ url, body, error: { code: -32000, message: "insufficient funds for gas" } }).message), "insufficient funds for gas");
    assert.equal(plainly(new BaseError("The network is busy.", { details: "x" }).message), "The network is busy.");
    const no = plainly(new UserRejectedRequestError(new Error("no")).message); assert.equal(no, "User rejected the request.");
    const own = plainly(new ContractFunctionExecutionError(new BaseError("ERC20: transfer amount exceeds balance"), { abi: [], functionName: "transfer", contractAddress: "0x0000000000000000000000000000000000000001" }).message);
    assert.match(own, /^ERC20: transfer amount exceeds balance/); assert.doesNotMatch(own, /viem|Contract Call|0x0000/);
    assert.doesNotMatch(plainly(new AbiErrorNotFoundError("0x12345678", { docsPath: "/docs/contract/decodeErrorResult" }).message), /viem/);
  });
});

describe("what a browser calls a question that came to nothing", () => {
  it("is one sentence, whichever browser it is", () => { for (const name of ["Failed to fetch", "TypeError: Failed to fetch", "Load failed", "fetch failed", "NetworkError when attempting to fetch resource.", "The network connection was lost."]) assert.equal(plainly(name), UNREACHED, name); });
  it("behind a sentence of ours it takes only its own place", () => {
    assert.equal(plainly("This attempt kept your existing permission unchanged. Failed to fetch"), `This attempt kept your existing permission unchanged. ${UNREACHED}`);
    assert.equal(plainly("The service stop was not confirmed: Load failed. On-chain revocation is being attempted separately."), "The service stop was not confirmed: The network can't be reached just now. On-chain revocation is being attempted separately.");
    assert.equal(plainly(`Nothing was sent. ${new HttpRequestError({ url, body, details: "Failed to fetch" }).message}`), `Nothing was sent. ${UNREACHED}`);
  });
});

it("everything else goes through as it came, an agent's own lines too", () => {
  for (const words of ["", "the pool is asleep.", "Your trading permission is too large to sign safely.", "Here it is:\n\nURL: https://merrymen.dev\nDetails: two of them", "I sold it. The load failed on the way.", "Failed trades: 3"]) assert.equal(plainly(words), words);
});
