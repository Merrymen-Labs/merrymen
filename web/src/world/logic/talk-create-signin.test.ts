/**
 * THE PAGES RUN ON ONE LOGIC, AND THERE IS ONE COPY OF IT.
 *
 * What a page knows stands in world/logic, apart from its drawing, so that two
 * drawings of one thing cannot differ. That only holds while nobody keeps a
 * second copy: two pages that decide apart will one day disagree, and here
 * they would disagree about money.
 *
 * One check per hook: every page that needs it calls it, and the sentence that
 * decides is in the hook and in none of the pages.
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
  assert.match(screen, new RegExp(`import \\{[^}]*\\} from "(?:@/world/logic|(?:\\.\\./)+logic|\\.)/${name}";`), `${user} imports ${name}`);
  assert.ok(screen.includes(call), `${user} calls it: ${call}`);
  for (const sentence of decides) {
    assert.ok(logic.includes(sentence), `${hook} decides it: ${sentence}`);
    assert.ok(!screen.includes(sentence), `${user} keeps no second copy: ${sentence}`);
  }
}

const files = (function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = dir + name;
    if (statSync(full).isDirectory()) return walk(full + "/");
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full.slice(SRC.length)] : [];
  });
})(SRC).filter((f) => !f.startsWith("app/api/"));
const having = (what: RegExp) => files.filter((f) => what.test(code(f)));

describe("each page runs on the one logic", () => {
  it("the talk on useTalk", () => {
    runsOn("world/places/home/talk/talker.tsx", "world/logic/useTalk.ts", " = useTalk({ mine, ", [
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

  it("making one, for oneself, for an assistant and once more after a stop, on useCreate, which alone mints the first permission", () => {
    for (const [page, call] of [["world/places/first/index.tsx", " = useCreate({ account: o.account, "], ["world/places/outside/Setup.tsx", " = useCreate({ account, accountFailed, assistantProposalId, "], ["world/logic/useStartAgain.ts", " = useCreate({ account, accountFailed, "]] as const) runsOn(page, "world/logic/useCreate.ts", call, [
      "createPrivyOwnedWallet(",
      "retryGrantHandoff(",
      "approveMcpCreateSetup(",
      "recoverableFor(",
      "needsPermissionReplacement(",
      "inFlight.current=true",
      "void create(",
    ]);
    // What this browser keeps of a wallet is the hook's to write. (first/kept.ts keeps only how far somebody came.)
    assert.ok(code("world/logic/useCreate.ts").includes("localStorage."));
    // A click handler hands its event over as the first argument, and create()'s
    // first argument is "practice or real money". So it is not given out.
    const given = code("world/logic/useCreate.ts").split("\n  return {\n").at(-1)!;
    assert.match(given, /\bstartPractising, goLive, createAsChosen\b/);
    assert.doesNotMatch(given, /\bcreate\b/);
  });

  it("the email and X sign-in on usePrivySignIn, at every door", () => {
    for (const [page, call] of [["world/places/outside/SignIn.tsx", " = usePrivySignIn({ onDone, directX })"], ["world/places/first/connect.tsx", " = usePrivySignIn({ onDone })"], ["world/places/money/sign-in.tsx", " = usePrivySignIn({ onDone })"], ["world/places/money/huts/sign-in.tsx", " = usePrivySignIn({ onDone })"]] as const) runsOn(page, "world/logic/usePrivySignIn.ts", call, [
      "createPrivyWalletOnce(",
      "getEmbeddedConnectedWallet(",
      '"personal_sign"',
      '"/api/auth/privy"',
      "clearPrivySignIn(",
      "initOAuth(",
      "cancelAttempt(",
    ]);
  });

  it("the picture field on useAgentImage", () => {
    runsOn("world/places/settings/things/me.tsx", "world/logic/useAgentImage.ts", "} = useAgentImage({ kind, slug })", [
      "/api/agent-image/me/",
      "publishAgentImage(",
      "URL.createObjectURL(",
      "URL.revokeObjectURL(",
    ]);
  });

  it("the picture of a sale's result on usePnlCard", () => {
    runsOn("world/places/home/hills/picture.tsx", "world/logic/usePnlCard.ts", " = usePnlCard({ tradeId, symbol: name, onClose })", [
      "/api/pnl?trade=",
      "node.showModal()",
      "navigator.share(",
      "navigator.clipboard.write(",
      "URL.revokeObjectURL(",
      "press < reported.current",
    ]);
  });

  it("telling your agent how to work on useTellHim", () => {
    runsOn("world/places/settings/field.tsx", "world/logic/useTellHim.ts", " = useTellHim({ values: form.view.values ", [
      "understandSettingsText(",
      "decodeProposalLink(",
      "buildProposal(",
      "body.owner = props.owner",
      "putSettings(body)",
      "props.onApplied()",
    ]);
    // What a change risks is drawn beside it, before the button that approves it.
    const drawn = code("world/places/settings/field.tsx");
    const warns = drawn.indexOf("riskWarning(r.risk, r.after)"), approves = drawn.indexOf("onDraw={t.approve}");
    assert.ok(warns > 0 && approves > warns);
    // And what was left out is said even when nothing else is on offer.
    assert.match(code("world/logic/useTellHim.ts"), /const proposed = proposal !== null && \(rows\.length > 0 \|\| refused\.length > 0\);/);
  });

  it("the coins your agent asks for on useProposals", () => {
    runsOn("world/places/home/hills/wants.tsx", "world/logic/useProposals.ts", " = useProposals({ owner })", [
      '"/api/proposals"',
      '"/api/settings"',
      "basketNow(",
      "withSymbol(",
      "FOLD_KEY",
      "nextTokens.push(",
    ]);
  });

  it("the short tour on useTour", () => {
    runsOn("world/places/first/tour.tsx", "world/logic/useTour.ts", " = useTour({ login, stops: ", [
      "localStorage.setItem(",
      'e.key === "Tab"',
    ]);
    // One account's place is never another's: the tour is built anew when the
    // account changes, and only then.
    assert.match(code("world/places/first/tour-call.tsx"), /<Tour key=\{account\?\.session\.address \?\? ""\}/);
  });

  it("signing out on useSignOut, in both kinds of build", () => {
    const decides = ['"/api/auth/logout"', "usePrivy()", "await logout()", "Sign-out did not finish."];
    runsOn("terminal/SignOut.tsx", "world/logic/useSignOut.ts", "} = useSignOutWithPrivy({ after, onStart, onError });", decides);
    runsOn("terminal/SignOut.tsx", "world/logic/useSignOut.ts", "} = useSignOutServerOnly({ after, onStart, onError });", decides);
    for (const page of ["world/places/settings/things/account.tsx", "world/places/money/account.tsx", "world/places/money/out-door.tsx", "world/places/first/decide.tsx"]) runsOn(page, "world/logic/useSignOut.ts", " = useSignOut({ after: ", decides);
  });

  it("the wallet sign-in on useWalletSignIn", () => {
    for (const [page, call] of [["world/places/outside/SignIn.tsx", " = useWalletSignIn({ onDone })"], ["world/places/first/connect.tsx", " = useWalletSignIn({ onDone })"], ["world/places/money/sign-in.tsx", " = useWalletSignIn({ onDone })"], ["world/places/money/huts/sign-in.tsx", " = useWalletSignIn({ onDone })"]] as const) runsOn(page, "world/logic/useWalletSignIn.ts", call, [
      `method:"personal_sign"`,
      `"/api/auth/verify"`,
    ]);
  });

  it("the pages that ask for money on fundingNotices", () => {
    for (const [page, call] of [["world/places/outside/Fund.tsx", " = fundingNotices(account)"], ["world/places/money/add.tsx", " = o.account ? fundingNotices(o.account).energy : null"]] as const) runsOn(page, "world/logic/fundingNotices.ts", call, [
      "blockerAdvice(",
      "!advice.funding",
      "energyRemedies(",
      "demoOwnerPrivateKey",
    ]);
  });

  it("how bold it is, asked in one place: the six numbers of a level go into the form in Settings, and only its board keeps them", () => {
    // What a level writes, for whom, and that numbers of nobody's level are never called one, is pressed in places/settings/level.test.ts.
    assert.deepEqual(having(/RISK_PROFILES\[[^\]]+\]\.settings/).filter((f) => !f.startsWith("mcp/")), ["terminal/mcp-create-setup.ts", "world/places/settings/controls.tsx"]);
    assert.match(code("terminal/mcp-create-setup.ts"), /!== RISK_PROFILES\[level\]\.settings\[key\]\) throw refused\(\)/, "the other one only checks what an assistant sent");
  });

  it("and whoever saves a setting is told whose it is", () => {
    // That each page of the settings does it is pressed in settings-save.test.ts, beside this file.
    assert.match(code("world/places/settings/field.tsx"), /useTellHim\(\{[^;]*owner: form\.view\.owner,/);
    assert.match(code("world/places/home/hills/wants.tsx"), /const owner = o\.account\?\.session\.address \?\? null;/);
  });

  it("and what an account is, is said once", () => {
    assert.match(code("terminal/account-state.ts"), /export interface AccountState \{/);
    assert.match(code("terminal/HostedControls.tsx"), /export type \{ AccountState \} from "\.\/account-state";/, "the old place passes the name on");
    assert.doesNotMatch(code("terminal/HostedControls.tsx"), /interface AccountState/);
  });
});

describe("an owner's yes is carried out in one place", () => {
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
