import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import React, { act } from "react";
import { RISK_PROFILES } from "@merrymen/core";
import { openTestInstall, OWNER_A, type TestInstall } from "@/lib/route-testing";
import { sameGrantPermission, type Grant, type MintOptions } from "@/lib/session";
import type { AccountState } from "@/terminal/HostedControls";

const OWNER = `0x${"a".repeat(40)}`;
const FACTORY = `0x${"e".repeat(40)}`;
const ACCOUNT: AccountState = { session: { hosted: true, address: OWNER }, status: { exists: false, tenant: OWNER } };
const GRANT = { smartAccount: `0x${"b".repeat(40)}`, owner: OWNER, sessionKeyAddress: `0x${"c".repeat(40)}`, chainId: 4663,
  // The monthly default (`DEFAULT_PERMISSION_DAYS`): a new agent's first
  // permission runs thirty days, so the review must say thirty too.
  caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 30, maxDrawdownPct: 5, maxOpsPerDay: 24 },
  serialized: "same-signed-permission", grantedAt: 1, expiresAt: 2592001, demoSessionPrivateKey: `0x${"d".repeat(64)}`,
  binding: { version: "privy-did-owner-v1", nonce: "same-nonce", ownerSignature: "0xsame-signature", did: "did:privy:test" },
} as Grant;
let testDom: typeof import("@/terminal/test-dom").testDom;
let CreateAgent: (props: Omit<Parameters<typeof import("./Setup").Setup>[0], "onSky">) => React.ReactNode;
let useCreate: typeof import("@/world/logic/useCreate").useCreate;
let ui: ReturnType<typeof testDom>;
let factory: string | undefined;
let stored: Grant | null;
let writes: Record<string, unknown>[];
let mints: MintOptions[];
let retries: Grant[];
let handedOff: boolean;
let signError: Error | null;
let saveResponse: (() => Response | Promise<Response>) | undefined;
let current: { kind: "ready"; account: AccountState } | { kind: "changed" };
let values: Record<string, unknown>;
const originalFetch = globalThis.fetch;

before(async () => {
  const boot = new JSDOM("<!doctype html><p></p>", { pretendToBeVisual: true });
  Object.assign(globalThis, { window: boot.window, document: boot.window.document });
  ({ testDom } = await import("@/terminal/test-dom"));
  Reflect.deleteProperty(globalThis, "window"); Reflect.deleteProperty(globalThis, "document"); boot.window.close();
  const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));
  const screens = [here("./Setup.tsx"), here("./setup-steps.tsx"), here("./setup-parts.tsx"), here("../../logic/useCreate.ts")];
  const loader = Module as unknown as { _load: (id: string, parent: { filename?: string }, isMain: boolean) => unknown };
  const load = loader._load;
  const intercepted = mock.method(loader, "_load", function (this: typeof loader, id: string, parent: { filename?: string }, isMain: boolean) {
    if (parent?.filename && screens.includes(parent.filename)) {
      if (id === "@/terminal/usePrivyOwner") return { usePrivyOwner: () => ({ account: { address: OWNER }, did: "did:privy:test" }) };
      if (id === "@/lib/trencher-permission") return { get TRENCHER_FACTORY() { return factory; } };
      if (id === "@/lib/verified-adapter") return { verifiedAdapter: async () => undefined };
      if (id === "@/terminal/tier") return { loadTier: async () => null, newAgentQualifies: () => true };
      if (id === "@/terminal/account-session") return { fetchAccountForSession: async () => current };
      if (id === "@/lib/saved-grant-binding") return { loadRecoveryGrants: () => [], trustedSavedGrant: async (candidate: Grant) => candidate.owner === OWNER };
      if (id === "@/lib/session") return {
        sameGrantPermission,
        loadGrant: () => stored,
        isPrivyOwned: (grant: Grant) => grant.binding?.version === "privy-did-owner-v1",
        createPrivyOwnedWallet: async (_owner: unknown, _did: string, options: MintOptions) => {
          mints.push(options);
          if (signError) throw signError;
          stored = { ...GRANT, caps: options.caps };
          return { local: stored, handoff: { ok: handedOff, ...(!handedOff ? { error: "temporary activation failure" } : {}) } };
        },
        retryGrantHandoff: async (grant: Grant) => { retries.push(grant); return { ok: handedOff, ...(!handedOff ? { error: "still unavailable" } : {}) }; },
      };
    }
    return load.call(this, id, parent, isMain);
  });
  const made = createRequire(import.meta.url);
  try {
    const { Setup } = made(screens[0]!) as typeof import("./Setup");
    // What the page writes into its sky stands here as the heading.
    CreateAgent = (props) => { const [sky, setSky] = React.useState<import("./Setup").Sky>(null); return React.createElement(React.Fragment, null, React.createElement("h1", null, sky?.title), React.createElement(Setup, { ...props, onSky: setSky })); };
    made("../../kit/calm.ts").deafnessForTest(0); made("../../frame/Portrait.tsx").drawWith(async () => "data:,");
    useCreate = made(screens[3]!).useCreate;
  }
  finally {
    intercepted.mock.restore();
  }
});

beforeEach(() => {
  ui = testDom(); factory = FACTORY; stored = null; writes = []; mints = []; retries = [];
  handedOff = true; signError = null; saveResponse = undefined; values = { customTokens: [] };
  current = { kind: "ready", account: ACCOUNT };
  globalThis.fetch = (async (input, init) => {
    if (String(input) !== "/api/settings") throw new Error(`Unexpected request: ${input}`);
    if (init?.method === "PUT") {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      writes.push(body);
      if (saveResponse) return saveResponse();
      values = { ...values, ...body };
      return Response.json({ ok: true });
    }
    return Response.json({ values });
  }) as typeof fetch;
});
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; });
const screen = (account=ACCOUNT) => React.createElement(CreateAgent, { account, onRefresh() {}, onSignedIn() {}, onBack() {}, onDone() {}, onFund() {} });
const mount = async () => ui.render(screen());
const text = () => ui.container.textContent ?? "";
async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(ui.dom.window.HTMLInputElement.prototype, "value")!.set!;
  await act(async () => { setter.call(input, value); input.dispatchEvent(new ui.dom.window.Event("input", { bubbles: true })); });
}
const field = (label: string) => ui.dom.window.document.getElementById([...ui.container.querySelectorAll("label")].find(node => node.textContent?.startsWith(label))!.htmlFor) as HTMLInputElement;
const understood = () => act(async () => { const box = ui.container.querySelector<HTMLInputElement>('input[type="checkbox"]')!; assert.equal(box.closest("label")?.textContent?.trim(), "I understand this agent can trade real funds."); box.click(); });
async function chooseStrategy(strategy: string) {
  await ui.click("Customise strategy and limits");
  await act(async () => { ui.container.querySelector<HTMLInputElement>(`input[value="${strategy}"]`)!.click(); });
  await ui.click("Set trading limits");
}

describe("a new agent, made on a page outside the app", () => {
  it("starts live with one explicit action, puts Trencher into the first permission, and skips the nonexistent Privy key backup", async () => {
    await mount();
    assert.match(text(), /buys and sells by itself with real money/); assert.match(text(), /You can lose all of it\./);
    assert.match(text(), /\$2.50/);
    assert.match(text(), /\$5 per buy · \$25 per 24 hours/);
    assert.match(text(), /\$10 per trade · \$50 per day · 5% drawdown · 24 operations\/day/);
    assert.match(text(), /Lasts 30 days, then you renew it/);
    assert.doesNotMatch(text(), /7 days/, "the review is rendered from the caps it signs, never a stale literal");
    assert.equal(ui.container.querySelector<HTMLInputElement>("#agent-name")?.value, "My Merryman");
    assert.equal(writes.length, 0); assert.equal(mints.length, 0);
    await ui.click("Go live with real money");
    assert.deepEqual(writes, [{ owner: OWNER, agentName: "My Merryman", strategy: "trencher", paperTradingEnabled: true,
      liveTradingEnabled: true, assetMode: "crypto", basketSymbols: [], customTokens: [], discoveryEnabled: true,
      officialCoinsEnabled: true, trencherFastEnabled: true, trencherLiveEnabled: true, tickSeconds: 15 }]);
    assert.equal(mints.length, 1);
    assert.equal(mints[0]!.trencherFactory, FACTORY);
    assert.deepEqual(mints[0]!.caps, GRANT.caps);
    assert.equal(mints[0]!.hostedAs, OWNER);
    assert.equal(mints[0]!.chainId, 4663);
    assert.match(text(), /Your wallet is connected/);
    assert.match(text(), /Add trading funds/);
    assert.doesNotMatch(text(), /I saved my recovery key|I understand: if I lose|Retry activation/);
    assert.match(text(), /Keep access to the sign-in account/);
  });

  it("offers explicit practice with both real-trading switches off and the same initial permission", async () => {
    await mount(); await ui.click("Start practising");
    assert.equal(writes[0]!.liveTradingEnabled, false);
    assert.equal(writes[0]!.trencherLiveEnabled, false);
    assert.equal(writes[0]!.paperTradingEnabled, true);
    assert.equal(mints[0]!.trencherFactory, FACTORY);
    assert.match(text(), /follow paper trades/);
    assert.doesNotMatch(text(), /Add trading funds/);
  });

  it("keeps a saved Privy wallet ready after account refresh and reload while retaining legacy key backup", async () => {
    await mount(); await ui.click("Go live with real money");
    const active = { ...ACCOUNT, status: { ...ACCOUNT.status, exists: true, grant: GRANT } };
    await ui.render(screen(active));
    assert.match(text(), /Your wallet is connected/);
    assert.doesNotMatch(text(), /I understand: if I lose|I saved my recovery key/);
    await ui.remount(screen(active));
    assert.match(text(), /Your wallet is connected/);
    assert.doesNotMatch(text(), /I understand: if I lose|I saved my recovery key/);
    assert.equal(mints.length, 1);
    stored = { ...GRANT, binding: { ...GRANT.binding!, version: "legacy-wallet-owner-v1" }, demoOwnerPrivateKey: `0x${"f".repeat(64)}` };
    await ui.remount(screen(active));
    assert.match(text(), /I saved my recovery key/);
  });

  it("remembers in this browser that a key was put away, and storage that is full or blocked holds nobody up", async () => {
    const legacy = { ...GRANT, binding: { ...GRANT.binding!, version: "legacy-wallet-owner-v1" }, demoOwnerPrivateKey: `0x${"f".repeat(64)}` } as Grant;
    const active = { ...ACCOUNT, status: { ...ACCOUNT.status, exists: true, grant: GRANT } };
    const kept = () => ui.dom.window.localStorage.getItem(`merrymen.backup.0x${"b".repeat(40)}`);
    const putAway = async () => {
      assert.match(text(), /I saved my recovery key/);
      await act(async () => { ui.container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(); });
      await ui.click("Continue");
      assert.match(text(), /Your wallet is connected/);
    };
    stored = legacy;
    await ui.render(screen(active));
    assert.equal(kept(), null);
    await putAway();
    assert.equal(kept(), "1");
    await ui.remount(screen(active));
    assert.match(text(), /Your wallet is connected/, "asked once in a browser that remembers");

    const refuse = () => { throw new Error("storage says no"); };
    const storage = (getItem: () => string | null) => Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: { getItem, setItem: refuse } });
    // Full: nothing can be written any more. The press goes on, and the next visit asks again.
    storage(() => null);
    for (let visit = 0; visit < 2; visit++) { await ui.remount(screen(active)); await putAway(); }
    // The same for an account whose key the sign-in holds, asked first by a drawing that wants to.
    stored = GRANT;
    let create!: ReturnType<typeof useCreate>;
    const Drawing = () => { create = useCreate({ account: active, onRefresh() {}, onBack() {}, onDone() {} }); return null; };
    await ui.remount(React.createElement(Drawing));
    await act(async () => { create.setStep("backup"); });
    assert.equal(create.step, "backup");
    await act(async () => { create.confirmPrivyBackup(GRANT); });
    assert.equal(create.step, "fund");
    // Blocked: not even readable. The page stands, and sends them to the wallet page as before.
    stored = legacy; storage(refuse);
    await ui.remount(screen(active));
    assert.match(text(), /Resume your saved wallet/);
  });

  it("blocks duplicate clicks before a slow settings save finishes", async () => {
    let finish!: (response: Response) => void;
    saveResponse = () => new Promise(resolve => { finish = resolve; });
    await mount();
    const live = [...ui.container.querySelectorAll("button")].find(button => button.textContent === "Go live with real money")!;
    await act(async () => { live.click(); live.click(); });
    assert.equal(writes.length, 1); assert.equal(mints.length, 0);
    await act(async () => { finish(Response.json({ ok: true })); });
    assert.equal(mints.length, 1);
  });

  it("does not sign or show success when settings fail, and allows a safe retry", async () => {
    saveResponse = () => Response.json({ error: "settings unavailable", ownerFacing: true }, { status: 503 });
    await mount(); await ui.click("Go live with real money");
    assert.equal(mints.length, 0);
    assert.match(text(), /settings unavailable/);
    assert.doesNotMatch(text(), /Your wallet is connected/);
    saveResponse = undefined;
    await ui.click("Go live with real money");
    assert.equal(mints.length, 1);
  });

  it("signs nothing for an agent that would not run as chosen: what the server left out is named, and the press can be repeated", async () => {
    for (const [press, ignored, said] of [
      ["Start practising", ["liveTradingEnabled", "trencherLiveEnabled"], /Not everything was saved: our service left out "live trading \(real money\)" and "let trencher trade for real"\. Nothing was signed\. Reload this page and try again\./],
      ["Go live with real money", ["tickSeconds"], /Not everything was saved: our service left out "how often it checks the market \(seconds\)"\. Nothing was signed\./],
    ] as const) {
      saveResponse = () => Response.json({ ok: true, ignored });
      await ui.remount(screen()); await ui.click(press);
      assert.equal(mints.length, 0);
      assert.match(text(), said);
      assert.doesNotMatch(text(), /Your wallet is connected/);
    }
    saveResponse = undefined;
    await ui.click("Go live with real money");
    assert.equal(mints.length, 1);
    assert.match(text(), /Your wallet is connected/);
  });

  it("keeps incomplete signing explicit and does not advertise a connected wallet", async () => {
    signError = new Error("Wallet approval was declined.");
    await mount(); await ui.click("Go live with real money");
    assert.match(text(), /Wallet approval was declined/);
    assert.doesNotMatch(text(), /Your wallet is connected/);
    assert.equal(retries.length, 0);
    signError = null;
    await ui.click("Go live with real money");
    assert.equal(mints.length, 2, "a declined signature has no permission to resubmit");
    assert.match(text(), /Your wallet is connected/);
  });

  it("retries a failed activation with the same permission and no second mint or settings write", async () => {
    handedOff = false;
    await mount(); await ui.click("Go live with real money");
    assert.match(text(), /Retry activation/);
    assert.doesNotMatch(text(), /Your wallet is connected/);
    await ui.click("Retry activation");
    assert.match(text(), /still unavailable/);
    handedOff = true;
    await ui.click("Retry activation");
    assert.equal(mints.length, 1); assert.equal(writes.length, 1);
    assert.equal(retries.length, 2);
    assert.deepEqual(retries[0], stored); assert.deepEqual(retries[1], stored);
    assert.match(text(), /Your wallet is connected/);
  });

  it("does not mint or write for an existing agent or a changed account", async () => {
    await ui.render(screen({ ...ACCOUNT, status: { ...ACCOUNT.status, exists: true } }));
    assert.match(text(), /Your agent is already set up/);
    assert.equal(mints.length, 0); assert.equal(writes.length, 0);
    await ui.remount(screen()); current = { kind: "changed" };
    await ui.click("Go live with real money");
    assert.equal(mints.length, 0); assert.equal(writes.length, 0);
    assert.match(text(), /couldn.t confirm your account/);
  });

  it("keeps another strategy available when the verified Trencher deployment is missing", async () => {
    factory = undefined;
    await mount();
    assert.match(text(), /New coins can.t be traded here yet/);
    await ui.click("Go live with real money");
    assert.equal(writes.length, 0); assert.equal(mints.length, 0);
    await chooseStrategy("steady-basket");
    assert.match(text(), /What should it trade/);
    await ui.click("Continue"); await understood(); await ui.click("Create agent");
    assert.equal(writes[0]!.strategy, "steady-basket");
    assert.equal(writes[0]!.liveTradingEnabled, true);
    assert.equal(mints[0]!.trencherFactory, undefined);
  });

  it("retains alternative strategies and includes a custom coin in their first permission", async () => {
    await mount(); await chooseStrategy("steady-basket");
    const contract = `0x${"d".repeat(40)}`;
    await type(field("Symbol"), "TEST"); await type(field("Contract address"), contract);
    await ui.click("add coin"); await ui.click("Continue"); await understood(); await ui.click("Create agent");
    assert.equal(writes[0]!.strategy, "steady-basket");
    assert.ok((writes[0]!.basketSymbols as string[]).includes("TEST"));
    assert.deepEqual(mints[0]!.extraTokens, [{ symbol: "TEST", address: contract, decimals: 18 }]);
    assert.equal(mints[0]!.trencherFactory, undefined);
    assert.equal(writes[0]!.trencherLiveEnabled, undefined);
  });

  it("lets a customised Trencher keep lower limits and still skips manual token entry", async () => {
    await mount(); await chooseStrategy("trencher");
    assert.match(text(), /Clear limits/);
    assert.doesNotMatch(text(), /What should it trade|Contract address/);
    const perTrade = field("Per trade, USD"), perDay = field("Per day, USD");
    await type(perTrade, "2"); await type(perDay, "5");
    await understood(); await ui.click("Create agent");
    assert.equal(mints[0]!.caps.perTradeUsdg, 2);
    assert.equal(mints[0]!.caps.dailyUsdg, 5);
    assert.equal(mints[0]!.trencherFactory, FACTORY);
    assert.equal(writes[0]!.liveTradingEnabled, true);
    assert.equal(writes[0]!.trencherLiveEnabled, true);
  });

  it("starts with real money, signs nothing before that is ticked, and keeps practice one tap away", async () => {
    await mount(); assert.doesNotMatch(text(), /recommended/i);
    await chooseStrategy("trencher");
    const slips = () => [...ui.container.querySelectorAll('[role="radio"]')].map((x) => [x.textContent, x.getAttribute("aria-checked")]);
    assert.deepEqual(slips(), [["Real money", "true"], ["Practice first", "false"]]);
    await ui.click("Create agent");
    assert.match(ui.container.querySelector('[role="alert"]')?.textContent ?? "", /./); assert.equal(writes.length, 0); assert.equal(mints.length, 0);
    // Whoever chose practice and looks at something else in between finds their own choice again.
    await ui.click("Practice first"); await ui.click("Back"); await ui.click("Set trading limits");
    assert.deepEqual(slips(), [["Real money", "false"], ["Practice first", "true"]]);
    await ui.click("Create agent");
    assert.equal(writes[0]!.liveTradingEnabled, false); assert.equal(writes[0]!.trencherLiveEnabled, false); assert.equal(mints.length, 1);
  });
});

describe("what this screen asks for, on the real settings route", () => {
  let install: TestInstall;
  let route: { PUT: (req: Request) => Promise<Response> };
  before(async () => { install = await openTestInstall(); route = await import("@/app/api/settings/route"); });
  after(() => install.close());

  it("is taken whole, hosted and on somebody's own machine, so nothing it leaves out can hold up a new agent", async () => {
    await mount(); await ui.click("Go live with real money");
    stored = null; await ui.remount(screen()); await ui.click("Start practising");
    stored = null; await ui.remount(screen()); await chooseStrategy("steady-basket"); await ui.click("Continue"); await understood(); await ui.click("Create agent");
    assert.equal(writes.length, 3);
    // An assistant's setup sends these dials along (mcp-create-setup.ts).
    const { maxImpactBps: _kept, ...dials } = RISK_PROFILES.bold.settings;
    for (const hosted of [true, false]) {
      install.hosted(hosted);
      for (const { owner, ...choices } of writes) {
        const body = JSON.stringify({ ...dials, ...choices, ...(hosted ? { owner } : {}) });
        const answer = await route.PUT(install.request("/api/settings", hosted ? OWNER_A : null, { method: "PUT", headers: { "content-type": "application/json" }, body }));
        const said = await answer.json() as { ok?: boolean; ignored?: string[] };
        assert.deepEqual([answer.status, said.ok, said.ignored], [200, true, undefined], JSON.stringify(said));
      }
    }
  });
});
