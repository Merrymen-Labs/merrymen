import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { afterEach, before, beforeEach, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import React, { act } from "react";
import { bindingMessage, buildCallPermissions, firstEnableEnvelope, wallShape, wallSignable, type GrantCaps, type StoredGrant } from "@merrymen/core";
import type { MintOptions, SavedWallet } from "@/lib/session";
import { JSDOM } from "jsdom";
import { privateKeyToAccount } from "viem/accounts";
import type { LocalAccount } from "viem";
import type { PrivyOwner } from "./usePrivyOwner";
import { needsPermissionReplacement } from "@/lib/permission-replacement";
import { loadRecoveryGrants } from "@/lib/saved-grant-binding";
let deferred: typeof import("./test-dom").deferred;
let json: typeof import("./test-dom").json;
let testDom: typeof import("./test-dom").testDom;

const address = `0x${"1".repeat(40)}` as const;
const grant = {
  smartAccount: address,
  owner: address,
  sessionKeyAddress: `0x${"2".repeat(40)}`,
  demoOwnerPrivateKey: `0x${"3".repeat(64)}`,
  chainId: 4663,
  caps: { perTradeUsdg: 50, dailyUsdg: 500, expiryDays: 14, maxDrawdownPct: 5, maxOpsPerDay: 48 },
  grantedAt: Math.floor(Date.now() / 1000),
  expiresAt: Math.floor(Date.now() / 1000) + 14 * 86_400,
  grantTokens: [],
  grantFeatures: [],
} as unknown as StoredGrant;
const fixtureAddress = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
const trencherFactory = fixtureAddress(600);
let renew: (options: MintOptions) => Promise<unknown>;
let preflight: (owner: LocalAccount, options: MintOptions) => Promise<void>;
let preflightCalls = 0;
type RevocationWallet = { ownerKey?: string; smartAccount: string; chainId: number };
let revoke: (wallet: RevocationWallet) => Promise<unknown>;
let revokeWallets: RevocationWallet[] = [];
let fundingCheck: (wallet: RevocationWallet) => Promise<void>;
let fundingChecks: RevocationWallet[] = [];
let restoredKeys: unknown[] = [];
let previewOwner: (key: string, chainId: number) => Promise<{ smartAccount: string; owner: string }>;
let stop: (expectedTenant?: string | null) => Promise<void>;
let stopCalls = 0;
let replacementStops: Array<{ wallet: string; tenant?: string | null; account: string; session?: string }> = [];
let snapshotWallets: string[] = [];
let localSnapshot: { current?: unknown; archived?: readonly unknown[] } = {};
let snapshot: (wallet: string) => typeof localSnapshot;
let destructiveStops = 0;
let revokeCalls = 0;
let mintCalls = 0;
let activeGrant = grant;
let storedGrantAvailable = true;
let privyOwner: PrivyOwner | null = null;
let Wallet: typeof import("./screens/Wallet").default;
const logic = createRequire(import.meta.url);
type SpotGrant = typeof import("../world/logic/useSpotGrant")["useSpotGrant"];
let useSpotGrant: SpotGrant;
let ui: ReturnType<typeof testDom>;
let savedWallets: SavedWallet[] = [];
/** The server's answer to GET /api/grants?wallet=perps, which a restore asks before anything else (restore-perps-owner.ts): no Perps wallet unless a test says otherwise. */
let perpsAnswer: () => Response;
/** And to GET /api/recover, on an owner's own install: whether it has a bundler (bundler-ready.ts). */
let recoverAnswer: () => Response;
/** What the chain says an account holds. It throws when it says nothing (world/logic/read-funding.ts). */
let readBalances: (account: string, chainId: number) => Promise<{ gasWei: bigint; usdgUnits: bigint; usdg: number }>;
let hosted = false;
const originalFetch = globalThis.fetch;

before(async () => {
  // Load React DOM while a browser exists so real text-input events work.
  const boot = new JSDOM("<!doctype html><p></p>");
  Object.assign(globalThis, { window: boot.window, document: boot.window.document });
  ({ deferred, json, testDom } = await import("./test-dom"));
  Reflect.deleteProperty(globalThis, "window");
  Reflect.deleteProperty(globalThis, "document");
  boot.window.close();
  // Load the actual screen and its click handler. Only wallet/RPC boundaries
  // are replaced: this test must not sign a permission or contact a chain.
  const walletPath = fileURLToPath(new URL("./screens/Wallet.tsx", import.meta.url));
  // The screen draws; what it knows and does lives in its hooks. The same
  // boundaries are replaced wherever one of these three asks for them.
  const walletFiles = [walletPath, ...["useSpotGrant.ts", "useSavedWalletRow.ts"]
    .map(file => fileURLToPath(new URL(`../world/logic/${file}`, import.meta.url)))];
  const loader = Module as unknown as { _load: (id: string, parent: { filename?: string }, isMain: boolean) => unknown };
  const load = loader._load;
  const intercepted = mock.method(loader, "_load", function (this: typeof loader, id: string, parent: { filename?: string }, isMain: boolean) {
    if (parent?.filename && walletFiles.includes(parent.filename)) {
      if (id === "next/link") return ({ children, ...props }: React.ComponentProps<"a">) => React.createElement("a", props, children);
      if (id === "@/terminal/usePrivyOwner") return { usePrivyOwner: () => privyOwner };
      if (id === "@/lib/trencher-permission") return { TRENCHER_FACTORY: trencherFactory };
      if (id === "@/lib/verified-adapter") return { verifiedAdapter: async () => undefined };
      if (id === "@/lib/revoke-client") return {
        revokeFromBrowser: async (wallet: RevocationWallet) => { revokeCalls++; revokeWallets.push(wallet); return revoke(wallet); },
        assertRevocationFunded: async (wallet: RevocationWallet) => { fundingChecks.push(wallet); return fundingCheck(wallet); },
      };
      if (id === "@/lib/stop-agent") return {
        deleteAgent: (expectedTenant?: string | null) => { stopCalls++; destructiveStops++; return stop(expectedTenant); },
        stopAgentForReplacement: (wallet: string, tenant: string | null | undefined, account: string, session?: string) => {
          stopCalls++; replacementStops.push({ wallet, tenant, account, session }); return stop(tenant);
        },
      };
      if (id === "./read-funding") return { readBalances: (account: string, chainId: number) => readBalances(account, chainId) };
      if (id === "@/lib/session") return {
        FAUCET_URL: "https://faucet.testnet.chain.robinhood.com",
        loadGrant: () => storedGrantAvailable ? activeGrant : null,
        clearGrant: () => { storedGrantAvailable = false; },
        localGrantsSnapshot: (wallet: string) => snapshot(wallet),
        listSavedWallets: () => savedWallets,
        isPrivyOwned: (g: StoredGrant | null) => g?.binding?.version === "privy-did-owner-v1",
        previewOwnerAccount: (key: string, chainId: number) => previewOwner(key, chainId),
        preflightAgentGrant: (owner: LocalAccount, options: MintOptions) => { preflightCalls++; return preflight(owner, options); },
        createPrivyOwnedWallet: (_owner: unknown, _did: unknown, options: Parameters<typeof renew>[0]) => { mintCalls++; return renew(options); },
        restoreAgentWallet: (key: unknown, options: Parameters<typeof renew>[0]) => { mintCalls++; restoredKeys.push(key); return renew(options); },
      };
    }
    return load.call(this, id, parent, isMain);
  });
  try {
    Wallet = logic(walletPath).default;
    ({ useSpotGrant } = logic("../world/logic/useSpotGrant") as { useSpotGrant: SpotGrant });
  } finally {
    intercepted.mock.restore();
  }
});

beforeEach(() => {
  ui = testDom();
  savedWallets = [];
  perpsAnswer = () => json({ exists: false });
  recoverAnswer = () => json({ hasStoredKey: true, hasBundler: true });
  readBalances = async () => ({ gasWei: 1n, usdgUnits: 71_580_000n, usdg: 71.58 });
  hosted = false;
  activeGrant = grant;
  storedGrantAvailable = true;
  privyOwner = null;
  revokeCalls = 0;
  revokeWallets = [];
  fundingChecks = [];
  fundingCheck = async () => {};
  restoredKeys = [];
  mintCalls = 0;
  preflightCalls = 0;
  stopCalls = 0;
  replacementStops = [];
  snapshotWallets = [];
  localSnapshot = { current: { smartAccount: address }, archived: [] };
  snapshot = wallet => { snapshotWallets.push(wallet); return localSnapshot; };
  destructiveStops = 0;
  revoke = async () => ({ transactionHash: `0x${"4".repeat(64)}`, validNonceFrom: 9 });
  previewOwner = async () => ({ smartAccount: address, owner: address });
  stop = async () => {};
  preflight = async () => {};
  renew = async () => { throw new Error("Unexpected signing request"); };
  Object.defineProperty(ui.dom.window.HTMLElement.prototype, "scrollIntoView", { configurable: true, value() {} });
  localStorage.setItem("merrymen.grant.backedup.v1", "1");
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path === "/api/grants") return json({ exists: true, ...(hosted && { tenant: activeGrant.owner }), grant: activeGrant, gasSponsored: true });
    if (path === "/api/grants?wallet=perps") return perpsAnswer();
    if (path === "/api/recover") return recoverAnswer();
    if (path === "/api/auth/session") return json(hosted ? { hosted: true, address: activeGrant.owner } : { hosted: false, address: null });
    if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
    throw new Error(`Unexpected request: ${path}`);
  };
});

afterEach(async () => {
  await ui.close();
  globalThis.fetch = originalFetch;
});

async function acknowledge(text: string) {
  const label = [...ui.container.querySelectorAll("label")].find(label => label.textContent?.includes(text));
  assert.ok(label, `missing acknowledgment: ${text}`);
  await act(async () => { (label.querySelector("input") as HTMLInputElement).click(); });
}

async function enterRestoreKey(key = grant.demoOwnerPrivateKey!) {
  const input = ui.container.querySelector("input.restore-input") as HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(ui.dom.window.HTMLInputElement.prototype, "value")!.set!.call(input, key);
    input.dispatchEvent(new ui.dom.window.Event("input", { bubbles: true }));
  });
  return input;
}

function renewalButton(): HTMLButtonElement {
  const button = [...ui.container.querySelectorAll<HTMLButtonElement>("#resign button")]
    .find(button => button.textContent?.trim() === "revoke earlier permissions & re-sign");
  assert.ok(button, "the permission renewal action is available");
  return button;
}

function renewalInput(label: string): HTMLInputElement {
  const field = [...ui.container.querySelectorAll("#resign .field")]
    .find(element => element.querySelector(".field-label")?.textContent === label);
  const input = field?.querySelector("input");
  assert.ok(input, `renewal field ${label}`);
  return input;
}

async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(ui.dom.window.HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new ui.dom.window.Event("input", { bubbles: true }));
  });
}

function useRenewalOwner(kind: "legacy" | "Privy") {
  const owner = privateKeyToAccount(grant.demoOwnerPrivateKey as `0x${string}`);
  activeGrant = { ...grant, owner: owner.address };
  if (kind === "Privy") {
    const did = "did:privy:renewal-preflight";
    privyOwner = { account: owner, did };
    activeGrant = {
      ...activeGrant,
      demoOwnerPrivateKey: undefined,
      binding: { version: "privy-did-owner-v1", did, nonce: "prior-binding", ownerSignature: `0x${"0".repeat(130)}` },
    };
  }
  return owner;
}

function storageSnapshot() {
  return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!)
    .sort().map(key => [key, localStorage.getItem(key)]);
}

function assertExistingPermissionKept(before: ReturnType<typeof storageSnapshot>) {
  assert.equal(stopCalls, 0, "preflight refusal must not stop the active worker");
  assert.equal(revokeCalls, 0, "preflight refusal must not request on-chain revocation");
  assert.equal(mintCalls, 0, "preflight refusal must not ask for a replacement signature");
  assert.equal(needsPermissionReplacement(activeGrant), false, "the existing permission must remain re-armable");
  assert.deepEqual(storageSnapshot(), before, "recovery storage and replacement markers must remain unchanged");
  assert.doesNotMatch(ui.container.textContent!, /Earlier permissions were revoked/);
  assert.doesNotMatch(ui.container.textContent!, /this wallet isn't active/);
}

describe("the funded wallet's re-sign control", () => {
  it("jumps to the renewal anchor after the grant loads, and never again on later renders", async () => {
    ui.dom.window.history.replaceState(null, "", "/grant#resign");
    const pendingGrant = deferred<Response>();
    const fetch = globalThis.fetch;
    globalThis.fetch = (input, init) => String(input) === "/api/grants" ? pendingGrant.promise : fetch(input, init);
    const scrolled: string[] = [];
    Object.defineProperty(ui.dom.window.HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value(this: HTMLElement) { scrolled.push(this.id); },
    });
    await ui.render(React.createElement(Wallet));
    assert.equal(ui.container.querySelector("#resign"), null, "the grant is still loading");
    assert.deepEqual(scrolled, []);
    await act(async () => { pendingGrant.resolve(json({ exists: true, grant: activeGrant, gasSponsored: true })); });
    assert.ok(ui.container.querySelector("#resign"));
    assert.deepEqual(scrolled, ["resign"], "loading the grant must make the anchor reachable");
    await acknowledge("I authorize revoking");
    await type(renewalInput("drawdown limit"), "8");
    await ui.render(React.createElement(Wallet));
    assert.deepEqual(scrolled, ["resign"], "form changes must not drag the owner back to the anchor");
  });

  for (const binding of [undefined, { version: "legacy-wallet-owner-v1" }, { version: "privy-did-owner-v1" }] as const) {
    it(`adopts the authenticated server's public grant with ${binding?.version ?? "no binding"} without overwriting local recovery data`, async () => {
      storedGrantAvailable = false;
      activeGrant = { ...grant, demoOwnerPrivateKey: undefined, binding } as StoredGrant;
      const recovery = JSON.stringify({ ...grant, serialized: "private serialized permission", demoSessionPrivateKey: `0x${"6".repeat(64)}` });
      localStorage.setItem("merrymen.grant.v1", recovery);
      localStorage.removeItem("merrymen.grant.backedup.v1");
      await ui.render(React.createElement(Wallet));
      assert.ok(ui.container.querySelector("#resign"), "public grant display does not require a local key or binding version");
      assert.match(ui.container.textContent!, /breaker 5%/);
      assert.match(ui.container.textContent!, /max 50 USDG\/trade/);
      assert.match(ui.container.textContent!, /500 USDG\/day/);
      assert.equal(ui.container.querySelector("input.restore-input"), null, "a second browser is not sent to the lost-wallet form");
      assert.equal(localStorage.getItem("merrymen.grant.v1"), recovery, "the server's public grant cannot erase owner/session recovery material");
      assert.equal(mintCalls, 0);
      assert.equal(revokeCalls, 0);
    });
  }

  for (const missing of ["local grant", "serialized key"] as const) {
    it(`explains a missing ${missing} when re-arming and never submits a public grant`, async () => {
      activeGrant = { ...grant, serialized: undefined } as unknown as StoredGrant;
      let posted = 0;
      globalThis.fetch = async (input, init) => {
        const path = String(input);
        if (path === "/api/grants" && init?.method === "POST") { posted++; return json({ ok: true }); }
        if (path === "/api/grants") return json({ exists: false });
        if (path === "/api/grants?wallet=perps") return perpsAnswer();
        if (path === "/api/auth/session") return json({ hosted: false, address: null });
        if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
        throw new Error(`Unexpected request: ${path}`);
      };
      await ui.render(React.createElement(Wallet));
      if (missing === "local grant") storedGrantAvailable = false;
      await ui.click("re-arm this wallet");
      assert.match(ui.container.querySelector(".desync-panel")!.textContent!, /this browser doesn't hold a copy of the signed key/);
      assert.match(ui.container.querySelector(".desync-panel")!.textContent!, /Re-sign the key below instead/);
      assert.equal(posted, 0);
      assert.equal(stopCalls, 0);
      assert.equal(revokeCalls, 0);
      assert.equal(mintCalls, 0);
    });
  }

  for (const [key, label] of [
    ["maxDrawdownPct", "drawdown limit"],
    ["perTradeUsdg", "most it can spend on one trade"],
    ["dailyUsdg", "most it can spend in a day"],
    ["expiryDays", "Renew every"],
    ["maxOpsPerDay", "most trades per day"],
  ] as const) {
    it(`blocks an untouched zero ${key} from a legacy grant until its owner corrects it`, async () => {
      activeGrant = { ...grant, caps: { ...grant.caps, [key]: 0 } };
      let signedCaps: GrantCaps | undefined;
      renew = async ({ caps }) => {
        signedCaps = structuredClone(caps);
        return { local: { ...activeGrant, caps }, handoff: { ok: true } };
      };
      await ui.render(React.createElement(Wallet));
      await acknowledge("I authorize revoking");
      assert.equal(renewalInput(label).value, "0", "the loaded limit is displayed without automatic repair");
      assert.equal(renewalButton().disabled, true);
      assert.ok(ui.container.querySelector('#resign [role="alert"]'));
      await ui.click("revoke earlier permissions & re-sign");
      assert.equal(signedCaps, undefined, "an untouched invalid cap must never reach the signer");
      assert.equal(stopCalls, 0, "invalid caps must not stop the current permission");
      assert.equal(revokeCalls, 0, "invalid caps must not spend fees revoking the current permission");
      await type(renewalInput(label), String(grant.caps[key]));
      assert.equal(signedCaps, undefined, "the owner's correction still requires an explicit signature");
      assert.equal(renewalButton().disabled, false);
      await ui.click("revoke earlier permissions & re-sign");
      assert.deepEqual(signedCaps, grant.caps, "only the owner-corrected cap changes");
    });
  }

  it("requires an explicit value for a missing legacy cap instead of inserting a default", async () => {
    const legacyCaps: Partial<GrantCaps> = { ...grant.caps };
    delete legacyCaps.maxOpsPerDay;
    activeGrant = { ...grant, caps: legacyCaps as GrantCaps };
    let signedCaps: GrantCaps | undefined;
    renew = async ({ caps }) => {
      signedCaps = structuredClone(caps);
      return { local: { ...activeGrant, caps }, handoff: { ok: true } };
    };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    assert.equal(renewalButton().disabled, true);
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(signedCaps, undefined);
    assert.equal(stopCalls, 0);
    assert.equal(revokeCalls, 0);
    await type(renewalInput("most trades per day"), "24");
    await ui.click("revoke earlier permissions & re-sign");
    assert.deepEqual(signedCaps, { ...grant.caps, maxOpsPerDay: 24 });
  });

  it("shows and preserves the existing 5% drawdown limit when renewing without changes", async () => {
    let signedCaps: GrantCaps | undefined;
    renew = async ({ caps }) => {
      signedCaps = structuredClone(caps);
      return { local: { ...grant, caps }, handoff: { ok: true } };
    };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    assert.equal(renewalInput("drawdown limit").value, "5");
    assert.match(ui.container.querySelector("#resign")!.textContent!, /at or above/);
    assert.match(ui.container.querySelector("#resign")!.textContent!, /Raising it allows a larger loss/);
    assert.equal(signedCaps, undefined, "loading the form never signs");
    await ui.click("revoke earlier permissions & re-sign");
    assert.deepEqual(signedCaps, grant.caps);
    await ui.click("Edit permissions again");
    assert.equal(renewalInput("drawdown limit").value, "5");
  });

  it("shows an explicit owner's drawdown edit before signing exactly that choice", async () => {
    let signedCaps: GrantCaps | undefined;
    renew = async ({ caps }) => {
      signedCaps = structuredClone(caps);
      return { local: { ...grant, caps }, handoff: { ok: true } };
    };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    await type(renewalInput("drawdown limit"), "8");
    assert.equal(signedCaps, undefined, "editing does not sign or submit");
    assert.match(ui.container.querySelector("#resign")!.textContent!, /breaker 5 % → 8 %/);
    await ui.click("revoke earlier permissions & re-sign");
    assert.deepEqual(signedCaps, { ...grant.caps, maxDrawdownPct: 8 });
    assert.match(ui.container.textContent!, /Permission renewed/);
  });

  /**
   * MONTHLY IS OFFERED, NEVER APPLIED. A renewal pre-fills the caps its owner
   * signed last time (the tests above pin that exactly), so an agent signed
   * weekly would renew weekly forever without an explicit switch. The switch is
   * one tap that edits ONE field, and everything after it — the change line,
   * the acknowledgement, the sign button — is the path every edit takes.
   */
  const monthlyButton = () => [...ui.container.querySelectorAll<HTMLButtonElement>("#resign button")]
    .find(button => button.textContent?.trim() === "Renew monthly (30 days)");
  const weeklyGrant = () => {
    const now = Math.floor(Date.now() / 1000);
    return { ...grant, caps: { ...grant.caps, expiryDays: 7 }, grantedAt: now, expiresAt: now + 7 * 86_400 } as StoredGrant;
  };

  it("offers a weekly permission a one-tap monthly renewal, without changing the pre-filled lifetime", async () => {
    activeGrant = weeklyGrant();
    await ui.render(React.createElement(Wallet));
    assert.ok(monthlyButton(), "a 7-day permission is offered the monthly switch");
    assert.equal(monthlyButton()!.disabled, false);
    assert.equal(renewalInput("Renew every").value, "7", "the form still opens on the signed lifetime, exactly");
    assert.doesNotMatch(ui.container.querySelector("#resign")!.textContent!, /Signing now also changes/, "offering the switch changes nothing");
    assert.equal(mintCalls, 0);
  });

  it("does not offer the monthly switch to a permission that already runs 30 days", async () => {
    const now = Math.floor(Date.now() / 1000);
    activeGrant = { ...grant, caps: { ...grant.caps, expiryDays: 30 }, grantedAt: now, expiresAt: now + 30 * 86_400 } as StoredGrant;
    await ui.render(React.createElement(Wallet));
    assert.ok(ui.container.querySelector("#resign"), "the renewal panel is shown");
    assert.equal(monthlyButton(), undefined);
    assert.equal(ui.container.querySelector("[data-renew-monthly]"), null);
    assert.equal(renewalInput("Renew every").value, "30");
  });

  it("monthly changes only the lifetime, shows it in the change line, and still needs the same acknowledgement", async () => {
    activeGrant = weeklyGrant();
    let signedCaps: GrantCaps | undefined;
    renew = async ({ caps }) => {
      signedCaps = structuredClone(caps);
      return { local: { ...activeGrant, caps }, handoff: { ok: true } };
    };
    await ui.render(React.createElement(Wallet));
    await ui.click("Renew monthly (30 days)");
    assert.equal(renewalInput("Renew every").value, "30");
    assert.equal(monthlyButton()!.disabled, true, "pressed once; a second tap has nothing left to do");
    assert.equal(monthlyButton()!.getAttribute("aria-pressed"), "true");
    const changes = [...ui.container.querySelectorAll("#resign .field-lead")]
      .map(line => line.textContent ?? "").find(line => line.startsWith("Signing now also changes"));
    assert.equal(changes, "Signing now also changes: expiry 7 days → 30 days.", "the lifetime, and nothing else");
    // Choosing monthly is not consent to sign: no stop, revocation or signature yet.
    assert.equal(signedCaps, undefined);
    assert.equal(stopCalls, 0);
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
    assert.equal(renewalButton().disabled, true, "the revocation acknowledgement is still required");
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(signedCaps, undefined, "an unacknowledged renewal never reaches the signer");
    assert.equal(stopCalls, 0);
    assert.equal(revokeCalls, 0);
    await acknowledge("I authorize revoking");
    assert.equal(renewalButton().disabled, false);
    await ui.click("revoke earlier permissions & re-sign");
    assert.deepEqual(signedCaps, { ...weeklyGrant().caps, expiryDays: 30 }, "every other cap is signed exactly as before");
    assert.match(ui.container.textContent!, /Permission renewed/);
  });

  it("refuses blank, non-numeric, fractional, zero and over-maximum drawdown edits", async () => {
    let signs = 0;
    renew = async ({ caps }) => {
      signs++;
      return { local: { ...grant, caps }, handoff: { ok: true } };
    };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    for (const invalid of ["", "oops", "5.5", "0", "51"]) {
      await type(renewalInput("drawdown limit"), invalid);
      assert.equal(renewalInput("drawdown limit").value, invalid, "raw text stays visible");
      assert.equal(renewalInput("drawdown limit").getAttribute("aria-invalid"), "true");
      const button = renewalButton();
      assert.equal(button.disabled, true, `cannot sign invalid ${JSON.stringify(invalid)}`);
      assert.ok(ui.container.querySelector('#resign [role="alert"]'));
      await ui.click("revoke earlier permissions & re-sign");
      assert.equal(signs, 0, "never substitutes the previous valid number into a signature");
      assert.equal(stopCalls, 0, "invalid edits do not stop the existing permission");
      assert.equal(revokeCalls, 0, "invalid edits do not prompt revocation or spend fees");
    }
    await type(renewalInput("drawdown limit"), "4");
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(signs, 1, "a valid lower owner-chosen limit can be signed");
  });

  it("keeps an invalid limit blocked when another field receives a valid edit", async () => {
    let signs = 0;
    renew = async () => { signs++; return { local: grant, handoff: { ok: true } }; };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    await type(renewalInput("drawdown limit"), "51");
    await type(renewalInput("most it can spend on one trade"), "25");
    assert.equal(renewalButton().disabled, true);
    assert.ok(ui.container.querySelector('#resign [role="alert"]'));
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(signs, 0);
    assert.equal(stopCalls, 0);
    assert.equal(revokeCalls, 0);
  });

  it("does not call a 500 response a discarded wallet, and recovers on retry", async () => {
    let unavailable = true;
    savedWallets = [{ smartAccount: address, owner: address, chainId: 4663,
      ownerKey: grant.demoOwnerPrivateKey as `0x${string}`, current: true }];
    globalThis.fetch = async (input) => {
      const path = String(input);
      if (path === "/api/grants") return unavailable ? json({ error: "grant store unavailable" }, 500) : json({ exists: true, grant, gasSponsored: true });
      if (path === "/api/grants?wallet=perps") return perpsAnswer();
      if (path === "/api/auth/session") return json({ hosted: false, address: null });
      if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
      throw new Error(`Unexpected request: ${path}`);
    };
    await ui.render(React.createElement(Wallet));
    assert.match(ui.container.textContent!, /Couldn.t check your agent/);
    assert.doesNotMatch(ui.container.textContent!, /this wallet isn't active|re-sign this key/);
    assert.match(ui.container.textContent!, /Wallets saved in this browser/);
    await ui.click("show recovery key");
    assert.ok(ui.container.textContent!.includes(grant.demoOwnerPrivateKey!), "local recovery remains available during a server outage");
    unavailable = false;
    await ui.click("Try again");
    assert.ok(ui.container.querySelector("#resign"), "the trusted wallet returns after a successful bound read");
  });

  it("rejects a hosted grant belonging to a different signed-in tenant", async () => {
    const a = `0x${"a".repeat(40)}`;
    const b = `0x${"b".repeat(40)}`;
    globalThis.fetch = async (input) => {
      const path = String(input);
      if (path === "/api/grants") return json({ exists: true, tenant: b, grant });
      if (path === "/api/grants?wallet=perps") return perpsAnswer();
      if (path === "/api/auth/session") return json({ hosted: true, address: a });
      if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
      throw new Error(`Unexpected request: ${path}`);
    };
    await ui.render(React.createElement(Wallet));
    assert.match(ui.container.textContent!, /Couldn.t check your agent/);
    assert.doesNotMatch(ui.container.textContent!, /re-sign this key|this wallet isn't active/);
  });

  it("does not let an older account response restore signing controls after tab revalidation", async () => {
    const oldGrant = deferred<Response>();
    let reads = 0;
    globalThis.fetch = async (input) => {
      const path = String(input);
      if (path === "/api/grants") return ++reads === 1 ? oldGrant.promise : json({ exists: false });
      if (path === "/api/grants?wallet=perps") return perpsAnswer();
      if (path === "/api/auth/session") return json({ hosted: false, address: null });
      if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
      throw new Error(`Unexpected request: ${path}`);
    };
    await ui.render(React.createElement(Wallet));
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    assert.match(ui.container.textContent!, /this wallet isn't active/);
    await act(async () => { oldGrant.resolve(json({ exists: true, grant })); });
    assert.match(ui.container.textContent!, /this wallet isn't active/);
  });

  for (const kind of ["legacy", "Privy"] as const) it(`${kind} renewal refuses a real oversized class + Trencher + v4 wall before replacing the active grant`, async () => {
    const owner = useRenewalOwner(kind);
    const tokens = [1, 2, 3].map(n => ({ symbol: `T${n}`, address: fixtureAddress(n + 100), decimals: 18 }));
    activeGrant = {
      ...activeGrant,
      grantFeatures: ["pons-class", "trencher-vault-v1"],
      grantTokens: tokens.map(token => token.address),
      ponsClassVaultAddress: fixtureAddress(400),
      ponsClassVaultFactoryAddress: fixtureAddress(500),
      trencherFactoryAddress: trencherFactory,
      trencherVaultAddress: fixtureAddress(700),
    };
    localStorage.setItem("merrymen.grant.v1", JSON.stringify({ ...activeGrant, serialized: "existing recoverable permission" }));
    const fetch = globalThis.fetch;
    globalThis.fetch = (input, init) => String(input) === "/api/settings"
      ? Promise.resolve(json({ values: { customTokens: tokens, basketSymbols: [], v4AdapterAddress: fixtureAddress(800), ponsClassVaultFactory: fixtureAddress(500) } }))
      : fetch(input, init);
    let tooWide = "";
    preflight = async (signer, options) => {
      assert.equal(signer.address, owner.address);
      assert.equal(options.expectAccount, address);
      assert.deepEqual(options.extraTokens, tokens);
      assert.equal(options.v4AdapterAddress, fixtureAddress(800));
      assert.equal(options.ponsClassVaultFactory, fixtureAddress(500));
      assert.equal(options.trencherFactory, trencherFactory);
      const shapeWith = (count: number, v4 = true) => wallShape(buildCallPermissions(options.caps, address, {
        extraTokens: options.extraTokens!.slice(0, count),
        ponsClassVaultAddress: fixtureAddress(400),
        ponsClassVaultFactoryAddress: options.ponsClassVaultFactory,
        trencherVaultAddress: fixtureAddress(700),
        trencherFactoryAddress: options.trencherFactory,
        ...(v4 ? { v4AdapterAddress: options.v4AdapterAddress } : {}),
      }) as never);
      assert.equal(shapeWith(3, false).permissions, 27, "the existing pre-v4 wall matches the production shape");
      const shape = shapeWith(3);
      assert.equal(firstEnableEnvelope(shape, { deploying: false }).expectedBounded, 15_749_392n);
      const verdict = wallSignable(shape, { deploying: false, basket: { count: tokens.length, shapeWith } });
      assert.equal(verdict.ok, false, "the real wall sizing gate must refuse this renewal");
      if (verdict.ok) throw new Error("fixture unexpectedly fits");
      tooWide = verdict.why;
      throw new Error(tooWide);
    };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    const before = storageSnapshot();
    await ui.click("revoke earlier permissions & re-sign");
    const panel = ui.container.querySelector("#resign")!;
    assert.ok(panel, "the current wallet stays open after a pre-signing refusal");
    const alert = panel.querySelector('[role="alert"]');
    assert.ok(alert, "the renewal refusal must be visible in the active renewal panel");
    assert.ok(alert.textContent?.includes(tooWide));
    assert.equal(alert.querySelector("a")?.getAttribute("href"), "/settings");
    assert.match(alert.textContent!, /Review custom tokens/);
    assert.match(ui.container.textContent!, /71\.58/);
    assert.match(alert.textContent!, /kept your existing permission unchanged/i);
    assert.equal(preflightCalls, 1);
    assertExistingPermissionKept(before);
  });

  for (const kind of ["legacy", "Privy"] as const) it(`${kind} renewal completes preflight before stopping and signs only after the revocation receipt`, async () => {
    const owner = useRenewalOwner(kind);
    const checked = deferred<void>();
    const receipt = deferred<unknown>();
    const events: string[] = [];
    let checkedOptions: MintOptions | undefined;
    preflight = async (signer, options) => {
      assert.equal(signer.address, owner.address);
      checkedOptions = options;
      events.push("preflight start");
      await checked.promise;
      events.push("preflight passed");
    };
    stop = async () => {
      events.push("stop");
      assert.equal(needsPermissionReplacement(activeGrant), true, "after preflight, the marker still precedes the stop");
      assert.equal(loadRecoveryGrants("spot").length, 1, "public recovery inputs are saved before the stop");
    };
    revoke = async () => {
      events.push("revoke requested");
      const result = await receipt.promise;
      events.push("revocation confirmed");
      return result;
    };
    renew = async options => {
      events.push("mint fresh grant");
      const { minimumValidationNonce, ...reviewed } = options;
      assert.deepEqual(reviewed, checkedOptions, "the reviewed settings are passed to the fresh signing operation");
      assert.equal(minimumValidationNonce, 9, "the confirmed revocation cutoff reaches the signer");
      assert.equal(events.at(-2), "revocation confirmed", "nothing signed during preflight can be reused after invalidation");
      return { local: { ...activeGrant, sessionKeyAddress: fixtureAddress(900) }, handoff: { ok: true } };
    };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    const before = storageSnapshot();
    await ui.click("revoke earlier permissions & re-sign");
    assert.deepEqual(events, ["preflight start"]);
    assertExistingPermissionKept(before);
    await act(async () => { checked.resolve(); });
    assert.deepEqual(events, ["preflight start", "preflight passed", "stop", "revoke requested"]);
    assert.equal(mintCalls, 0, "revocation requested without a confirmed receipt must not mint");
    await act(async () => { receipt.resolve({ transactionHash: `0x${"4".repeat(64)}`, validNonceFrom: 9 }); });
    assert.deepEqual(events, ["preflight start", "preflight passed", "stop", "revoke requested", "revocation confirmed", "mint fresh grant"]);
    assert.equal(preflightCalls, 1);
    assert.equal(mintCalls, 1);
    assert.match(ui.container.textContent!, /Permission renewed/);
  });

  const failedSettings = [
    ["network failure", async () => { throw new Error("settings offline"); }],
    ["HTTP failure", async () => json({ values: { customTokens: [] } }, 503)],
    ["error body", async () => json({ error: "settings unavailable" })],
    ["malformed JSON", async () => new Response("not JSON", { status: 200 })],
    ["missing values", async () => json({})],
  ] as const;
  for (const kind of ["legacy", "Privy"] as const) for (const [failure, response] of failedSettings) {
    it(`${kind} renewal keeps its grant on fresh settings ${failure} instead of using the mount-time adapter`, async () => {
      useRenewalOwner(kind);
      localStorage.setItem("merrymen.grant.v1", JSON.stringify({ ...activeGrant, serialized: "old signed permission" }));
      const fetch = globalThis.fetch;
      let settingsReads = 0;
      globalThis.fetch = (input, init) => {
        if (String(input) !== "/api/settings") return fetch(input, init);
        settingsReads++;
        return settingsReads === 1
          ? Promise.resolve(json({ values: { customTokens: [], basketSymbols: [], v4AdapterAddress: fixtureAddress(801) } }))
          : response();
      };
      await ui.render(React.createElement(Wallet));
      await acknowledge("I authorize revoking");
      const before = storageSnapshot();
      await ui.click("revoke earlier permissions & re-sign");
      assert.equal(settingsReads, 2, "renewal requires a fresh settings response");
      assert.equal(preflightCalls, 0, "stale mounted settings must not reach preflight or signing");
      assert.match(ui.container.querySelector('#resign [role="alert"]')?.textContent ?? "", /Could not refresh your trading settings/);
      assertExistingPermissionKept(before);
    });
  }

  it("shows signing progress, then confirms only a server-accepted renewal", async () => {
    const done = deferred<unknown>();
    renew = async ({ onStatus }) => { onStatus("checking your permission…"); return done.promise; };
    let told = 0;
    await ui.render(React.createElement(Wallet, { onAccountChanged: () => { told += 1; } }));
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    const panel = ui.container.querySelector("#resign")!;
    assert.match(panel.querySelector('[role="status"]')?.textContent ?? "", /checking your permission/);
    assert.equal(panel.querySelector("fieldset")?.disabled, true);
    assert.equal(told, 0, "nothing changed on the server yet");
    await act(async () => { done.resolve({ local: { ...grant, grantedAt: grant.grantedAt + 1 }, handoff: { ok: true } }); });
    assert.equal(told, 1, "the shell reads the account again: no stopped card left beside a renewed agent");
    assert.match(panel.querySelector('[role="status"]')?.textContent ?? "", /Permission renewed/);
    assert.doesNotMatch(panel.textContent!, /checking your permission/);
    assert.equal(panel.querySelector("fieldset"), null);
    assert.equal(panel.querySelector('a[href="/chat"]')?.textContent, "View agent status");
    assert.equal(mintCalls, 1);
    assert.equal(revokeCalls, 1);
  });

  it("shows a server refusal and never reports that permission renewal succeeded", async () => {
    renew = async () => ({ local: grant, handoff: { ok: false, error: "Sign in again to renew your permission." } });
    let told = 0;
    await ui.render(React.createElement(Wallet, { onAccountChanged: () => { told += 1; } }));
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.match(ui.container.textContent!, /Sign in again to renew your permission/);
    assert.doesNotMatch(ui.container.textContent!, /Permission renewed/);
    // The old permission was stopped before the refusal: the shell reads the
    // account again and says so, rather than a live desk for a minute.
    assert.equal(told, 1);
  });

  it("does not carry the previous renewal confirmation through switching wallets", async () => {
    renew = async () => ({ local: grant, handoff: { ok: true } });
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.match(ui.container.textContent!, /Permission renewed/);
    await ui.click("switch to another wallet");
    assert.doesNotMatch(ui.container.textContent!, /Permission renewed/);
    await ui.click("← never mind, keep 0x1111…1111");
    assert.ok(ui.container.querySelector("#resign"), "the same screen returns to the current grant");
    assert.doesNotMatch(ui.container.textContent!, /Permission renewed/);
  });
  it("does not sign without fee consent and waits for confirmed revocation before minting", async () => {
    const receipt = deferred<unknown>();
    revoke = () => receipt.promise;
    renew = async () => ({ local: { ...grant, sessionKeyAddress: `0x${"8".repeat(40)}` }, handoff: { ok: true } });
    await ui.render(React.createElement(Wallet));
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(revokeCalls, 0);
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(revokeCalls, 1);
    assert.deepEqual(replacementStops, [{ wallet: "spot", tenant: undefined, account: activeGrant.smartAccount, session: activeGrant.sessionKeyAddress }]);
    assert.equal(destructiveStops, 0, "renewal never deletes the agent's memory");
    assert.equal(mintCalls, 0);
    await act(async () => { receipt.resolve({ transactionHash: `0x${"4".repeat(64)}` }); });
    assert.equal(mintCalls, 1);
    assert.match(ui.container.textContent!, /Permission renewed/);
    await ui.click("Edit permissions again");
    assert.ok(ui.container.querySelector("#resign fieldset"));
    const sign = [...ui.container.querySelectorAll("button")].find(button => button.textContent === "revoke earlier permissions & re-sign")!;
    assert.equal(sign.disabled, true, "each new renewal requires fresh fee consent");
  });

  it("unknown revocation preserves recovery and prevents minting or rearming the saved key", async () => {
    revoke = async () => { throw new Error("receipt unconfirmed; retry the pending operation"); };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(mintCalls, 0);
    assert.equal(replacementStops.length, 1);
    assert.equal(destructiveStops, 0, "a failed renewal preserves agent memory too");
    assert.match(ui.container.textContent!, /receipt unconfirmed/);
    assert.doesNotMatch(ui.container.textContent!, /Permission renewed/);
    await ui.click("review and renew permission");
    assert.equal(needsPermissionReplacement(activeGrant), true);
    assert.equal([...ui.container.querySelectorAll("button")].some(button => button.textContent === "re-arm this wallet"), false);
    assert.equal(activeGrant.demoOwnerPrivateKey, grant.demoOwnerPrivateKey);
  });

  it("an account with no ETH for the revocation fee is refused before the agent is stopped", async () => {
    activeGrant = { ...grant, chainId: 46630 };
    ui.dom.window.history.replaceState({}, "", "/grant?chain=4663");
    fundingCheck = async wallet => {
      if (wallet.chainId === 4663) throw new Error(`Revoking earlier permissions needs ETH for the network fee on Robinhood Chain (4663), and account ${wallet.smartAccount} has none. Send ETH to that address on Robinhood Chain (4663), then try again. Nothing was stopped or signed.`);
    };
    await ui.render(React.createElement(Wallet));
    const before = storageSnapshot();
    await acknowledge("I authorize revoking");
    await acknowledge("I understand — real funds");
    await ui.click("move to Robinhood Chain & re-sign");
    assert.deepEqual(fundingChecks, [{ smartAccount: address, chainId: 46630 }, { smartAccount: address, chainId: 4663 }], "both networks are checked before anything changes");
    assert.equal(preflightCalls, 0, "no replacement is prepared for a revocation that cannot run");
    assertExistingPermissionKept(before);
    assert.match(ui.container.textContent!, new RegExp(`kept your existing permission unchanged\\. Revoking earlier permissions needs ETH .*${address} has none\\..*Nothing was stopped or signed`));
  });

  it("an owner's own install with no bundler is told before its agent is stopped, on a renewal and on a restore", async () => {
    recoverAnswer = () => json({ hasStoredKey: true, hasBundler: false });
    await ui.render(React.createElement(Wallet));
    const before = storageSnapshot();
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assertExistingPermissionKept(before);
    assert.match(ui.container.textContent!, /kept your existing permission unchanged\. This install has no bundler: add your Pimlico key in Settings, then try again\. Nothing was stopped or signed/);
    await ui.click("switch to another wallet");
    await enterRestoreKey();
    await ui.click("check this wallet");
    await acknowledge("I understand — real funds");
    await acknowledge("I understand restore first stops");
    await ui.click("Restore & arm 0x1111…1111");
    assertExistingPermissionKept(before);
    assert.match(ui.container.textContent!, /This install has no bundler/);
  });

  it("the hosted service is not asked: its bundler is the house's", async () => {
    hosted = true;
    useRenewalOwner("Privy");
    let asked = 0;
    recoverAnswer = () => { asked++; return json({ hasStoredKey: false, hasBundler: false }); };
    renew = async () => ({ local: activeGrant, handoff: { ok: true } });
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.deepEqual([asked, stopCalls, revokeCalls, mintCalls], [0, 1, 1, 1]);
  });

  it("restoring an account with no ETH for revocation stops nothing and signs nothing", async () => {
    fundingCheck = async () => { throw new Error("Revoking earlier permissions needs ETH for the network fee. Nothing was stopped or signed."); };
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    await enterRestoreKey();
    await ui.click("check this wallet");
    await acknowledge("I understand — real funds");
    await acknowledge("I understand restore first stops");
    await ui.click("Restore & arm 0x1111…1111");
    assert.deepEqual(fundingChecks, [{ smartAccount: address, chainId: 4663 }]);
    assert.equal(stopCalls, 0);
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
    assert.equal(needsPermissionReplacement(activeGrant), false);
    assert.match(ui.container.textContent!, /needs ETH for the network fee\. Nothing was stopped or signed/);
  });

  /**
   * A LOGIN'S TWO WALLETS SHARE ONE OWNER KEY, and the grant POST that ends a
   * restore refuses another one. Self-hosted, the restore's stop had already
   * removed the running Spot grant.json (and stopped Solana) and its revocation
   * had been paid for when that POST was refused. So the restore asks the
   * Perps wallet first (restore-perps-owner.ts), before even the fee check.
   */
  for (const [what, answer, refusal] of [
    ["under another owner key than the Perps wallet's", () => json({ exists: true, grant: { owner: `0x${"9".repeat(40)}`, purpose: "perps" } }), /Your Perps wallet uses another owner key, and both of a login's wallets must use the same one\..*Nothing was stopped or signed\./],
    ["while the Perps wallet cannot be read", () => json({ error: "Couldn't read your Perps wallet. Please try again." }, 503), /Your Perps wallet could not be read, so this restore cannot be checked against it\. Nothing was stopped or signed\. Try again in a moment; if it keeps failing, Kill all agents stops both wallets/],
  ] as const) it(`restoring ${what} stops nothing, revokes nothing and signs nothing`, async () => {
    perpsAnswer = answer;
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    await enterRestoreKey();
    await ui.click("check this wallet");
    await acknowledge("I understand — real funds");
    await acknowledge("I understand restore first stops");
    await ui.click("Restore & arm 0x1111…1111");
    assert.deepEqual(fundingChecks, [], "refused before even the fee check");
    assert.equal(stopCalls, 0);
    assert.deepEqual(replacementStops, [], "no stop names any wallet");
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
    assert.equal(needsPermissionReplacement(activeGrant), false);
    assert.match(ui.container.textContent!, refusal);
  });

  it("restoring with the Perps wallet's own owner key goes on as before, to the fee check", async () => {
    perpsAnswer = () => json({ exists: true, grant: { owner: privateKeyToAccount(grant.demoOwnerPrivateKey!).address.toLowerCase(), purpose: "perps" } });
    fundingCheck = async () => { throw new Error("Revoking earlier permissions needs ETH for the network fee. Nothing was stopped or signed."); };
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    await enterRestoreKey();
    await ui.click("check this wallet");
    await acknowledge("I understand — real funds");
    await acknowledge("I understand restore first stops");
    await ui.click("Restore & arm 0x1111…1111");
    assert.deepEqual(fundingChecks, [{ smartAccount: address, chainId: 4663 }], "past the Perps owner, to the fee check");
    assert.doesNotMatch(ui.container.textContent!, /Your Perps wallet/);
  });

  it("SWITCHING TO ANOTHER ACCOUNT under that account's own key, while the Perps wallet keeps the active wallet's key, stops nothing and signs nothing", async () => {
    // The refusal as it really arises: the active Spot wallet and the Perps wallet share one owner key (the
    // same-owner rule allows no other state), and the key pasted is another account's own. A preview derives
    // both the account and its owner from the key it is given.
    const active = useRenewalOwner("legacy");
    perpsAnswer = () => json({ exists: true, grant: { owner: active.address, purpose: "perps" } });
    const other = `0x${"5".repeat(40)}`;
    previewOwner = async key => ({ smartAccount: other, owner: privateKeyToAccount(key as `0x${string}`).address });
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    await enterRestoreKey(`0x${"7".repeat(64)}`);
    await ui.click("check this wallet");
    await acknowledge("I understand — real funds");
    await acknowledge("I understand restore first stops");
    await ui.click("Restore & arm 0x5555…5555");
    assert.deepEqual(fundingChecks, [], "refused before even the fee check");
    assert.equal(stopCalls, 0);
    assert.deepEqual(replacementStops, [], "the active wallet is not stopped for an account the POST would refuse");
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
    assert.match(ui.container.textContent!, /Your Perps wallet uses another owner key, and both of a login's wallets must use the same one\..*Nothing was stopped or signed\./);
  });

  /**
   * HOSTED, NO KEY CAN BE RESTORED WHILE A PERPS WALLET EXISTS OR IS STORED:
   * its owner is the login, and a restore signs as a legacy owner key, which
   * the server refuses for the login's own key. Each was refused only after
   * the stop and the paid revocation; the screen refuses first.
   */
  for (const [what, answer, said] of [
    ["shown", (login: string) => json({ exists: true, tenant: login, grant: { owner: login, purpose: "perps" } }),
      /Your Perps wallet is owned by the wallet you sign in with, and a restored owner key cannot sit beside it, so this restore was refused\. Nothing was stopped or signed\./],
    ["stopped for a renewal (stored)", (login: string) => json({ exists: false, tenant: login, stored: true }),
      /Your Perps wallet is owned by the wallet you sign in with, and a restored owner key cannot sit beside it, so this restore was refused\. Nothing was stopped or signed\./],
    // A 503 echoes no tenant: the screen says it is hosted, and no Kill-all way out is offered there.
    ["that cannot be read", () => json({ error: "Couldn't read your Perps wallet. Please try again." }, 503),
      /Your Perps wallet could not be read just now, so this restore cannot be checked against it\. Nothing was stopped or signed\. While you hold a Perps wallet, a restored owner key cannot sit beside it/],
  ] as const) for (const whose of ["the login's own key", "another key"] as const) it(`HOSTED, a Perps wallet ${what}: restoring ${whose} stops nothing, revokes nothing and signs nothing`, async () => {
    const login = privateKeyToAccount(`0x${"7".repeat(64)}`);
    const did = "did:privy:hosted-restore";
    activeGrant = { ...grant, owner: login.address, demoOwnerPrivateKey: undefined, binding: { version: "privy-did-owner-v1", did, nonce: "n", ownerSignature: `0x${"0".repeat(130)}` } };
    privyOwner = { account: login, did };
    perpsAnswer = () => answer(login.address);
    globalThis.fetch = async input => {
      const path = String(input);
      if (path === "/api/grants") return json({ exists: true, tenant: login.address, grant: activeGrant });
      if (path === "/api/grants?wallet=perps") return perpsAnswer();
      if (path === "/api/auth/session") return json({ hosted: true, address: login.address });
      if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
      throw new Error(`Unexpected request: ${path}`);
    };
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    await enterRestoreKey(whose === "the login's own key" ? `0x${"7".repeat(64)}` : `0x${"3".repeat(64)}`);
    await ui.click("check this wallet");
    await acknowledge("I understand — real funds");
    await acknowledge("I understand restore first stops");
    await ui.click("Restore & arm 0x1111…1111");
    assert.deepEqual(fundingChecks, [], "refused before even the fee check");
    assert.equal(stopCalls, 0);
    assert.deepEqual(replacementStops, []);
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
    assert.match(ui.container.textContent!, said);
    assert.doesNotMatch(ui.container.textContent!, /Kill all agents stops both wallets/, "the self-hosted way out is not offered on hosted");
  });

  it("on-chain revocation remains available when the service stop fails", async () => {
    stop = async () => { throw new Error("service unavailable"); };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I understand revocation uses ETH");
    await ui.click("Stop & revoke on-chain");
    assert.equal(revokeCalls, 1);
    assert.equal(mintCalls, 0);
    const panel = ui.container.querySelector("#permission-security")!;
    assert.match(panel.textContent!, /Earlier permissions.*revoked on-chain/);
    assert.match(panel.textContent!, /service stop was not confirmed/);
  });

  it("moving to mainnet requires real-funds consent separately from fee consent", async () => {
    activeGrant = { ...grant, chainId: 46630 };
    ui.dom.window.history.replaceState({}, "", "/grant?chain=4663");
    await ui.render(React.createElement(Wallet));
    const funding = ui.container.querySelector("[data-renewal-funding]")!;
    assert.ok(funding.textContent?.includes(address), "revocation funding names the exact smart account");
    assert.match(funding.textContent!, /Robinhood Chain testnet \(46630\).*testnet ETH/);
    assert.match(funding.textContent!, /Robinhood Chain \(4663\).*ETH/);
    assert.match(funding.textContent!, /Balances do not move between networks/);
    assert.match(funding.textContent!, /AA21.*fund the named network and retry/);
    assert.equal(funding.querySelector("a")?.getAttribute("href"), "https://faucet.testnet.chain.robinhood.com");
    await acknowledge("I authorize revoking");
    await ui.click("move to Robinhood Chain & re-sign");
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
    revoke = async () => { throw new Error("stop here after consent"); };
    await acknowledge("I understand — real funds");
    await ui.click("move to Robinhood Chain & re-sign");
    assert.equal(revokeCalls, 1);
  });

  it("restoring requires fee consent and confirmed revocation before signing", async () => {
    renew = async () => ({ local: grant, handoff: { ok: true } });
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    const input = ui.container.querySelector("input.restore-input") as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(ui.dom.window.HTMLInputElement.prototype, "value")!.set!.call(input, grant.demoOwnerPrivateKey);
      input.dispatchEvent(new ui.dom.window.Event("input", { bubbles: true }));
    });
    await ui.click("check this wallet");
    await acknowledge("I understand — real funds");
    const restoreLabel = "Restore & arm 0x1111…1111";
    await ui.click(restoreLabel);
    assert.equal(revokeCalls, 0);
    const receipt = deferred<unknown>();
    revoke = () => receipt.promise;
    await acknowledge("I understand restore first stops");
    await ui.click(restoreLabel);
    assert.equal(revokeCalls, 1);
    assert.equal(mintCalls, 0);
    assert.equal(input.matches(":disabled"), true, "restoration locks the selected key and network during revocation");
    await act(async () => { receipt.resolve({ transactionHash: `0x${"4".repeat(64)}` }); });
    assert.equal(mintCalls, 1);
  });

  it("restoring the same account across networks waits for source and destination revocations", async () => {
    activeGrant = { ...grant, chainId: 46630 };
    ui.dom.window.history.replaceState({}, "", "/grant?chain=4663");
    const source = deferred<unknown>();
    const destination = deferred<unknown>();
    revoke = wallet => wallet.chainId === 46630 ? source.promise : destination.promise;
    stop = async () => {
      assert.equal(needsPermissionReplacement(activeGrant), true, "old-chain marker precedes DELETE");
      assert.equal(loadRecoveryGrants("spot")[0]?.chainId, 46630, "old-chain recovery snapshot precedes DELETE");
    };
    renew = async options => {
      assert.equal(options.chainId, 4663);
      assert.equal(options.expectAccount, address);
      assert.equal(options.minimumValidationNonce, 3, "signing uses the destination chain's cutoff, not the source's");
      return { local: { ...activeGrant, chainId: 4663, sessionKeyAddress: `0x${"8".repeat(40)}` }, handoff: { ok: true } };
    };
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    const input = await enterRestoreKey();
    await ui.click("check this wallet");
    const funding = ui.container.querySelector("[data-restore-funding]")!;
    assert.match(funding.textContent!, /both networks.*starting with the current network/);
    assert.ok(funding.textContent?.includes(address));
    assert.match(funding.textContent!, /Robinhood Chain testnet \(46630\).*testnet ETH/);
    assert.match(funding.textContent!, /Robinhood Chain \(4663\).*ETH/);
    assert.match(funding.textContent!, /AA21.*fund the named network and retry/);
    assert.ok(funding.querySelector("a")?.href.includes("faucet"));
    await acknowledge("I understand — real funds");
    await acknowledge("I understand restore first stops");
    await ui.click("Restore & arm 0x1111…1111");
    assert.deepEqual(revokeWallets.map(w => w.chainId), [46630]);
    assert.deepEqual(replacementStops, [{ wallet: "spot", tenant: undefined, account: activeGrant.smartAccount, session: activeGrant.sessionKeyAddress }]);
    assert.equal(destructiveStops, 0, "cross-network restore never uses destructive deletion");
    assert.equal(mintCalls, 0);
    assert.equal(input.matches(":disabled"), true);
    await act(async () => { source.resolve({ transactionHash: `0x${"4".repeat(64)}`, validNonceFrom: 12 }); });
    assert.deepEqual(revokeWallets.map(w => w.chainId), [46630, 4663]);
    assert.equal(mintCalls, 0, "a source receipt alone cannot mint the replacement");
    assert.ok(revokeWallets.every(w => w.smartAccount === address && w.ownerKey === grant.demoOwnerPrivateKey));
    await act(async () => { destination.resolve({ transactionHash: `0x${"5".repeat(64)}`, validNonceFrom: 3 }); });
    assert.equal(mintCalls, 1);
    assert.deepEqual(restoredKeys, [grant.demoOwnerPrivateKey]);
  });

  for (const failedChain of [46630, 4663]) it(`cross-network restore retains recovery after an unconfirmed revocation on ${failedChain}`, async () => {
    activeGrant = { ...grant, chainId: 46630 };
    ui.dom.window.history.replaceState({}, "", "/grant?chain=4663");
    let exists = true;
    globalThis.fetch = async input => {
      const path = String(input);
      if (path === "/api/grants") return json({ exists, ...(exists ? { grant: activeGrant } : {}) });
      if (path === "/api/grants?wallet=perps") return perpsAnswer();
      if (path === "/api/auth/session") return json({ hosted: false, address: null });
      if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
      throw new Error(`Unexpected request: ${path}`);
    };
    stop = async () => { exists = false; };
    revoke = async wallet => {
      if (wallet.chainId === failedChain) throw new Error(`Receipt unconfirmed on ${failedChain}; retry the pending operation`);
      return { transactionHash: `0x${"4".repeat(64)}` };
    };
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    await enterRestoreKey();
    await ui.click("check this wallet");
    await acknowledge("I understand — real funds");
    await acknowledge("I understand restore first stops");
    await ui.click("Restore & arm 0x1111…1111");
    assert.equal(mintCalls, 0);
    assert.deepEqual(revokeWallets.map(w => w.chainId), failedChain === 46630 ? [46630] : [46630, 4663]);
    assert.match(ui.container.textContent!, /Receipt unconfirmed/);
    assert.equal(needsPermissionReplacement(activeGrant), true);
    assert.equal(loadRecoveryGrants("spot")[0]?.chainId, 46630);
    storedGrantAvailable = false;
    await ui.remount(React.createElement(Wallet));
    assert.ok(ui.container.querySelector("#resign"), "the public snapshot survives losing the server grant");
    assert.equal(needsPermissionReplacement(activeGrant), true, "refresh cannot re-arm the old permission");
    assert.equal([...ui.container.querySelectorAll("button")].some(b => b.textContent === "re-arm this wallet"), false);
    assert.equal(mintCalls, 0);
  });

  it("changing the restore network clears preview and fee consent", async () => {
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    await enterRestoreKey();
    await ui.click("check this wallet");
    await acknowledge("I understand restore first stops");
    const testnet = [...ui.container.querySelectorAll("button.chain-card")].find(b => b.textContent?.includes("Testnet (46630)")) as HTMLButtonElement;
    await act(async () => { testnet.click(); });
    assert.equal(ui.container.querySelector(".restore-preview"), null);
    const ack = [...ui.container.querySelectorAll("label")].find(l => l.textContent?.includes("I understand restore first stops"))!.querySelector("input")!;
    assert.equal(ack.checked, false);
    await ui.click("check your owner key above first");
    assert.equal(stopCalls, 0);
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
    await ui.click("check this wallet");
    assert.match(ui.container.querySelector("[data-restore-funding]")!.textContent!, /both networks/);
  });

  it("a stale owner-key preview cannot restore signing controls after the key changes", async () => {
    const preview = deferred<{ smartAccount: string; owner: string }>();
    previewOwner = () => preview.promise;
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    await enterRestoreKey();
    await ui.click("check this wallet");
    await enterRestoreKey(`0x${"9".repeat(64)}`);
    await act(async () => { preview.resolve({ smartAccount: address, owner: address }); });
    assert.equal(ui.container.querySelector(".restore-preview"), null);
    assert.equal(ui.container.querySelector("[data-restore-funding]"), null);
    assert.equal(stopCalls, 0);
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
  });

  for (const change of ["chain", "session"] as const) it(`refuses restore when another tab changed the active ${change} for the same account`, async () => {
    let serverGrant = grant;
    globalThis.fetch = async input => {
      const path = String(input);
      if (path === "/api/grants") return json({ exists: true, grant: serverGrant });
      if (path === "/api/grants?wallet=perps") return perpsAnswer();
      if (path === "/api/auth/session") return json({ hosted: false, address: null });
      if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
      throw new Error(`Unexpected request: ${path}`);
    };
    await ui.render(React.createElement(Wallet));
    await ui.click("switch to another wallet");
    await enterRestoreKey();
    await ui.click("check this wallet");
    await acknowledge("I understand — real funds");
    await acknowledge("I understand restore first stops");
    serverGrant = change === "chain" ? { ...grant, chainId: 46630 } : { ...grant, sessionKeyAddress: `0x${"8".repeat(40)}` };
    await ui.click("Restore & arm 0x1111…1111");
    assert.equal(stopCalls, 0);
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
    assert.equal(loadRecoveryGrants("spot").length, 0);
    assert.equal(needsPermissionReplacement(grant), false);
    assert.match(ui.container.textContent!, /Couldn.t check your agent/);
    await ui.click("Try again");
    // A different browser's fresh server grant must win over this browser's
    // stale full grant, without deleting its owner recovery access.
    await ui.click("check this wallet");
    await acknowledge("I understand restore first stops");
    revoke = async () => { throw new Error("new permission revocation pending"); };
    await ui.click("Restore & arm 0x1111…1111");
    assert.equal(stopCalls, 1, "retry does not loop on the stale local grant");
    assert.equal(revokeCalls, 1);
    assert.equal(revokeWallets[0]?.chainId, serverGrant.chainId);
    assert.equal(needsPermissionReplacement(serverGrant), true);
    assert.equal(activeGrant.demoOwnerPrivateKey, grant.demoOwnerPrivateKey);
    assert.equal(mintCalls, 0);
  });

  for (const matchingOwner of [true, false]) it(`adopting a fresh legacy grant ${matchingOwner ? "retains only a proven owner key" : "refuses an unrelated saved owner key"}`, async () => {
    const owner = privateKeyToAccount(grant.demoOwnerPrivateKey as `0x${string}`);
    activeGrant = { ...grant, owner: owner.address, chainId: 46630, serialized: "old serialized permission", demoSessionPrivateKey: `0x${"6".repeat(64)}` };
    const serverGrant = { ...grant, owner: matchingOwner ? owner.address : address, demoOwnerPrivateKey: undefined, sessionKeyAddress: `0x${"8".repeat(40)}` };
    globalThis.fetch = async input => {
      const path = String(input);
      if (path === "/api/grants") return json({ exists: true, grant: serverGrant });
      if (path === "/api/grants?wallet=perps") return perpsAnswer();
      if (path === "/api/auth/session") return json({ hosted: false, address: null });
      if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
      throw new Error(`Unexpected request: ${path}`);
    };
    await ui.render(React.createElement(Wallet));
    if (matchingOwner) {
      renew = async options => {
        assert.equal(options.chainId, serverGrant.chainId);
        assert.equal(options.expectAccount, address);
        return { local: { ...serverGrant, sessionKeyAddress: `0x${"9".repeat(40)}` }, handoff: { ok: true } };
      };
      await acknowledge("I authorize revoking");
      await ui.click("revoke earlier permissions & re-sign");
      assert.equal(mintCalls, 1);
      assert.deepEqual(restoredKeys, [grant.demoOwnerPrivateKey]);
      assert.deepEqual(revokeWallets.map(w => w.chainId), [serverGrant.chainId]);
      assert.equal(needsPermissionReplacement(serverGrant), true);
      assert.equal(needsPermissionReplacement(activeGrant), false, "the current server permission is replaced, not stale local metadata");
      const recovery = loadRecoveryGrants("spot")[0]!;
      assert.equal(recovery.serialized, undefined);
      assert.equal(recovery.demoSessionPrivateKey, undefined);
      assert.equal(recovery.demoOwnerPrivateKey, undefined);
    } else {
      assert.match(ui.container.textContent!, /Use switch to another wallet below and paste the key in/);
      assert.equal(revokeCalls, 0);
      assert.equal(mintCalls, 0);
    }
    assert.equal(activeGrant.serialized, "old serialized permission", "full local recovery grant is untouched");
    assert.equal(activeGrant.demoOwnerPrivateKey, grant.demoOwnerPrivateKey);
  });

  it("resumes a stopped hosted Privy grant after reload, including an adopted second-browser grant", async () => {
    const owner = privateKeyToAccount(`0x${"7".repeat(64)}`);
    const did = "did:privy:recovery-test";
    const nonce = "historical-binding-nonce";
    const ownerSignature = await owner.signMessage({ message: bindingMessage({ version: "privy-did-owner-v1", origin: window.location.origin, nonce, owner: owner.address, smartAccount: address, chainId: 4663, did }) });
    activeGrant = { ...grant, owner: owner.address, demoOwnerPrivateKey: undefined, binding: { version: "privy-did-owner-v1", did, nonce, ownerSignature } };
    storedGrantAvailable = false; // Only the authenticated server supplied this grant.
    privyOwner = { account: owner, did };
    let exists = true;
    globalThis.fetch = async input => {
      const path = String(input);
      if (path === "/api/grants") return json({ exists, tenant: owner.address, ...(exists ? { grant: activeGrant } : {}) });
      if (path === "/api/grants?wallet=perps") return perpsAnswer();
      if (path === "/api/auth/session") return json({ hosted: true, address: owner.address });
      if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
      throw new Error(`Unexpected request: ${path}`);
    };
    stop = async () => {
      assert.equal(needsPermissionReplacement(activeGrant), true, "replacement intent survives even a crash immediately after DELETE");
      exists = false;
    };
    revoke = async () => { throw new Error("Pending revocation; check again"); };
    await ui.render(React.createElement(Wallet));
    // Stop alone must remain usable and leave a renewal route after refresh.
    stop = async () => { exists = false; };
    await ui.click("Stop agent now");
    assert.deepEqual(replacementStops, [{ wallet: "spot", tenant: owner.address, account: activeGrant.smartAccount, session: activeGrant.sessionKeyAddress }]);
    assert.equal(destructiveStops, 0, "stopping permission never deletes agent memory");
    await ui.remount(React.createElement(Wallet));
    assert.ok(ui.container.querySelector("#resign"));
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
    await ui.click("review and renew permission");
    stop = async () => {
      assert.equal(needsPermissionReplacement(activeGrant), true, "replacement intent is durable before DELETE");
      exists = false;
    };
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(exists, false);
    assert.equal(mintCalls, 0);
    await ui.remount(React.createElement(Wallet));
    assert.ok(ui.container.querySelector("#resign"), "the authenticated owner's renewal survives the missing server grant");
    assert.match(ui.container.textContent!, /this wallet isn't active/);
    revoke = async () => ({ transactionHash: `0x${"4".repeat(64)}` });
    renew = async () => ({ local: { ...activeGrant, sessionKeyAddress: `0x${"8".repeat(40)}` }, handoff: { ok: true } });
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(revokeCalls, 2, "the same owner can resume the pending revocation boundary");
    assert.equal(mintCalls, 1);
    assert.match(ui.container.textContent!, /Permission renewed/);
  });

  it("does not adopt a stopped saved grant from another hosted tenant or forged metadata", async () => {
    const a = privateKeyToAccount(`0x${"7".repeat(64)}`);
    const b = privateKeyToAccount(`0x${"8".repeat(64)}`);
    const did = "did:privy:original-owner";
    const nonce = "historical";
    activeGrant = { ...grant, owner: a.address, demoOwnerPrivateKey: undefined, binding: { version: "privy-did-owner-v1", did, nonce, ownerSignature: await a.signMessage({ message: bindingMessage({ version: "privy-did-owner-v1", origin: window.location.origin, nonce, owner: a.address, smartAccount: address, chainId: 4663, did }) }) } };
    privyOwner = { account: b, did: "did:privy:different-owner" };
    globalThis.fetch = async input => {
      const path = String(input);
      if (path === "/api/grants") return json({ exists: false, tenant: b.address });
      if (path === "/api/grants?wallet=perps") return perpsAnswer();
      if (path === "/api/auth/session") return json({ hosted: true, address: b.address });
      if (path === "/api/settings") return json({ values: { customTokens: [], basketSymbols: [] } });
      throw new Error(`Unexpected request: ${path}`);
    };
    await ui.render(React.createElement(Wallet));
    assert.equal(ui.container.querySelector("#resign"), null);
    activeGrant = { ...activeGrant, owner: b.address }; // Metadata alone is not authority.
    await ui.remount(React.createElement(Wallet));
    assert.equal(ui.container.querySelector("#resign"), null);
    assert.equal(revokeCalls, 0);
    assert.equal(mintCalls, 0);
  });

  for (const kind of ["legacy", "Privy"] as const) it(`${kind} renewal: the preflight and the mint decide over ONE snapshot, taken at the click before anything is stopped`, async () => {
    // THE RACE THIS CLOSES (perps slice 5b): the preflight was handed no
    // previous grant and no local copies, while the mint read storage itself
    // after the replacement journal was written, so the two could decide the
    // carried-perps question over different inputs and a refusal could land
    // only after the old permission was gone.
    useRenewalOwner(kind);
    const events: string[] = [];
    snapshot = wallet => { events.push(`snapshot ${wallet}`); snapshotWallets.push(wallet); return localSnapshot; };
    let checked: MintOptions | undefined;
    let minted: MintOptions | undefined;
    preflight = async (_signer, options) => { events.push("preflight"); checked = options; };
    stop = async () => { events.push("stop"); };
    revoke = async () => { events.push("revoke"); return { transactionHash: `0x${"4".repeat(64)}`, validNonceFrom: 9 }; };
    renew = async options => {
      events.push("mint");
      minted = options;
      return { local: { ...activeGrant, sessionKeyAddress: fixtureAddress(901) }, handoff: { ok: true } };
    };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.deepEqual(events, ["snapshot spot", "preflight", "stop", "revoke", "mint"], "one snapshot, before the preflight and the stop");
    assert.deepEqual(snapshotWallets, ["spot"], "this browser's grants for the wallet being renewed, read once");
    assert.ok(checked && minted);
    assert.equal(checked.localGrants, localSnapshot, "the preflight decides over the snapshot");
    assert.equal(minted.localGrants, checked.localGrants, "and the mint over the very same object, not a later read");
    // The server's view of the grant at this click, from the same account read
    // that verified it, and the same object on both sides.
    assert.equal((checked.previousGrant as { smartAccount?: string } | undefined)?.smartAccount, activeGrant.smartAccount);
    assert.equal(minted.previousGrant, checked.previousGrant);
    assert.equal(checked.purpose, "spot");
    assert.equal(minted.purpose, "spot");
    assert.equal(minted.minimumValidationNonce, 9);
    assert.match(ui.container.textContent!, /Permission renewed/);
  });

  /**
   * THE RENEWAL ENDS IN THE SAME POST AS THE RESTORE, held to the Perps
   * wallet: refused for another owner key, or for a Perps wallet it cannot
   * read. It asks first too, with the key it re-signs with, so a renewal the
   * POST would refuse leaves the running permission exactly as it was.
   */
  for (const [what, answer, said] of [
    ["while the Perps wallet cannot be read", () => json({ error: "Couldn't read your Perps wallet. Please try again." }, 503),
      /kept your existing permission unchanged\. Your Perps wallet could not be read, so this renewal cannot be checked against it\. Your current permission keeps running until it expires\. Try again in a moment; if it keeps failing, Kill all agents stops both wallets/],
    ["under another owner key than the Perps wallet's", () => json({ exists: true, grant: { owner: `0x${"9".repeat(40)}`, purpose: "perps" } }),
      /kept your existing permission unchanged\. Your Perps wallet uses another owner key, and both of a login's wallets must use the same one, so the renewed permission would be refused\./],
  ] as const) for (const kind of ["legacy", "Privy"] as const) it(`${kind} renewal ${what}: refused before its fee check, preflight, stop, revocation or signature`, async () => {
    useRenewalOwner(kind);
    perpsAnswer = answer;
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    const before = storageSnapshot();
    await ui.click("revoke earlier permissions & re-sign");
    assertExistingPermissionKept(before);
    assert.equal(preflightCalls, 0);
    assert.deepEqual(fundingChecks, [], "never told to send ETH for a renewal that cannot land");
    assert.deepEqual(replacementStops, [], "no stop names any wallet");
    assert.match(ui.container.textContent!, said);
  });

  it("A PRIVY RENEWAL WHOSE CONNECTED EMBEDDED WALLET IS NOT THIS AGENT'S OWNER is refused by the preflight, in its own words; the Perps wallet is never blamed or asked", async () => {
    const owner = useRenewalOwner("Privy");
    perpsAnswer = () => json({ exists: true, tenant: owner.address, grant: { owner: owner.address, purpose: "perps" } });
    // Another Privy login's embedded wallet, connected in this browser.
    const other = privateKeyToAccount(`0x${"8".repeat(64)}`);
    privyOwner = { account: other, did: "did:privy:someone-else" };
    preflight = async (signer) => { throw new Error(`refusing to sign: this owner derives ${signer.address}, not ${owner.address}. Re-signing needs the same owner the agent was created with.`); };
    const asked: string[] = [];
    const fetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => { asked.push(String(input)); return fetch(input, init); };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    const before = storageSnapshot();
    await ui.click("revoke earlier permissions & re-sign");
    assertExistingPermissionKept(before);
    assert.equal(asked.includes("/api/grants?wallet=perps"), false, "the Perps wallet is not asked about another login's signer");
    assert.match(ui.container.textContent!, /refusing to sign: this owner derives/);
    assert.doesNotMatch(ui.container.textContent!, /Your Perps wallet/);
  });

  for (const kind of ["legacy", "Privy"] as const) it(`${kind} renewal under the Perps wallet's own owner key goes ahead`, async () => {
    const owner = useRenewalOwner(kind);
    perpsAnswer = () => json({ exists: true, grant: { owner: owner.address.toLowerCase(), purpose: "perps" } });
    renew = async () => ({ local: { ...activeGrant, sessionKeyAddress: fixtureAddress(903) }, handoff: { ok: true } });
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(stopCalls, 1);
    assert.equal(mintCalls, 1);
    assert.match(ui.container.textContent!, /Permission renewed/);
  });

  it("a renewal whose server grant was already stopped hands the signer null (holds none), never 'not read'", async () => {
    // null and undefined are different answers to priorPerpFor: null is the
    // server saying it holds nothing (the browser's copy may carry a key, as
    // after a kill); undefined is unread, which fails closed.
    let exists = true;
    const fetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => String(input) === "/api/grants" ? json(exists ? { exists, grant: activeGrant } : { exists }) : fetch(input, init);
    let minted: MintOptions | undefined;
    renew = async options => { minted = options; return { local: { ...activeGrant, sessionKeyAddress: fixtureAddress(902) }, handoff: { ok: true } }; };
    await ui.render(React.createElement(Wallet));
    exists = false;
    await acknowledge("I authorize revoking");
    await ui.click("revoke earlier permissions & re-sign");
    assert.equal(mintCalls, 1);
    assert.equal(minted?.previousGrant, null);
  });

  for (const purpose of ["perps", "options"] as const) it(`a grant naming the ${purpose} wallet is refused on this Spot screen before anything is read, stopped, revoked or signed`, async () => {
    // THE PATH THIS CLOSES (perps slice 5b review): renewKey followed whatever
    // wallet the grant named, but its account read is Spot's GET /api/grants
    // and its revocation derives the owner's Kernel account at index 0. A
    // paper Perps grant renewed here was asked for ETH it never holds, or, with
    // some, had its stop accepted and then failed revocation against an
    // account its owner key does not control. The Perps renewal, with D6's
    // exemption (perps-renewal.test.ts), is the Perps desk's; this screen
    // refuses. A wallet this build does not know is refused the same way.
    activeGrant = { ...grant, purpose, grantFeatures: [], grantTokens: [] } as unknown as StoredGrant;
    const reads: string[] = [];
    const fetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => { reads.push(String(input)); return fetch(input, init); };
    await ui.render(React.createElement(Wallet));
    await acknowledge("I authorize revoking");
    const before = storageSnapshot();
    const mounted = reads.length;
    await ui.click("revoke earlier permissions & re-sign");
    assert.deepEqual(reads.slice(mounted), [], "not even the account is read for it");
    assertExistingPermissionKept(before);
    assert.equal(preflightCalls, 0, "nothing is checked for signing");
    assert.deepEqual(fundingChecks, [], "no ETH is asked of it");
    assert.deepEqual(replacementStops, [], "no stop names any wallet");
    assert.deepEqual(snapshotWallets, [], "and no wallet's local grants are read");
    assert.match(ui.container.textContent!, /This attempt kept your existing permission unchanged/);
    if (purpose === "perps") assert.match(ui.container.textContent!, /A Perps wallet is not renewed from this screen\. Nothing was stopped or signed\./);
  });
});

/**
 * A STOP AND A NEW PERMISSION DO NOT CROSS (world/logic/renewal-on.ts). The hook
 * itself is pressed here, as any drawing presses it, so that nothing rests on a
 * button being dead.
 */
// ── The hook alone, on a page that draws nothing ────────────────────────────
let hook: ReturnType<SpotGrant>;
/** The page's own way to ask, where it has one. */
let asks: ((question: string) => Promise<boolean>) | undefined;
/** Every phase the page was told to draw, in order. */
let phases: string[] = [];
const Page = () => { hook = useSpotGrant({ ask: asks }); phases.push(hook.phase); return null; };
const settle = () => act(async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); });
const press = async (what: () => unknown) => { await act(async () => { void what(); }); await settle(); };
const typed = (value: string) => ({ target: { value } }) as React.ChangeEvent<HTMLInputElement>;
beforeEach(() => { asks = undefined; phases = []; });

describe("a stop and a new permission do not cross", () => {
  type StopAll = ReturnType<typeof import("../world/logic/useStopAll")["useStopAll"]>;
  let gates: typeof import("../world/logic/renewal-on");
  let marks: typeof import("../world/logic/stop-mark");
  let all: typeof import("../world/logic/useStopAll");
  let stopAll: StopAll, posted: number;
  /** What the server says to a grant that is handed over again (re-arming). */
  let rearmed: () => Response | Promise<Response>;
  const All = () => { stopAll = all.useStopAll({ session: { hosted: false, address: null } }); return null; };
  /** Somebody touches the rope in another tab: all this tab can see of it is the mark. */
  const askedElsewhere = (at = Date.now()) => marks.writeMark({ account: address, session: grant.sessionKeyAddress, chainId: 4663, at });
  const WAIT = /^A stop is on its way, so nothing was signed\. Try again once it is through, or taken back\.$/;
  const STOPPED_FIRST = /A stop was asked for meanwhile, so no new permission was started\.$/;

  before(() => {
    gates = logic("../world/logic/renewal-on") as typeof gates;
    marks = logic("../world/logic/stop-mark") as typeof marks;
    all = logic("../world/logic/useStopAll") as typeof all;
  });
  beforeEach(() => {
    posted = 0;
    rearmed = () => json({ ok: true });
    activeGrant = { ...grant, serialized: "signed" };
    renew = async () => ({ local: { ...activeGrant, sessionKeyAddress: `0x${"8".repeat(40)}` }, handoff: { ok: true } });
    const fetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      if (String(input) === "/api/grants" && init?.method === "POST") { posted++; return rearmed(); }
      return fetch(input, init);
    };
  });
  afterEach(async () => {
    all.resetStopFenceForTest();
    const shut = [gates.renewalOn(), gates.stopOn()];
    // Taken down first: a page left standing reads its balances for ever, and a red check would hang instead of failing.
    await ui.render(null);
    assert.deepEqual(shut, [false, false], "no gate stays shut behind a test");
  });

  /** Every way into a running permission, made ready up to its last press. */
  const presses = {
    renew: async () => { await press(() => hook.setRenewalAck(true)); return () => hook.renewKey(); },
    restore: async () => {
      await press(() => hook.switchWallet());
      await press(() => hook.typeRestoreKey(typed(grant.demoOwnerPrivateKey!)));
      await press(() => hook.checkOwnerKey());
      await press(() => { hook.setMainnetAck(true); hook.setRestoreRevocationAck(true); });
      return () => hook.onRestore();
    },
    "switch on again": async () => () => hook.reArm(),
    create: async () => {
      privyOwner = { account: privateKeyToAccount(`0x${"7".repeat(64)}`), did: "did:privy:another" };
      await press(() => { hook.switchWallet(); hook.setMainnetAck(true); });
      return () => hook.onCreate();
    },
  } as const;
  const open = async (way: keyof typeof presses) => { await ui.render(React.createElement(Page)); return presses[way](); };
  const nothing = () => assert.deepEqual([stopCalls, revokeCalls, mintCalls, posted], [0, 0, 0, 0]);
  /** What each way does once nothing stands in it: stops, revocations, signatures, hand-overs. */
  const does = { renew: [1, 1, 1, 0], restore: [1, 1, 1, 0], "switch on again": [0, 0, 0, 1], create: [0, 0, 1, 0] } as const;

  for (const way of Object.keys(presses) as (keyof typeof presses)[]) {
    it(`${way}: the rope waits from the press until it is over`, async () => {
      const wait = deferred<void>();
      if (way === "switch on again") rearmed = async () => { await wait.promise; return json({ ok: true }); };
      else if (way === "create") { const sign = renew; renew = async options => { await wait.promise; return sign(options); }; }
      else stop = () => wait.promise;
      const go = await open(way);
      assert.equal(gates.renewalOn(), false, "getting ready holds nothing up");
      await press(go);
      assert.equal(gates.renewalOn(), true);
      await press(() => wait.resolve());
      assert.equal(gates.renewalOn(), false);
      assert.deepEqual([stopCalls, revokeCalls, mintCalls, posted], does[way]);
    });

    it(`${way}: nothing begins while a stop counts or waits for its answer, here or in another tab, nor while every agent is being stopped`, async () => {
      const go = await open(way);
      const over = gates.stopBegins();
      try { await press(go); } finally { over(); }
      nothing(); assert.match(hook.error ?? "", WAIT);
      askedElsewhere(Date.now() - 34_000);
      await press(go);
      nothing(); assert.match(hook.error ?? "", WAIT);
      assert.deepEqual([hook.status, hook.renewing, hook.reArming], [null, false, false]);
      // Taken back over there: nothing stands in the way any more.
      marks.clearMark();
      await press(go);
      assert.deepEqual([stopCalls, revokeCalls, mintCalls, posted], does[way]);
    });
  }

  it("nor while every agent is being stopped, and afterwards it can", async () => {
    const go = await open("renew");
    await ui.render(React.createElement(React.Fragment, null, React.createElement(Page), React.createElement(All)));
    await press(() => hook.setRenewalAck(true));
    const answer = deferred<Response>();
    const fetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => init?.method === "DELETE" ? answer.promise : fetch(input, init);
    await press(() => stopAll.openReview());
    await press(() => stopAll.stop());
    assert.equal(all.currentStopFence().pending, 1);
    await press(() => hook.renewKey());
    nothing(); assert.match(hook.error ?? "", WAIT);
    await press(() => answer.resolve(json({ error: "It is still running." }, 503)));
    await press(() => hook.renewKey());
    assert.equal(mintCalls, 1);
    void go;
  });

  it("a stop that was asked for long ago holds nothing up: its answer is overdue, and it can only ever end the old permission", async () => {
    const go = await open("renew");
    askedElsewhere(Date.now() - 36_000);
    await press(go);
    assert.equal(mintCalls, 1);
    assert.equal(hook.renewed, true);
  });

  for (const [how, end] of [
    ["refused before anything", () => { preflight = async () => { throw new Error("no"); }; }],
    ["not stopped", () => { stop = async () => { throw new Error("no"); }; }],
    ["not revoked", () => { revoke = async () => { throw new Error("no"); }; }],
    ["not signed", () => { renew = async () => { throw new Error("no"); }; }],
    ["not taken by the server", () => { renew = async () => ({ local: activeGrant, handoff: { ok: false, error: "no" } }); }],
  ] as const) it(`a renewal that is ${how} lets go of the rope all the same`, async () => {
    end();
    const go = await open("renew");
    await press(go);
    assert.match(hook.error ?? "", /no$/);
    assert.equal(gates.renewalOn(), false);
  });

  it("a page that is left in the middle lets go of the rope, and a stop asked for then wins", async () => {
    const receipt = deferred<unknown>();
    revoke = () => receipt.promise;
    const go = await open("renew");
    await press(go);
    assert.equal(gates.renewalOn(), true);
    await ui.render(null);
    assert.equal(gates.renewalOn(), false);
    askedElsewhere();
    await press(() => receipt.resolve({ transactionHash: `0x${"4".repeat(64)}`, validNonceFrom: 9 }));
    assert.deepEqual([revokeCalls, mintCalls], [1, 0]);
  });

  it("stopping and revoking from this very page hold the rope as well", async () => {
    for (const revoking of [false, true]) {
      const wait = deferred<void>();
      stop = () => wait.promise;
      await ui.remount(React.createElement(Page));
      await press(() => hook.setRevokeAck(true));
      await press(() => hook.stopOrRevoke(revoking));
      assert.equal(gates.renewalOn(), true);
      await press(() => wait.resolve());
      assert.equal(gates.renewalOn(), false);
    }
  });

  describe("somebody asks for a stop in the middle", () => {
    it("before anything was changed: this attempt changes nothing", async () => {
      for (const way of ["renew", "restore"] as const) {
        preflight = async () => { askedElsewhere(); };
        fundingCheck = async () => { if (way === "restore") askedElsewhere(); };
        await ui.remount(null);
        marks.clearMark();
        const before = storageSnapshot();
        const go = await open(way);
        await press(go);
        nothing();
        marks.clearMark();
        assert.deepEqual(storageSnapshot(), before);
        assert.match(hook.error ?? "", STOPPED_FIRST);
      }
    });

    it("while the old permission is being revoked: nothing new is signed", async () => {
      for (const way of ["renew", "restore"] as const) {
        revokeCalls = 0; mintCalls = 0;
        revoke = async () => { askedElsewhere(); return { transactionHash: `0x${"4".repeat(64)}`, validNonceFrom: 9 }; };
        await ui.remount(null);
        marks.clearMark();
        const go = await open(way);
        await press(go);
        assert.deepEqual([revokeCalls, mintCalls, hook.renewed], [1, 0, false]);
        assert.match(hook.error ?? "", STOPPED_FIRST);
      }
      assert.match(hook.error ?? "", /^A stop was asked for/);
    });

    it("while the owner signs: the signer asks once more, and nothing is saved or sent", async () => {
      for (const way of ["renew", "restore", "create"] as const) {
        renew = async options => { askedElsewhere(); options.assertCurrent!(); throw new Error("the signer went on"); };
        await ui.remount(null);
        marks.clearMark();
        const go = await open(way);
        await press(go);
        assert.match(hook.error ?? "", STOPPED_FIRST, way);
      }
    });

    it("signed and kept in this browser, but not sent: the reason is the stop, not the connection", async () => {
      for (const way of ["renew", "restore", "create"] as const) {
        // As postGrant answers when its own last check refuses (lib/session.ts).
        renew = async options => {
          askedElsewhere();
          try { options.assertCurrent!(); } catch { return { local: activeGrant, handoff: { ok: false, error: "couldn't reach the server to hand over the grant" } }; }
          throw new Error("the signer went on");
        };
        await ui.remount(null);
        marks.clearMark();
        const go = await open(way);
        await press(go);
        assert.match(hook.error ?? "", STOPPED_FIRST, way);
        assert.equal(hook.serverArmed, false);
      }
    });

    it("sent already: nobody can say which came first, and it says that", async () => {
      for (const way of ["renew", "restore", "create"] as const) {
        renew = async options => { options.assertCurrent!(); askedElsewhere(); return { local: activeGrant, handoff: { ok: true } }; };
        await ui.remount(null);
        marks.clearMark();
        const go = await open(way);
        await press(go);
        assert.match(hook.error ?? "", /^A stop was asked for while this permission was on its way to the server, so it may be running\./, way);
      }
    });

    it("every agent is stopped from elsewhere in this tab: the same", async () => {
      renew = async options => {
        const fetch = globalThis.fetch;
        globalThis.fetch = async (input, init) => init?.method === "DELETE" ? json({ ok: true }) : fetch(input, init);
        await stopAll.stop();
        options.assertCurrent!();
        throw new Error("the signer went on");
      };
      await ui.render(React.createElement(React.Fragment, null, React.createElement(Page), React.createElement(All)));
      await press(() => { hook.setRenewalAck(true); stopAll.openReview(); });
      await press(() => hook.renewKey());
      assert.match(hook.error ?? "", STOPPED_FIRST);
      assert.equal(all.currentStopFence().pending, 0, "it was answered long before, and still counts");
    });
  });
});

describe("coming back to the page, closing it, and throwing a wallet away", () => {
  const theirs = `0x${"a".repeat(40)}`, newKey = `0x${"8".repeat(40)}` as const, otherKey = `0x${"9".repeat(40)}` as const;
  /** What the server says about the account, and who is signed in here. */
  let account: () => unknown, who: () => { hosted: boolean; address: string | null };
  /** What the server says to a permission handed over again, and to one thrown away. */
  let rearmed: () => Response | Promise<Response>, dropped: () => Response | Promise<Response>;
  let reads: number, posted: number, thrown: number, questions: string[];
  const live = () => ({ exists: true, grant: activeGrant, tenant: who().address });
  const comeBack = () => press(() => document.dispatchEvent(new Event("visibilitychange")));
  const closes = () => { const e = new ui.dom.window.Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
  const signedInAs = (address: string) => { who = () => ({ hosted: true, address }); };
  const open = async () => { await ui.remount(React.createElement(Page)); await settle(); assert.equal(hook.phase, "ready"); phases = []; };
  const MOMENT = "One moment. What you pressed before is still on its way.";

  beforeEach(() => {
    reads = posted = thrown = 0; questions = [];
    activeGrant = { ...grant, serialized: "signed" };
    who = () => ({ hosted: false, address: null });
    account = live;
    rearmed = dropped = () => json({ ok: true });
    renew = async () => { activeGrant = { ...activeGrant, sessionKeyAddress: newKey }; return { local: activeGrant, handoff: { ok: true } }; };
    window.confirm = question => { questions.push(question!); return true; };
    const fetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const path = String(input);
      if (path === "/api/auth/session") return json(who());
      if (path === "/api/grants/discard") { thrown++; return dropped(); }
      if (path !== "/api/grants") return fetch(input, init);
      if (init?.method === "POST") { posted++; return rearmed(); }
      reads++;
      const said = await account();
      return said instanceof Response ? said : json(said);
    };
  });
  // A page left standing reads its balances for ever, and a red check would hang instead of failing.
  afterEach(() => ui.render(null));

  /** Everything this page signs or sends: ready for its press, what holds it up, and what shows that it went through. */
  const ways: Record<string, { ready?: () => unknown; go: () => unknown; hold: (wait: Promise<unknown>) => void; over: () => void }> = {
    "a renewal": {
      ready: () => hook.setRenewalAck(true), go: () => hook.renewKey(), hold: wait => { revoke = async () => { await wait; return { transactionHash: "0x4", validNonceFrom: 9 }; }; },
      over: () => assert.deepEqual([hook.renewed, hook.serverArmed, hook.grant?.sessionKeyAddress, mintCalls], [true, true, newKey, 1]),
    },
    "a stop": {
      go: () => hook.stopOrRevoke(false), hold: wait => { stop = async () => { await wait; account = () => ({ exists: false, tenant: null }); }; },
      over: () => assert.deepEqual([hook.serverArmed, hook.securityMessage?.slice(0, 22), stopCalls], [false, "Stop request accepted.", 1]),
    },
    "a revocation": {
      ready: () => hook.setRevokeAck(true), go: () => hook.stopOrRevoke(true), hold: wait => { revoke = async () => { await wait; return { transactionHash: "0x4", validNonceFrom: 9 }; }; },
      over: () => { assert.match(hook.securityMessage!, /revoked on-chain/); assert.equal(revokeCalls, 1); },
    },
    "switching on again": {
      go: () => hook.reArm(), hold: wait => { rearmed = async () => { await wait; return json({ ok: true }); }; },
      over: () => assert.deepEqual([hook.serverArmed, posted, hook.error], [true, 1, null]),
    },
    "restoring another wallet": {
      ready: async () => { hook.switchWallet(); hook.typeRestoreKey(typed(grant.demoOwnerPrivateKey!)); }, go: () => hook.onRestore(), hold: wait => { revoke = async () => { await wait; return { transactionHash: "0x4", validNonceFrom: 9 }; }; },
      over: () => assert.deepEqual([hook.serverArmed, hook.grant?.sessionKeyAddress, mintCalls, hook.switching, hook.error], [true, newKey, 1, false, null]),
    },
    "a new wallet": {
      ready: () => { privyOwner = { account: privateKeyToAccount(`0x${"7".repeat(64)}`), did: "did:privy:another" }; hook.switchWallet(); hook.setMainnetAck(true); }, go: () => hook.onCreate(),
      hold: wait => { const sign = renew; renew = async options => { await wait; return sign(options); }; },
      over: () => assert.deepEqual([hook.serverArmed, hook.grant?.sessionKeyAddress, mintCalls, hook.error], [true, newKey, 1, null]),
    },
    "throwing away": {
      go: () => hook.discard(), hold: wait => { dropped = async () => { await wait; account = () => ({ exists: false, tenant: null }); return json({ ok: true, paperReset: "queued" }); }; },
      over: () => assert.deepEqual([hook.grant, thrown, hook.error, storedGrantAvailable], [null, 1, null, false]),
    },
  };

  for (const [name, way] of Object.entries(ways)) it(`${name}: the page stays as it is when its owner comes back in the middle, closing it is asked about, and nothing else begins`, async () => {
    const wait = deferred<void>();
    way.hold(wait.promise);
    await open();
    if (way.ready) await press(way.ready);
    if (hook.restoreKey) { await press(() => hook.checkOwnerKey()); await press(() => { hook.setMainnetAck(true); hook.setRestoreRevocationAck(true); }); }
    assert.equal(closes(), false, "nothing is on its way yet");
    await press(way.go);
    assert.equal(hook.working, true);
    assert.equal(closes(), true);
    const before = [reads, stopCalls, revokeCalls, mintCalls, posted, thrown, questions.length];
    await comeBack();
    await press(() => hook.tryAccountAgain());
    await press(() => hook.discard());
    await press(() => hook.reArm());
    await press(() => { hook.setRevokeAck(true); hook.setRenewalAck(true); });
    await press(() => hook.stopOrRevoke(false));
    await press(() => hook.stopOrRevoke(true));
    await press(() => hook.renewKey());
    assert.deepEqual([reads, stopCalls, revokeCalls, mintCalls, posted, thrown, questions.length], before);
    // The buttons for these are dead while a stop or a renewal is on its way. During anything else they answer in words.
    assert.deepEqual([hook.error, hook.securityError], hook.renewing || hook.securityBusy ? [null, null] : [MOMENT, MOMENT]);
    await press(() => wait.resolve());
    assert.deepEqual([hook.working, closes()], [false, false]);
    assert.deepEqual([...new Set(phases)], ["ready"], "never taken away, not for a moment");
    way.over();
    // What came back in the middle is made good afterwards, once. What was thrown away is not looked up again.
    assert.equal(reads - before[0]!, name === "throwing away" ? 0 : 1);
  });

  it("a renewal that breaks off after the stop is followed by what the server says then, and keeps its own words", async () => {
    for (const [runs, armed] of [[true, true], [false, false]] as const) {
      const wait = deferred<void>();
      revoke = async () => { await wait.promise; throw new Error("The network did not answer."); };
      await open();
      await press(() => hook.setRenewalAck(true));
      await press(() => hook.renewKey());
      await comeBack();
      account = () => runs ? live() : { exists: false, tenant: null };
      await press(() => wait.resolve());
      assert.deepEqual([hook.serverArmed, hook.renewed, hook.grant?.sessionKeyAddress], [armed, false, grant.sessionKeyAddress]);
      assert.equal(hook.error, "The service accepted the stop request. The network did not answer.");
      assert.deepEqual([...new Set(phases)], ["ready"]);
    }
  });

  for (const middle of [true, false]) it(`an answer from before a renewal never stands over it, when it comes ${middle ? "in the middle" : "after its end"}`, async () => {
    const wait = deferred<void>(), receipt = deferred<void>(), late = deferred<unknown>();
    const answer = () => press(() => late.resolve({ exists: false, tenant: null }));
    rearmed = async () => { await wait.promise; return json({ ok: true }); };
    revoke = async () => { await receipt.promise; return { transactionHash: "0x4", validNonceFrom: 9 }; };
    await open();
    await press(() => hook.reArm());
    await comeBack();
    account = () => late.promise;
    await press(() => wait.resolve());
    account = live;
    assert.equal(hook.phase, "ready", "it is read behind what stands there");
    const before = reads;
    await press(() => hook.setRenewalAck(true));
    await press(() => hook.renewKey());
    if (middle) await answer();
    assert.deepEqual([hook.renewing, hook.serverArmed, hook.phase], [true, true, "ready"]);
    await press(() => receipt.resolve());
    assert.deepEqual([hook.renewed, hook.serverArmed, hook.grant?.sessionKeyAddress], [true, true, newKey]);
    if (!middle) await answer();
    assert.deepEqual([hook.renewed, hook.serverArmed, hook.grant?.sessionKeyAddress], [true, true, newKey]);
    assert.equal(reads - before, 2, "the renewal's own check, and the one that was owed");
  });

  it("the read afterwards, which nobody pressed for, takes nothing away when it is not answered; a login that changed does", async () => {
    signedInAs(theirs);
    for (const [answer, phase, renewed] of [
      [() => { account = () => json({ error: "down" }, 503); }, "ready", true],
      [() => { who = () => { throw new Error("offline"); }; }, "ready", true],
      [() => { account = () => { signedInAs(address); return { exists: false, tenant: null }; }; }, "failed", true],
      [() => { signedInAs(address); account = () => ({ exists: false, tenant: address }); }, "ready", false],
    ] as const) {
      signedInAs(theirs);
      account = live;
      const wait = deferred<void>();
      revoke = async () => { await wait.promise; return { transactionHash: "0x4", validNonceFrom: 9 }; };
      await open();
      await press(() => hook.setRenewalAck(true));
      await press(() => hook.renewKey());
      await comeBack();
      answer();
      await press(() => wait.resolve());
      assert.deepEqual([hook.phase, hook.renewed], [phase, renewed]);
      if (phase === "ready") assert.equal(hook.grant?.sessionKeyAddress, renewed ? newKey : undefined);
    }
  });

  describe("what was typed", () => {
    const type = async (network = true) => {
      await press(() => hook.set("perTradeUsdg")(typed("75")));
      await press(() => hook.set("dailyUsdg")(typed("nine")));
      await press(() => { if (network) hook.moveChain({ target: { checked: true } } as React.ChangeEvent<HTMLInputElement>); hook.setAutonomousTrencher(true); });
      await press(() => { hook.setMainnetAck(true); hook.setRenewalAck(true); hook.setRevokeAck(true); hook.setRestoreRevocationAck(true); hook.setReveal(true); hook.setAck(true); hook.typeRestoreKey(typed("0xabc")); });
      await press(() => hook.setRestoreRevocationAck(true));
    };
    const form = () => [hook.caps.perTradeUsdg, hook.capShown("dailyUsdg"), hook.capsInputInvalid, hook.chainId, hook.autonomousTrencher];
    const ticks = () => [hook.renewalAck, hook.revokeAck, hook.restoreRevocationAck];
    const TYPED = [75, "nine", true, 46630, true], SIGNED = [50, "500", false, 4663, false];

    it("stays over a return to the page, and over a read that failed and was tried again", async () => {
      signedInAs(theirs);
      await open();
      assert.deepEqual(form(), SIGNED);
      await type();
      await comeBack();
      assert.deepEqual([...phases].filter((p, i) => p !== phases[i - 1]).slice(-2), ["checking", "ready"], "a return is checked before anything can be signed");
      for (const _ of [1, 2]) {
        assert.deepEqual([form(), ticks(), hook.mainnetAck, hook.capError, hook.restoreKey], [TYPED, [true, true, true], true, "That is not a number I can read.", "0xabc"]);
        account = () => json({ error: "down" }, 503);
        await comeBack();
        assert.equal(hook.phase, "failed");
        account = live;
        await press(() => hook.tryAccountAgain());
        assert.equal(hook.phase, "ready");
      }
      assert.deepEqual([form(), ticks()], [TYPED, [true, true, true]]);
    });

    it("goes with the permission it was typed for", async () => {
      signedInAs(theirs);
      for (const network of [true, false]) {
        activeGrant = { ...grant, serialized: "signed" };
        await open();
        await type(network);
        activeGrant = { ...activeGrant, sessionKeyAddress: otherKey, caps: { ...activeGrant.caps, perTradeUsdg: 20 } };
        await comeBack();
        assert.deepEqual([form(), ticks(), hook.capError], [[20, "500", false, 4663, false], [false, false, false], ""]);
        assert.equal(hook.restoreKey, "0xabc", "the login is the same");
      }
    });

    it("a choice made for the old permission is not shown for the one it became", async () => {
      await open();
      await press(() => { hook.setAutonomousTrencher(true); hook.setRenewalAck(true); });
      assert.equal(hook.autonomousTrencher, true);
      await press(() => hook.renewKey());
      assert.deepEqual([hook.renewed, hook.grant?.grantFeatures, hook.autonomousTrencher], [true, [], false]);
    });

    it("goes with the login, whatever that one has, and so does everything that was said or shown to it", async () => {
      storedGrantAvailable = false;
      account = () => ({ exists: false, tenant: null });
      await open();
      const first = form();
      assert.notDeepEqual(first, SIGNED);
      storedGrantAvailable = true;
      for (const has of ["nothing", "one of its own"] as const) {
        signedInAs(theirs);
        activeGrant = { ...grant, serialized: "signed" };
        account = live;
        await open();
        await type();
        preflight = async () => { throw new Error("no"); };
        await press(() => hook.set("dailyUsdg")(typed("90")));
        await press(() => hook.renewKey());
        assert.match(hook.error!, /no$/);
        signedInAs(address);
        const server = { ...grant, smartAccount: fixtureAddress(77), sessionKeyAddress: otherKey, demoOwnerPrivateKey: undefined, caps: { ...grant.caps, perTradeUsdg: 30 } };
        account = () => has === "nothing" ? { exists: false, tenant: address } : { exists: true, tenant: address, grant: server };
        await comeBack();
        assert.deepEqual([hook.phase, hook.grant?.smartAccount], ["ready", has === "nothing" ? undefined : server.smartAccount]);
        assert.deepEqual([ticks(), hook.mainnetAck, hook.error, hook.restoreKey, hook.reveal, hook.ack, hook.preview, hook.capError], [[false, false, false], false, null, "", false, false, null, ""]);
        // Not the limits saved in this browser either: those are the other login's.
        assert.deepEqual(form(), has === "nothing" ? first : [30, "500", false, 4663, false]);
      }
    });

    it("goes with the login, and so does a key that is still being looked at, and the form it was typed into", async () => {
      signedInAs(theirs);
      await open();
      await press(() => hook.switchWallet());
      await press(() => hook.typeRestoreKey(typed(grant.demoOwnerPrivateKey!)));
      const looked = deferred<{ smartAccount: string; owner: string }>();
      previewOwner = () => looked.promise;
      await press(() => hook.checkOwnerKey());
      assert.deepEqual([hook.previewing, hook.switching], [true, true]);
      signedInAs(address);
      account = () => ({ exists: false, tenant: address });
      await comeBack();
      await press(() => looked.resolve({ smartAccount: address, owner: address }));
      assert.deepEqual([hook.preview, hook.previewing, hook.restoreKey, hook.switching], [null, false, "", false]);
    });

    it("stays with whoever typed it before signing in here", async () => {
      storedGrantAvailable = false;
      who = () => ({ hosted: true, address: null });
      account = () => ({ exists: false, tenant: null });
      await open();
      await press(() => hook.set("perTradeUsdg")(typed("75")));
      await press(() => { hook.setMainnetAck(true); hook.typeRestoreKey(typed("0xabc")); });
      signedInAs(theirs);
      account = () => ({ exists: false, tenant: theirs });
      await comeBack();
      assert.deepEqual([hook.session?.address, hook.caps.perTradeUsdg, hook.capShown("perTradeUsdg"), hook.mainnetAck, hook.restoreKey], [theirs, 75, "75", true, "0xabc"]);
      // An agent that was there already brings its own limits.
      account = live;
      await comeBack();
      assert.deepEqual([hook.caps.perTradeUsdg, hook.restoreKey], [50, "0xabc"]);
    });

    it("another tab that changed the permission is noticed at the press: nothing is signed, and the form is that one's", async () => {
      await open();
      await type();
      await press(() => hook.set("dailyUsdg")(typed("90")));
      activeGrant = { ...activeGrant, sessionKeyAddress: otherKey };
      await press(() => hook.renewKey());
      assert.deepEqual([hook.phase, mintCalls, stopCalls], ["failed", 0, 0]);
      await press(() => hook.tryAccountAgain());
      assert.deepEqual([hook.phase, form(), ticks()], ["ready", SIGNED, [false, false, false]]);
    });
  });

  it("a sign-in in the middle never reloads the page under what is on its way; before and after, it does", async () => {
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: ui.dom.window.sessionStorage });
    try {
      const reloaded = () => { const was = sessionStorage.getItem("merrymen.grant.signinReloadAt") !== null; sessionStorage.clear(); return was; };
      const signIn = () => press(() => window.dispatchEvent(new Event("merrymen:signed-in")));
      const wait = deferred<void>();
      storedGrantAvailable = false;
      account = () => ({ exists: false, tenant: null });
      revoke = async () => { await wait.promise; throw new Error("no"); };
      await open();
      await press(() => hook.typeRestoreKey(typed(grant.demoOwnerPrivateKey!)));
      await press(() => hook.checkOwnerKey());
      await press(() => { hook.setMainnetAck(true); hook.setRestoreRevocationAck(true); });
      await signIn();
      assert.equal(reloaded(), true);
      await press(() => hook.onRestore());
      assert.equal(hook.working, true);
      await signIn();
      assert.equal(reloaded(), false);
      const before = reads;
      await press(() => wait.resolve());
      assert.deepEqual([hook.error, reads - before], ["no", 1]);
      await signIn();
      assert.equal(reloaded(), true);
    } finally { Reflect.deleteProperty(globalThis, "sessionStorage"); }
  });

  describe("a question on the page itself", () => {
    let answer: ReturnType<typeof deferred<boolean>>;
    const CHANGED = "Something changed while the question stood, so nothing was discarded. Check the wallet, then try again.";
    beforeEach(() => {
      asks = question => { questions.push(question); answer = deferred<boolean>(); return answer.promise; };
      window.confirm = () => { throw new Error("the browser's own box"); };
    });

    it("is put in the same words, one after the other, and only a yes to each throws the wallet away", async () => {
      signedInAs(theirs);
      activeGrant = { ...activeGrant, demoOwnerPrivateKey: undefined };
      for (const yes of [[false], [true, false], [true, true]]) {
        questions = [];
        await open();
        await press(() => hook.discard());
        for (const word of yes) await press(() => answer.resolve(word));
        assert.equal(questions.length, yes.length);
        assert.match(questions[0]!, /^This wallet still holds 71\.58 USDG\.\n\nDiscarding it here does NOT move the funds/);
        if (yes[0]) assert.match(questions[1]!, /^Starting over forgets the signed key, and your account address does not change\./);
        assert.equal(thrown, yes.every(Boolean) ? 1 : 0);
        // It is answered: the next return is checked before anything is shown again.
        phases = [];
        await comeBack();
        assert.ok(phases.includes("checking"));
      }
    });

    it("that is taken away with an error is a no", async () => {
      asks = async question => { questions.push(question); throw new Error("the paper is gone"); };
      await open();
      await press(() => hook.discard());
      assert.deepEqual([questions.length, thrown, hook.error], [1, 0, null]);
    });

    it("stands when its owner comes back to it, with the account read again behind it", async () => {
      await open();
      await press(() => hook.discard());
      const before = reads;
      await comeBack();
      assert.deepEqual([[...new Set(phases)], reads - before], [["ready"], 1]);
      await press(() => answer.resolve(true));
      assert.deepEqual([thrown, hook.grant, hook.error], [1, null, null]);
    });

    it("is no yes for a login, a permission or a moment it was not asked about", async () => {
      const wait = deferred<void>();
      for (const meanwhile of [
        async () => { signedInAs(address); await comeBack(); },
        async () => { activeGrant = { ...activeGrant, sessionKeyAddress: otherKey }; await comeBack(); },
        async () => { rearmed = async () => { await wait.promise; return json({ ok: true }); }; await press(() => hook.reArm()); },
      ]) {
        signedInAs(theirs);
        activeGrant = { ...grant, serialized: "signed" };
        await open();
        await press(() => hook.discard());
        await meanwhile();
        await press(() => answer.resolve(true));
        assert.deepEqual([thrown, hook.error], [0, CHANGED]);
      }
      await press(() => wait.resolve());
    });

    it("that was asked twice counts once, and one that outlives its page counts nothing", async () => {
      await open();
      await press(() => hook.discard());
      const first = answer;
      await press(() => hook.discard());
      await press(() => first.resolve(true));
      assert.deepEqual([thrown, hook.error], [0, null]);
      await press(() => answer.resolve(true));
      assert.equal(thrown, 1);
      await open();
      await press(() => hook.discard());
      await ui.render(null);
      await press(() => answer.resolve(true));
      assert.equal(thrown, 1);
    });
  });

  it("without a page that asks, the browser does, and a no is a no", async () => {
    window.confirm = question => { questions.push(question!); return false; };
    await open();
    await press(() => hook.discard());
    assert.deepEqual([questions.length, thrown], [1, 0]);
    assert.match(questions[0]!, /^This wallet still holds 71\.58 USDG\./);
  });

  describe("a balance", () => {
    const empty = { gasWei: 0n, usdgUnits: 0n, usdg: 0 };
    const UNKNOWN = /^What this wallet holds isn't known right now, so it may still hold money\.\n\nDiscarding it here does NOT move the funds/;

    it("that could not be read is not an empty one: it says so, and is asked about before the wallet goes", async () => {
      readBalances = async () => { throw new Error("no answer"); };
      await open();
      assert.deepEqual([hook.funding, hook.fundingUnread, hook.gasFunded && !hook.gasSponsored, hook.usdgFunded], [null, true, false, false]);
      window.confirm = question => { questions.push(question!); return false; };
      await press(() => hook.discard());
      assert.equal(thrown, 0);
      assert.match(questions[0]!, UNKNOWN);
    });

    it("that was read once stays on the page, and says when the last look failed", async () => {
      for (const held of [{ gasWei: 1n, usdgUnits: 71_580_000n, usdg: 71.58 }, empty]) {
        readBalances = async () => held;
        await open();
        assert.deepEqual([hook.funding, hook.fundingUnread], [held, false]);
        readBalances = async () => { throw new Error("no answer"); };
        await press(() => hook.refreshBalances());
        assert.deepEqual([hook.funding, hook.fundingUnread], [held, true]);
        questions = [];
        window.confirm = question => { questions.push(question!); return false; };
        await press(() => hook.discard());
        assert.match(questions[0]!, held === empty ? UNKNOWN : /^This wallet still holds 71\.58 USDG\./);
      }
      assert.equal(thrown, 0);
    });

    it("that was read and is empty needs no question", async () => {
      readBalances = async () => empty;
      await open();
      await press(() => hook.discard());
      assert.deepEqual([questions.length, thrown], [0, 1]);
    });

    it("of another account is never this one's, not even until this one is read", async () => {
      await open();
      assert.equal(hook.funding?.usdg, 71.58);
      readBalances = () => new Promise(() => {});
      activeGrant = { ...activeGrant, smartAccount: fixtureAddress(78), sessionKeyAddress: otherKey };
      await comeBack();
      assert.deepEqual([hook.grant?.smartAccount, hook.funding, hook.fundingUnread], [fixtureAddress(78), null, false]);
    });

    it("of another account is never this one's, not even late", async () => {
      const other = fixtureAddress(78), late = deferred<typeof empty>();
      readBalances = async account => account === other ? { gasWei: 0n, usdgUnits: 5_000_000n, usdg: 5 } : late.promise;
      await open();
      assert.deepEqual([hook.funding, hook.fundingUnread], [null, false]);
      activeGrant = { ...activeGrant, smartAccount: other, sessionKeyAddress: otherKey };
      await comeBack();
      assert.equal(hook.funding?.usdg, 5);
      await press(() => late.resolve({ gasWei: 1n, usdgUnits: 71_580_000n, usdg: 71.58 }));
      assert.deepEqual([hook.funding?.usdg, hook.fundingUnread], [5, false]);
    });

    it("of a key that is being checked is called unread, not empty, on the old screen too", async () => {
      readBalances = async () => { throw new Error("no answer"); };
      await ui.render(React.createElement(Wallet));
      await ui.click("switch to another wallet");
      await enterRestoreKey();
      await ui.click("check this wallet");
      const said = ui.container.querySelector(".restore-preview")!.textContent!;
      assert.match(said, /which holdscouldn't be read/);
      assert.match(said, /We couldn't read what this account holds just now\. That does not mean it is empty\./);
      assert.doesNotMatch(said, /This account is empty/);
      readBalances = async () => empty;
      await ui.click("check this wallet");
      assert.match(ui.container.querySelector(".restore-preview")!.textContent!, /This account is empty on this chain\./);
    });

    it("of a wallet that is only saved here is called unread as well", async () => {
      readBalances = async () => { throw new Error("no answer"); };
      savedWallets = [{ smartAccount: address, owner: address, chainId: 4663, ownerKey: grant.demoOwnerPrivateKey as `0x${string}`, current: true }];
      account = () => json({ error: "down" }, 503);
      await ui.render(React.createElement(Wallet));
      await settle();
      const said = ui.container.querySelector(".sw-bal")!.textContent!;
      assert.match(said, /couldn't read the balance/);
      assert.doesNotMatch(said, /nothing here/);
    });
  });
});
