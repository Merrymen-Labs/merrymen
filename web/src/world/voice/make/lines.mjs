// THE SENTENCES THAT NEVER CHANGE, in English, word for word as they stand in the words files of the app. The page finds
// a recording by its very words. When somebody changes a sentence there, its recording is no longer found: a small sound
// is heard instead, and `files.test.ts` says which sentence has to be recorded again. So nothing old is ever spoken.
//
// For each: where it stands, its words, how it is meant (for the voice, nobody hears that), and what is different for one
// of the three. `early`: fetched before it is needed.

/** Written one way, said another. As many words as before, so that the letters still know when they are due. */
export const SPOKEN = { "ETH": "/iːθ/", "ETH,": "/iːθ/,", "ETH.": "/iːθ/.", "SOL": "/sɑːl/", "SOL,": "/sɑːl/," };
export const spoken = (text) => text.split(" ").map((w) => SPOKEN[w] ?? w).join(" ");
/** Shouted, and therefore louder than what is only said. */
export const SHOUT = new Set(["Got it!", "Sold!", "Hey!", "Put me down!"]);

const TWO = ["robin", "wren"], BIG = ["john"];
const SETS = {
  play: [
    ["play", "Go on, play with me.", "[playful, inviting]", { john: "[amused, inviting]", wren: "[teasing]", early: true }],
    ["pokeOn", "Hey!", "[surprised, laughing]", { john: "[mildly surprised, amused]", wren: "[surprised, cheeky]", early: true }],
    ["pokeCaught", "Got you.", "[triumphant, playful]", { john: "[dry, pleased]", wren: "[smug]" }],
    ["pokeOver", "I saw that one coming.", "[cheeky]", { john: "[dry, amused]", wren: "[smug]" }],
    ["strokeOn", "Mmm. A bit to the left.", "[content, sleepy]", { early: true }],
    ["strokeOver", "Why did you stop?", "[disappointed, playful]", { john: "[calm, a little disappointed]" }],
    ["tickleOn", "No, no, stop, stop it!", "[laughing while being tickled]", { early: true }],
    ["tickleOver", "Phew. My ribs.", "[breathless, amused]"],
    ["liftOn", "Put me down!", "[startled, laughing]", { only: TWO, early: true }],
    ["liftOver", "At your service, all the same.", "[breathless, gallant]", { only: TWO }],
    ["throwOver", "I meant to land like that.", "[winded, dignified]", { only: TWO }],
    ["liftBigOn", "My turn. Up you go.", "[amused, straining slightly]", { only: BIG, early: true }],
    ["liftBigOver", "Nobody lifts me.", "[calm, dry]", { only: BIG }],
    ["circleOn", "Round and round. Stop, stop.", "[dizzy, laughing]"],
    ["circleOver", "Is the ground still there?", "[dizzy, groggy]"],
    ["clapOn", "I know this one.", "[delighted]", { john: "[pleased, low]" }],
    ["clapOver", "Thank you, thank you.", "[breathless, gracious]", { john: "[dry, pleased]" }],
    ["walkOn", "What's over there?", "[curious]"],
    ["walkOver", "Nothing. I like my own spot better.", "[cheerful]", { john: "[content]", wren: "[unimpressed]" }],
    ["raceOn", "Watch this.", "[eager, confident]", { john: "[calm, confident]", wren: "[confident, cheeky]" }],
    ["raceOver", "Once round the hill. Nobody caught me.", "[breathless, proud]"],
    ["acornOn", "Look what the oak gave me.", "[delighted, hushed]", { john: "[warmly, pleased]" }],
    ["acornOver", "Oops. Did that hit you?", "[guilty, trying not to laugh]", { john: "[deadpan, amused]" }],
    ["tired", "Enough of that one for a minute.", "[breathless, friendly]", { john: "[calm, friendly]" }],
    ["no", "Not that one again yet. Pick another.", "[playful, refusing]", { john: "[calm, amused]", early: true }],
    ["soon", "I'll be right with you.", "[friendly, busy]"],
    ["unseen", "I can't move here, but I can feel it.", "[amused]"],
    ["later", "Not now. Something else comes first.", "[serious, friendly]"],
    ["liftStillOn", "Hey, that's my hood.", "[mock offended]"],
    ["liftStillOver", "Thank you.", "[politely, relieved]"],
    ["throwStillOn", "I'd rather stay on my feet.", "[cautious, friendly]", { john: "[calm, firm]" }],
    ["throwStillOver", "Somebody else can fly today.", "[cheerful]", { john: "[dry]" }],
    ["circleStillOn", "I feel dizzy just thinking of it.", "[queasy, amused]"],
    ["circleStillOver", "Better now.", "[relieved]"],
    ["clapStillOn", "I'll only nod along.", "[relaxed]"],
    ["clapStillOver", "That was a good one.", "[pleased]"],
    ["walkStillOn", "I can see it from here.", "[relaxed]"],
    ["walkStillOver", "Very nice over there.", "[pleased, unhurried]", { wren: "[dry]" }],
    ["raceStillOn", "Not today. I'm standing well here.", "[relaxed, friendly]"],
    ["raceStillOver", "The hill can wait.", "[content]"],
    ["acornStillOn", "An acorn? The oak can keep it.", "[amused]"],
    ["acornStillOver", "It's a good one, though.", "[admitting it, warmly]"],
  ],
  world: [
    ["got", "Got it!", "[triumphant shout]", { john: "[pleased, loud]", early: true }],
    ["sold", "Sold!", "[bright shout]", { john: "[firm, loud]", early: true }],
    ["sent", "Sent", "[brisk]"],
  ],
  show: [
    ["lossStop+lossStopWhy", "I've stopped buying. My money is too far under its best. I can still sell.", "[calm, serious]"],
    ["ending1", "My permission ends tomorrow.", "[calm, friendly]"],
    ["ending0", "My permission ends today.", "[calm, a little urgent]"],
    ["renewed", "I've picked up my new permission.", "[pleased]"],
    ["started", "I can trade again.", "[pleased, ready]"],
    ["peekEnded", "My permission has ended", "[calm, serious]"],
  ],
  home: [["stopped", "Stopped. I buy nothing and sell nothing.", "[calm, plain]"]],
  first: [
    ["mHello0", "Hello. I brought my own bow.", "[bright, friendly]", { john: "[warm, dry]", wren: "[cheeky]" }],
    ["mHello1", "Pick me. I'm quick and stubborn.", "[eager, cheeky]", { john: "[dry, amused]" }],
    ["mHello2", "Nice hill. Shall we?", "[cheerful, inviting]", { john: "[easygoing, inviting]" }],
    ["mHello3", "Hi. I don't bite. Coins do.", "[playful, dry]"],
    ["mHello4", "Give me a limit. I'll grumble and keep it.", "[mock grumpy, warm]"],
    ["mHello5", "Hey. I talk a lot. Fair warning.", "[cheerful, fast]", { john: "[deadpan]", wren: "[fast, cheeky]" }],
    ["mHello6", "They said there would be soup.", "[hopeful]", { john: "[deadpan, hopeful]" }],
    ["mHello7", "Oh good. It's you.", "[relieved, warm]"],
    ["mRenamed", "I like it. That's me now.", "[delighted]", { john: "[warm, pleased]" }],
  ],
  // The answers that are asked for most. What may still change (what it costs, what Merrymen earns, dates, prices) is not among them.
  ask: [
    ["aHere", "Ask me anything. I know what I do, what I cost and how you stop me.", "[warm, inviting]", { john: "[warm, easygoing]", wren: "[quick, inviting]" }],
    ["aNone", "I don't know that one.", "[apologetic, light]", { john: "[plain, amused]" }],
    ["aWhat", "I'm a trading agent: a program with a face. I'll trade coins for you, inside limits that you set.", "[friendly, clear]", { wren: "[quick, wry]" }],
    ["aLose", "Yes. Everything you put in can be gone. Never more than that, because I don't borrow.", "[calm, serious]"],
    ["aReal", "Real money. I look like a game, but my trades aren't one.", "[calm, sincere]"],
    ["aBuys", "Coins that many people are trading right now. Mostly memecoins: jokes with a price.", "[friendly, amused]", { john: "[calm, dry]", wren: "[quick, wry]" }],
    ["aStop", "Pull the red Stop rope. Once I'm yours, it hangs on every page.", "[clear, friendly]"],
    ["aWhose", "You do. It lies in an account of your own, and taking it out needs your sign-in.", "[calm, reassuring]"],
    ["aSign", "One permission: what I may do with your money, how much at once, and until when.", "[clear, calm]"],
    ["aWallet", "No. Email or X is enough. When you sign in, a wallet is made for you.", "[friendly, easy]"],
    ["aLimit", "You set the most for one buy. If I try more than that, the account itself turns me away.", "[clear, calm]"],
    ["aOut", "You sign, and it goes to any address you choose on Robinhood Chain. Nobody makes you wait.", "[clear, friendly]"],
    ["aPayIn", "You send USDG to my address. If you have ETH or SOL, it turns into USDG on the way.", "[clear, friendly]"],
    ["aCard", "No. Merrymen takes no cards and doesn't sell crypto.", "[plain, friendly]"],
    ["aExchange", "Yes, if it can send USDG on Robinhood Chain. If not, move ETH or SOL to a wallet app first.", "[helpful, clear]"],
    ["aDecides", "No person. Fixed rules pick the coins, and an AI has to say yes before each buy.", "[clear, calm]"],
    ["aSafe", "Not from losing: I can be wrong many times in a row. But taking money out needs your sign-in.", "[calm, sincere]"],
    ["aScam", "Fair question. Don't trust my smile. Read the code, look at the trades, and put in little.", "[sincere, respectful]"],
    ["aEarn", "I can't promise that. Nobody can, and whoever does is lying.", "[calm, sincere]"],
    ["aResults", "Nothing yet. I'm new, and I haven't made a single trade.", "[honest, light]"],
    ["aTip", "That I can't tell you. Nobody knows which one goes up, and nothing I say is advice.", "[friendly, firm]"],
    ["aTrap", "Then it can be worth nothing within a minute, and sometimes nobody can sell it any more.", "[calm, serious]"],
    ["aLogin", "Then nobody can get the money back. Not me, not Merrymen.", "[calm, serious]"],
    ["aOff", "I keep going. I run on Merrymen's computers, not on your phone.", "[cheerful]", { john: "[easygoing]", wren: "[quick, wry]" }],
    ["aMemecoin", "A coin made around a joke, a picture or a name. It has a price, and nothing stands behind it.", "[friendly, amused]", { john: "[calm, dry]", wren: "[quick, wry]" }],
    ["aHuman", "No. I'm a program, and so is my smile.", "[amused]", { john: "[dry, amused]", wren: "[wry]" }],
    ["aUnsure", "Then wait. Nothing here runs out, and nobody hurries you.", "[warm, unhurried]"],
    ["aJoke", "A memecoin walks into a bar. A minute later there is no bar.", "[deadpan]"],
    ["aHi", "Hello. Ask me what I do, what I cost, or how you stop me.", "[cheerful]", { john: "[warm, easygoing]" }],
    ["aThanks", "Any time. It's nice to be asked.", "[warm]"],
  ],
};
/** By their words: { name, keys, set, say, only?, early? }. Two places with the same words share one recording. */
export const LINES = {};
for (const [set, rows] of Object.entries(SETS)) for (const [key, text, say, o = {}] of rows) {
  const l = (LINES[text] ??= { name: key.replace(/\+.*/, "").replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), keys: [], set, say, ...o }); l.keys.push(`${set}.${key}`);
}
/** Words that are a sound already: a yell, written down. */
export const SAME = { "Waaah!": "yell" };

/** What one of them is asked to say, a dozen sentences to a recording with a long pause between them: [{ prompt, texts }]. */
export function scripts(figure, texts = Object.keys(LINES), most = 12) {
  const mine = texts.filter((t) => !LINES[t].only || LINES[t].only.includes(figure)), out = [];
  for (const set of Object.keys(SETS)) { const of = mine.filter((t) => LINES[t].set === set), n = Math.max(1, Math.ceil(of.length / most)); for (let i = 0; of.length && i < n; i++) out.push(of.slice(Math.round((i * of.length) / n), Math.round(((i + 1) * of.length) / n))); }
  // A handful of short ones shares a recording with the next.
  for (let i = 0; i + 1 < out.length; ) if (out[i].length + out[i + 1].length <= most) out.splice(i, 2, [...out[i], ...out[i + 1]]); else i++;
  return out.map((l) => ({ texts: l, prompt: l.map((t) => `${LINES[t][figure] ?? LINES[t].say} ${spoken(t)}`).join("\n\n[long pause]\n\n") }));
}
