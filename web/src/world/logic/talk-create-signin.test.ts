/**
 * THE OLD SCREENS RUN ON THE LIFTED LOGIC, AND THERE IS ONE COPY OF IT.
 *
 * What a screen knows was moved out of its drawing, word for word, so a new
 * drawing can stand on the same code. That only holds while nobody keeps a
 * second copy: two screens that decide apart will one day disagree, and here
 * they would disagree about money.
 *
 * One check per hook: the old screen calls it, and the sentence that decides
 * is in the hook and no longer in the screen.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const SRC = fileURLToPath(new URL("../../", import.meta.url));
const read = (p: string) => readFileSync(SRC + p, "utf8");
/** Comments out, so a sentence only told about never counts as one that runs. */
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

/** `user` calls `hook`, and each of `decides` is written in the hook's file and nowhere in the user's. */
function runsOn(user: string, hook: string, call: string, decides: string[]) {
  const name = hook.replace(/^world\/logic\/|\.tsx?$/g, "");
  const screen = code(user), logic = code(hook);
  assert.match(screen, new RegExp(`import \\{[^}]*\\} from "(?:@/world/logic|\\.)/${name}";`), `${user} imports ${name}`);
  assert.ok(screen.includes(call), `${user} calls it: ${call}`);
  for (const sentence of decides) {
    assert.ok(logic.includes(sentence), `${hook} decides it: ${sentence}`);
    assert.ok(!screen.includes(sentence), `${user} keeps no second copy: ${sentence}`);
  }
}

describe("each old screen runs on its lifted logic", () => {
  it("the talk screen on useTalk", () => {
    runsOn("terminal/screens/Agent.tsx", "world/logic/useTalk.ts", "} = useTalk({ mine, ", [
      "const context: ChatContext = {",
      "const notTrading = ",
      "const circleLocked =",
      "chatChips({",
    ]);
  });

  it("and useTalk on confirmWith, which alone carries out a yes", () => {
    runsOn("world/logic/useTalk.ts", "world/logic/confirmWith.ts", "} = confirmWith(chat);", [
      "chat.confirm(async (proposal, on) =>",
      "commandPayload(",
      `"/api/orders", {`,
      `"/api/snipe",`,
    ]);
  });

  it("the create screen on useCreate, which alone mints the first permission", () => {
    runsOn("terminal/screens/CreateAgent.tsx", "world/logic/useCreate.ts", "} = useCreate({account,accountFailed,", [
      "createPrivyOwnedWallet(",
      "retryGrantHandoff(",
      "approveMcpCreateSetup(",
      "recoverableFor(",
      "needsPermissionReplacement(",
      "inFlight.current=true",
      "localStorage.",
      "void create(",
    ]);
    // A click handler hands its event over as the first argument, and create()'s
    // first argument is "practice or real money". So it is not given out.
    const given = code("world/logic/useCreate.ts").split("\n  return {\n").at(-1)!;
    assert.match(given, /\bstartPractising, goLive, createAsChosen\b/);
    assert.doesNotMatch(given, /\bcreate\b/);
  });

  it("the email and X sign-in on usePrivySignIn", () => {
    runsOn("terminal/PrivySignIn.tsx", "world/logic/usePrivySignIn.ts", "} = usePrivySignIn({ onDone, directX });", [
      "createPrivyWalletOnce(",
      "getEmbeddedConnectedWallet(",
      '"personal_sign"',
      '"/api/auth/privy"',
      "clearPrivySignIn(",
      "initOAuth(",
      "cancelAttempt(",
    ]);
  });

  it("the offer of a name on useName", () => {
    runsOn("terminal/NameChip.tsx", "world/logic/useName.ts", "} = useName({ name, nameSource, slug, owner });", [
      "agentNameForSlug(",
      "KEEP_KEY(",
      '"/api/settings"',
      'nameSource !== "settings"',
    ]);
  });

  it("the picture field on useAgentImage", () => {
    runsOn("terminal/AgentImageField.tsx", "world/logic/useAgentImage.ts", "} = useAgentImage({ kind, slug });", [
      "/api/agent-image/me/",
      "publishAgentImage(",
      "URL.createObjectURL(",
      "URL.revokeObjectURL(",
    ]);
  });

  it("the picture of a sale's result on usePnlCard", () => {
    runsOn("terminal/PnlCardDialog.tsx", "world/logic/usePnlCard.ts", "} = usePnlCard({ tradeId, symbol, onClose });", [
      "/api/pnl?trade=",
      "node.showModal()",
      "navigator.share(",
      "navigator.clipboard.write(",
      "URL.revokeObjectURL(",
      "press < reported.current",
    ]);
  });

  it("telling your agent how to work on useTellHim", () => {
    runsOn("terminal/SettingsProposal.tsx", "world/logic/useTellHim.ts", "} = useTellHim(props);", [
      "understandSettingsText(",
      "decodeProposalLink(",
      "buildProposal(",
      "body.owner = props.owner",
      '"/api/settings"',
      "props.onApplied()",
    ]);
    // What a change risks is drawn beside it, before the button that approves it.
    const drawn = code("terminal/SettingsProposal.tsx");
    const warns = drawn.indexOf("riskWarning(r.risk, r.after)"), approves = drawn.indexOf("onClick={approve}");
    assert.ok(warns > 0 && approves > warns);
    // And what was left out is said even when nothing else is on offer.
    assert.match(code("world/logic/useTellHim.ts"), /const proposed = proposal !== null && \(rows\.length > 0 \|\| refused\.length > 0\);/);
  });

  it("the coins your agent asks for on useProposals", () => {
    runsOn("terminal/Proposals.tsx", "world/logic/useProposals.ts", "} = useProposals({ owner });", [
      '"/api/proposals"',
      '"/api/settings"',
      "basketNow(",
      "withSymbol(",
      "FOLD_KEY",
      "nextTokens.push(",
    ]);
  });

  it("Telegram's next step on useTelegramSetup", () => {
    runsOn("terminal/AgentStrip.tsx", "world/logic/useTelegramSetup.ts", "} = useTelegramSetup({ hasAgent, recovery, agentDown });", [
      '"/api/telegram"',
      '"/api/settings"',
      "telegramRow(",
      "pausedRecovery(",
      "setInterval(",
      '"visibilitychange"',
      "https://t.me/",
    ]);
    // The box that makes a bot stays while a setup is under way, also once its
    // token has landed: it still has to finish and forget what it stored.
    assert.match(code("world/logic/useTelegramSetup.ts"), /const createFor = owner && \(row\.kind === "no-token" \|\| creating\) \? owner : null;/);
    assert.match(code("terminal/AgentStrip.tsx"), /if \(createFor\) \{/);
    // A held account keeps its own wording, whatever its bot says.
    assert.match(code("world/logic/useTelegramSetup.ts"), /const phase = !hasAgent \? "nothing" as const : recovering \? "paused" as const : "usual" as const;/);
  });

  it("and turning a saved bot on, on useTurnOnTelegram", () => {
    runsOn("terminal/AgentStrip.tsx", "world/logic/useTurnOnTelegram.ts", "} = useTurnOnTelegram({ owner, refresh });", [
      "telegramEnabled: true, owner",
      'method: "PUT"',
    ]);
  });

  it("the short tour on useTour", () => {
    runsOn("terminal/FirstVisit.tsx", "world/logic/useTour.ts", "} = useTour(props);", [
      '"/api/tour"',
      "localStorage.setItem(",
      "visibleTourTarget(",
      'e.key === "Escape"',
      '"tour.stop26.title"',
    ]);
    // One account's place is never another's: the tour is built anew when the
    // account changes, and only then.
    assert.match(code("terminal/FirstVisit.tsx"), /<AccountTour key=\{owner \?\? "anonymous"\} tenant=\{owner\}/);
  });

  it("signing out on useSignOut, in both kinds of build", () => {
    const decides = ['"/api/auth/logout"', "usePrivy()", "await logout()", "Sign-out did not finish."];
    runsOn("terminal/SignOut.tsx", "world/logic/useSignOut.ts", "} = useSignOutWithPrivy({ after, onStart, onError });", decides);
    runsOn("terminal/SignOut.tsx", "world/logic/useSignOut.ts", "} = useSignOutServerOnly({ after, onStart, onError });", decides);
  });

  it("the wallet sign-in on useWalletSignIn", () => {
    runsOn("terminal/HostedControls.tsx", "world/logic/useWalletSignIn.ts", "=useWalletSignIn({onDone});", [
      `method:"personal_sign"`,
      `"/api/auth/verify"`,
    ]);
  });

  it("the funding panel on fundingNotices", () => {
    runsOn("terminal/HostedControls.tsx", "world/logic/fundingNotices.ts", "=fundingNotices(account);", [
      "blockerAdvice(",
      "!advice.funding",
      "energyRemedies(",
      "demoOwnerPrivateKey",
    ]);
  });

  it("the risk question on useRiskLevel", () => {
    runsOn("terminal/HostedControls.tsx", "world/logic/useRiskLevel.ts", "= useRiskLevel({ onDone, owner });", [
      "RISK_PROFILES[level].settings",
      "levelOf(",
    ]);
  });

  it("and the app tells every screen that saves a setting whose it is", () => {
    const app = code("terminal/App.tsx");
    const drawn = [...app.matchAll(/<(?:Agent|Profile)\s/g)].map((m) => app.slice(m.index, app.indexOf("/>", m.index)));
    assert.equal(drawn.length, 3, "the talk twice, and a profile");
    for (const props of drawn) assert.match(props, /\sowner=\{account\?\.session\.address \?\? null\}\s/);
    assert.match(code("terminal/HostedControls.tsx"), /<RiskBar [^/]*owner=\{account\?\.session\.address \?\? null\}\/>/);
    // And each of them passes it on to what saves.
    const agent = code("terminal/screens/Agent.tsx");
    assert.match(agent, /<NameChip [^/]*owner=\{owner\} [^/]*\/>/);
    assert.match(agent, /<Proposals [^/]*owner=\{owner\} \/>/);
    assert.match(code("terminal/screens/Profile.tsx"), /<BookSwitch [^/]*owner=\{owner\} \/>/);
  });

  it("and what an account is, is said once", () => {
    assert.match(code("terminal/account-state.ts"), /export interface AccountState \{/);
    assert.match(code("terminal/HostedControls.tsx"), /export type \{ AccountState \} from "\.\/account-state";/, "the old place passes the name on");
    assert.doesNotMatch(code("terminal/HostedControls.tsx"), /interface AccountState/);
  });
});

describe("an owner's yes is carried out in one place", () => {
  const files = (function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = dir + name;
      if (statSync(full).isDirectory()) return walk(full + "/");
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full.slice(SRC.length)] : [];
    });
  })(SRC).filter((f) => !f.startsWith("app/api/"));
  const having = (what: RegExp) => files.filter((f) => what.test(code(f)));

  it("NO OTHER FILE SENDS AN ORDER, but the Perps book's own paper orders", () => {
    // `/api/orders` with nothing after it is where an order goes. order-follow
    // reads the open ones from there and sends nothing.
    const reach = having(/["'`]\/api\/orders["'`]/).filter((f) => f !== "terminal/order-follow.ts" && !/perps/i.test(f));
    assert.deepEqual(reach, ["world/logic/confirmWith.ts"]);
    assert.doesNotMatch(code("terminal/order-follow.ts"), /method:/, "and following an order sends nothing");
    // `/api/snipe` finds out which coin a name means and places nothing. The card asks it too, before there is a yes to give.
    assert.deepEqual(having(/["'`]\/api\/snipe["'`]/), ["world/logic/confirmWith.ts", "world/parts/order-seek.tsx"]);
    assert.doesNotMatch(code("world/parts/order-seek.tsx"), /api\/orders|confirmWith|\.confirm\(/, "looking a name up sends no order");
    assert.doesNotMatch(code("app/api/snipe/route.ts"), /writeCommand|placeRecoveryCheckedOrder|\bfetch\(/, "and neither does the address it asks: an order is placed with one of these two, in app/api/orders");
  });

  it("AND NO OTHER FILE RUNS THE CARD", () => {
    // The controller's `confirm` is handed what to do. A drawing presses the
    // one below; it never brings its own.
    assert.deepEqual(having(/\bchat\.confirm\(/), ["world/logic/confirmWith.ts"]);
  });
});
