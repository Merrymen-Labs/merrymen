/**
 * get_agent_controls tells an owner where each control lives, and an owner
 * asks for the kill switch in an emergency. So every `where` must name a
 * control that exists: the way to it is walked on the drawn pages themselves,
 * the commands are checked against the Telegram bot's list, and a “label” or an
 * address nobody walks to here fails too. A renamed button then fails this test
 * instead of sending an owner to look for one that is not there.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import { resetMetricsForTest } from "../observe";
import { runTool, type CallToolResult, type ToolDef } from "../tool";
import { ACCOUNT_A, OWNER_A, SLUG_A, connectAs, installFixtures, makeDeps, makeTestDb } from "../testing";
import { ALL_TOOLS } from "./index";
import { toolInProfile } from "../server";
import { AGENT_CONTROLS, AGENT_TOOLS, SETTINGS_CONTROL_HERE, SETTINGS_CONTROL_IN_APP } from "./agents";
import { MONEY } from "@/world/places/money/words";
import { SETTINGS } from "@/world/places/settings/words";
import { WORLD } from "@/world/words-world";

const NOW = 1_800_000_000;
const ROOT = join(import.meta.dirname, "..", "..", "..", "..");
const source = (path: string) => readFileSync(join(ROOT, path), "utf8");

let restore: (() => void) | null = null;
afterEach(() => { restore?.(); restore = null; resetMetricsForTest(); });

const where = (control: string) => {
  const c = AGENT_CONTROLS.find((x) => x.control === control);
  assert.ok(c, `a ${control} control is listed`);
  return c.where;
};

/** The ways the `where`s describe: the address opened, what is pressed there, and the “label” that has to be found in the end. */
const LIMITS = "limits (per trade, per day, drawdown, expiry)";
const WALKS: ReadonlyArray<{ control: string; at: string; press?: string[]; finds: string }> = [
  { control: "kill switch", at: "/home#stop", finds: WORLD.stop },
  { control: "kill switch", at: "/grant", finds: MONEY.end },
  { control: "kill switch", at: "/grant", press: [MONEY.end], finds: MONEY.enThrow },
  { control: "kill switch", at: "/grant#permission-security", finds: MONEY.enThrow },
  { control: "kill switch", at: "/settings#chatmay", finds: SETTINGS.chatmay_l },
  { control: "pause / resume", at: "/settings#chatmay", finds: SETTINGS.chatmay_l },
  { control: "live trading on/off", at: "/settings#real-money", finds: SETTINGS.real_on },
  { control: LIMITS, at: "/grant", finds: MONEY.pmEdit },
];
/** Words between “ and ”, and addresses of the app in brackets. */
const quoted = (said: string) => [...said.matchAll(/“([^”]+)”/g)].map((m) => m[1]!);
const addresses = (said: string) => [...said.matchAll(/\((\/[^)\s]+)\)/g)].map((m) => m[1]!);

test("get_agent_controls returns the controls list, and the kill switch is where the web app and Telegram put it", async () => {
  const d = await makeTestDb();
  const deps = makeDeps(d);
  restore = installFixtures(d);
  const a = await connectAs(deps, OWNER_A, { scopes: ["agents:read", "offline_access"] });
  const def = AGENT_TOOLS.find((t) => t.name === "get_agent_controls") as unknown as ToolDef;
  const r: CallToolResult = await runTool(def, { agent: SLUG_A }, a.principal, "trace-test", { now: () => NOW });
  assert.equal(r.isError, undefined, r.content[0]?.text);
  // Read-only: no drafts:write, so setting changes point at Merrymen's Settings, not at propose_settings_change.
  assert.deepEqual((r.structuredContent as { controls: unknown }).controls, [...AGENT_CONTROLS.filter((c) => c.control !== "setting changes"), SETTINGS_CONTROL_IN_APP]);

  const kill = where("kill switch");
  assert.ok(kill.includes(`“${WORLD.stop}”, at the top right of every page (/home#stop)`), kill);
  assert.ok(kill.includes(`“${MONEY.end}” → “${MONEY.enThrow}” (/grant#permission-security)`), kill);
  // Hosted /kill now removes the stored grant (worker/src/kill-request.ts), so it is named as a kill switch again.
  assert.ok(kill.includes("Telegram /kill, then /confirm"), kill);
  assert.ok(!kill.includes("rather than the Telegram kill command"), kill);
  for (const c of AGENT_CONTROLS) {
    assert.ok(!/dashboard|Merrymen → Me\b|Wallet & permissions|Advanced settings/.test(c.where), `${c.control}: no place of the app before this one (${c.where})`);
  }
});

test("get_agent_status never says an agent trades, or practises, while Merrymen holds its orders back", async () => {
  const d = await makeTestDb();
  const deps = makeDeps(d);
  restore = installFixtures(d);
  const a = await connectAs(deps, OWNER_A, { scopes: ["agents:read", "offline_access"] });
  const def = AGENT_TOOLS.find((t) => t.name === "get_agent_status") as unknown as ToolDef;
  await d.db.prepare(`INSERT INTO agents(smart_account,owner_address,session_key_address,chain_id,caps,granted_at,expires_at,status,mode,beat_at)
    VALUES(?,?,?,4663,'{}',1700000000,4102444800,'armed','live',?)`).run(ACCOUNT_A, OWNER_A, OWNER_A, NOW - 20);
  const said = async (mode: string, rule: string | null) => {
    await d.db.prepare("UPDATE agents SET mode=?, live_blocker=?").run(mode, rule);
    const r: CallToolResult = await runTool(def, { agent: SLUG_A }, a.principal, "trace-test", { now: () => NOW });
    assert.equal(r.isError, undefined, r.content[0]?.text);
    return r.structuredContent as { mode: string; mode_explained: string; live_blocker: { rule: string; text: string; owner_can_fix: boolean } | null };
  };
  const live = await said("live", "rollout-hold");
  assert.equal(live.mode, "live", "the row's own word is passed through");
  assert.equal(live.mode_explained, "Its book is a real-money one, but every order of it is held back for now, real and simulated (see live_blocker).");
  assert.equal(live.live_blocker!.owner_can_fix, false);
  assert.match((await said("paper", "rollout-hold")).mode_explained, /^Its book is a practice one, but every order of it is held back for now/);
  assert.match((await said("idle", "rollout-hold")).mode_explained, /^Running but not trading/);
  const sells = await said("live", "sells-only");
  assert.match(sells.mode_explained, /^Trading real funds on chain, but for now it may only sell what it holds/);
  assert.equal(sells.live_blocker!.owner_can_fix, false);
  // And without a hold, what it said before.
  assert.equal((await said("live", null)).mode_explained, "Trading real funds on chain within the signed limits.");
  assert.match((await said("paper", "live-not-enabled")).mode_explained, /^Practising with simulated money/);
});

test("get_agent_controls never names a tool the connection lacks: on the directory profile, setting changes point at Merrymen's Settings", async () => {
  const d = await makeTestDb();
  const deps = makeDeps(d);
  restore = installFixtures(d);
  const def = AGENT_TOOLS.find((t) => t.name === "get_agent_controls") as unknown as ToolDef;
  const controlsOf = async (principal: Parameters<typeof runTool>[2]) => {
    const r: CallToolResult = await runTool(def, { agent: SLUG_A }, principal, "trace-test", { now: () => NOW });
    assert.equal(r.isError, undefined, r.content[0]?.text);
    return (r.structuredContent as { controls: Array<{ control: string; where: string; effect: string; available_here: boolean }> }).controls;
  };
  const excluded = ALL_TOOLS.filter((t) => !toolInProfile(t, "directory")).map((t) => t.name);
  assert.ok(excluded.includes("propose_settings_change"));

  // Full server with drafts:write: as before, the setting change is proposed here.
  const full = await connectAs(deps, OWNER_A, { scopes: ["agents:read", "drafts:write", "offline_access"] });
  const onFull = await controlsOf(full.principal);
  assert.deepEqual(onFull.find((c) => c.control === "setting changes"), SETTINGS_CONTROL_HERE);
  assert.equal(SETTINGS_CONTROL_HERE.available_here, true);

  // The directory profile, even with drafts:write forced onto the principal.
  const dir = await connectAs(deps, OWNER_A, { profile: "directory", scopes: ["agents:read", "offline_access"], clientId: full.clientId });
  assert.equal(dir.principal.profile, "directory");
  for (const principal of [dir.principal, { ...dir.principal, scopes: new Set([...dir.principal.scopes, "drafts:write"]) }]) {
    const controls = await controlsOf(principal);
    assert.equal(controls.length, onFull.length, "the same controls, only where they live differs");
    for (const c of controls) {
      for (const name of excluded) assert.ok(!c.where.includes(name) && !c.effect.includes(name), `${c.control} names ${name}`);
      assert.equal(c.available_here, false, c.control);
    }
    const settings = controls.find((c) => c.control === "setting changes")!;
    assert.deepEqual(settings, SETTINGS_CONTROL_IN_APP);
    assert.ok(settings.where.includes("Settings (/settings)"), settings.where);
  }
});

test("every “label” and every address a control's `where` gives is walked to below", () => {
  for (const c of AGENT_CONTROLS) {
    const ways = WALKS.filter((w) => w.control === c.control);
    for (const label of quoted(c.where)) assert.ok(ways.some((w) => w.finds === label), `${c.control}: nobody walks to “${label}”`);
    for (const at of addresses(c.where)) if (at !== "/settings") assert.ok(ways.some((w) => w.at === at), `${c.control}: nobody opens ${at}`);
  }
});

test("the pages each way leads over exist, and what the text names stands there", async () => {
  const { open } = await import("@/world/stand-in"), { openTestInstall, OWNER_A: signedIn } = await import("@/lib/route-testing");
  // Settings asks the real route, over a store of its own.
  const install = await openTestInstall(), settings = await import("@/app/api/settings/route");
  for (const w of WALKS) {
    const page = await open(w.at, { session: { hosted: true, address: signedIn }, answer: (url, init) => (url === "/api/settings" && (init?.method ?? "GET") === "GET" ? settings.GET(install.request(url, signedIn)) : null) });
    try {
      for (const words of w.press ?? []) await page.tap(new RegExp(`^${words}`));
      const label = w.finds.replace(/[&]/g, "\\$&"), there = page.find(new RegExp(`^${label}`));
      assert.ok(there, `${w.control}: at ${w.at}${(w.press ?? []).map((p) => ` → ${p}`).join("")} nothing is called “${w.finds}” in: ${page.text()}`);
      assert.deepEqual(page.asked().filter((q) => q.url.startsWith("/api/grants")), [], `${w.control}: opening ${w.at} stops nothing by itself`);
    } finally { await page.done(); }
  }
  install.close();
  // The lantern with the days, top left on every page, leads to the permission; and Settings is a place of the row.
  const home = await open("/home");
  try {
    assert.match(home.container.querySelector('a[href="/grant"]')?.textContent ?? "", /^\d+ days/, "the days that are left, and they lead to the permission");
    assert.equal(home.find(WORLD.settings)?.getAttribute("href"), "/settings");
  } finally { await home.done(); }
});

test("what the two ways to end it do is what the text says", () => {
  // Through /api/grants/discard, which removes it as DELETE /api/grants does and
  // queues the paper reset from it (lib/start-over.ts).
  const walletLogic = source("web/src/world/logic/useSpotGrant.ts");
  assert.ok(walletLogic.includes(`fetch("/api/grants/discard", { method: "POST", keepalive: true,`), "discard sends one keepalive server request");
  assert.ok(walletLogic.includes(`body: JSON.stringify({ expectedTenant: session?.hosted ? session.address : undefined })`), "discard binds the request to the verified hosted tenant");
  const startOver = source("web/src/app/api/grants/discard/route.ts");
  assert.ok(startOver.includes('remove: () => getGrantStore("spot").remove(tenant)') && startOver.includes('remove: () => removeSelfHostedGrant("spot")'), "on both deployments");
  // And both Telegram entries say which switch they need.
  for (const c of AGENT_CONTROLS.filter((x) => x.where.includes("Telegram /"))) {
    assert.ok(c.where.includes(`only while “${SETTINGS.chatmay_l}” is on, in Settings → ${SETTINGS.birdsShort}`), `${c.control}: says the Telegram switch it needs`);
  }
});

test("the Telegram commands named are in the bot's command list", () => {
  const help = source("worker/src/telegram/reads.ts");
  const executor = source("worker/src/telegram/executor.ts");
  // The kill's words live in kill-confirm.ts, shared by the executor and the
  // process that answers the bot while trading is held.
  const killWords = source("worker/src/telegram/kill-confirm.ts");
  for (const cmd of ["/kill —", "/pause · /resume"]) assert.ok(help.includes(`"${cmd}`), cmd);
  assert.ok(killWords.includes("/confirm to kill") && executor.includes("return killPromptText("), "/kill asks for /confirm");
  assert.ok(executor.includes(`case "kill"`) && executor.includes("if (!deps.controlEnabled)"), "kill is refused while control commands are off");
});
