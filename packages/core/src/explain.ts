/**
 * WHAT MERRYMEN MEANS BY ITS OWN WORDS.
 *
 * The chat could always talk about YOUR agent — its equity, its positions, what
 * it did this morning. It could not explain what any of those words mean, so
 * every question of the form "what IS this" hit a model with no product
 * knowledge, and a model with no product knowledge does one of two things:
 * refuses, or invents something plausible about how crypto usually works. On a
 * screen where somebody has just sent real money, the second is worse.
 *
 * Testers asked, in one hour:
 *
 *   "I tried to fund my wallet with USDG but it didn't arrive"   (it had)
 *   "recovery key is only a bunch of dots"                       (by design)
 *   "couldn't read your owner key — don't fund this account"     (nothing wrong)
 *   "your wallet is on 0x… but you signed in as 0x…"             (two wallets, deliberately)
 *
 * Every one of those has a precise answer that lives in this codebase and
 * nowhere else. A general-purpose model cannot know that merrymen's `equity`
 * excludes ETH, that a balance can sit at an address with no contract deployed,
 * or that the owner key and the login wallet were never the same key. So the
 * answers are written down HERE, next to the code that makes them true, and the
 * chat is given the relevant ones rather than asked to remember.
 *
 * THREE RULES, and they are the whole design:
 *
 *  1. GROUNDED OR ABSENT. Every entry describes what this code does, cited to
 *     the file that does it. If merrymen's meaning differs from the industry
 *     meaning, the difference IS the entry — that gap is where users get hurt.
 *  2. SELECTED DETERMINISTICALLY. Which concepts reach the prompt is decided by
 *     this file, by matching words, not by a model choosing what to look up. A
 *     retrieval step that can hallucinate its own inputs is not retrieval.
 *  3. SILENCE IS AN ANSWER. A question that matches nothing returns nothing,
 *     and the prompt then tells the agent to say it does not know. The failure
 *     mode this replaces is a confident answer about a product the model has
 *     never seen.
 *
 * HOW A SENTENCE OF THE APP IS QUOTED. What stands in “curly quotes” in an
 * entry stands on a page today, word for word, with … where the page puts a
 * name, an amount or a time. `explain.test.ts` looks every one of them up in
 * the app's own words, so a sentence that is reworded there fails here instead
 * of being explained to somebody who can't find it. What the app USED to say is
 * kept as an alias: people remember old words, and quote them, for a long time.
 *
 * WHERE TO GO is said with the names the app's places carry, and with the
 * address where that helps. `web/src/world/logic/directions.test.ts` follows
 * every one of those addresses and fails when it leads nowhere.
 *
 * PURE. No I/O, no model, no chain. Handed a question, returns entries.
 */

export interface Concept {
  /** The word or the sentence as an owner meets it in the app now. */
  term: string;
  /**
   * Other ways somebody might say it, lowercase, the words of earlier versions
   * of the app among them. These are what the matcher actually reads — a person
   * types "my money isn't showing", not "equity".
   */
  aliases: readonly string[];
  /** One or two sentences, no jargon, for somebody who has just sent money. */
  plain: string;
  /** The mechanism, one sentence. Why it works this way HERE. */
  because: string;
  /** What people mistake it for, or the industry meaning that differs. */
  confusable?: string;
  /**
   * Where in this repo the behaviour lives, so an answer can be checked: a path,
   * and in brackets the names to look for in that file. No line numbers — they
   * are wrong within a week, and nothing notices.
   */
  evidence: string;
}

/**
 * Words that match everything and therefore mean nothing to a matcher. Kept
 * short on purpose: this is a stop-list for scoring, not a language model.
 */
const NOISE = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "been", "am", "do", "does",
  "did", "my", "me", "i", "you", "your", "it", "its", "this", "that", "these",
  "those", "what", "why", "how", "when", "where", "who", "which", "and", "or",
  "but", "if", "of", "to", "in", "on", "at", "for", "with", "about", "from",
  "can", "could", "would", "should", "will", "not", "no", "yes", "so", "just",
  "get", "got", "have", "has", "had", "there", "here", "any", "some", "mean",
  "means", "meaning", "explain", "tell", "know", "see", "show", "help", "please",
]);

/**
 * Apostrophes out, both sides.
 *
 * A tester typed "it didnt arrive" while the alias read "didn't arrive", so the
 * one entry that answers exactly that question did not match. People also type
 * whatever curly quote their phone inserts. Neither is a different question.
 */
const flatten = (s: string) => s.toLowerCase().replace(/['’ʼ]/g, "");

/** Lowercase word list, punctuation dropped, noise removed. */
function words(text: string): string[] {
  return (flatten(text).match(/[a-z0-9$]+/g) ?? []).filter((w) => w.length > 1 && !NOISE.has(w));
}

/**
 * How well does one concept answer this question?
 *
 * A MULTI-WORD ALIAS BEATS A SINGLE WORD, because "session key" appearing
 * intact is far stronger evidence than "key" appearing anywhere. Scoring by
 * phrase length is what stops "key" dragging in every custody entry the moment
 * somebody types the word.
 */
function score(concept: Concept, question: string, tokens: readonly string[]): number {
  const haystack = flatten(question);
  let total = 0;
  const candidates = [flatten(concept.term), ...concept.aliases.map(flatten)];
  for (const candidate of candidates) {
    if (candidate.includes(" ")) {
      // Phrases are matched against the raw question, so word order counts.
      if (haystack.includes(candidate)) total += 3 + candidate.split(" ").length;
    } else if (tokens.includes(candidate)) {
      total += 2;
    }
  }
  return total;
}

/**
 * The concepts worth putting in front of the model for this question.
 *
 * BOUNDED, because prompt size is the real cost driver and because ten entries
 * about adjacent things is how an answer becomes a lecture. Ties break on the
 * order entries are written in, so the list's own ordering is the editorial
 * decision about what matters most.
 */
export function conceptsFor(
  question: string,
  concepts: readonly Concept[] = CONCEPTS,
  limit = 4,
): Concept[] {
  const tokens = words(question);
  if (tokens.length === 0) return [];
  return concepts
    .map((concept, index) => ({ concept, index, points: score(concept, question, tokens) }))
    .filter((row) => row.points > 0)
    .sort((a, b) => b.points - a.points || a.index - b.index)
    .slice(0, limit)
    .map((row) => row.concept);
}

/**
 * One entry, by exact term. For a tooltip beside a number on screen. An old
 * name finds its entry too, where it is one of the aliases, whole: a label
 * somebody wrote years ago still means the same thing.
 *
 * SEPARATE FROM `conceptsFor` ON PURPOSE. That one is fuzzy because a person
 * types a sentence; this one is exact because a label knows precisely which
 * thing it is labelling, and a tooltip that fuzzy-matched its way onto the
 * wrong definition would be worse than no tooltip. Returns undefined rather
 * than a fallback, so a caller that names a term that no longer exists renders
 * nothing instead of something else's explanation.
 */
export function conceptByTerm(term: string, concepts: readonly Concept[] = CONCEPTS): Concept | undefined {
  const want = term.trim().toLowerCase();
  return concepts.find((c) => c.term.toLowerCase() === want)
    ?? concepts.find((c) => c.aliases.some((alias) => alias.toLowerCase() === want));
}

/**
 * The SHORT form, for a tooltip beside a number.
 *
 * A hover has one breath. The chat entries run three sentences because the
 * chat can be asked a follow-up; a popover cannot, and a 600-character
 * tooltip is one nobody finishes — which makes it decoration rather than an
 * explanation. So this takes the first two sentences and stops.
 *
 * No `because`: the mechanism is for somebody who asked twice.
 */
export function conceptTooltip(term: string, concepts: readonly Concept[] = CONCEPTS): string {
  const c = conceptByTerm(term, concepts);
  if (!c) return "";
  // BUDGETED BY LENGTH, NOT BY SENTENCE COUNT. Two sentences left the
  // drawdown entry at 95 characters, stopping before it said what the brake
  // actually does; the same rule left another at 250. Take whole sentences
  // while they fit, and always take at least one.
  const parts = c.plain.match(/[^.!?]+[.!?]+/g) ?? [c.plain];
  const out: string[] = [];
  for (const part of parts) {
    if (out.length > 0 && out.join(" ").length + part.length > 360) break;
    out.push(part.trim());
  }
  return out.join(" ").replace(/\s{2,}/g, " ").trim();
}

/**
 * Render concepts for a prompt.
 *
 * `confusable` is included because it is often the ENTIRE answer: somebody
 * asking "why didn't my USDG arrive" is not missing a definition, they are
 * holding a wrong one.
 */
export function renderConcepts(concepts: readonly Concept[]): string {
  if (concepts.length === 0) return "";
  return concepts
    .map((c) => {
      const lines = [`${c.term}: ${c.plain}`, `  why: ${c.because}`];
      if (c.confusable) lines.push(`  often confused with: ${c.confusable}`);
      return lines.join("\n");
    })
    .join("\n\n");
}

/**
 * THE ENTRIES. Ordered by how often somebody new actually asks.
 *
 * Every one is cited. An entry whose citation stops being true is a lie the
 * chat will repeat confidently, so `explain.test.ts` walks these and fails if a
 * cited file no longer exists, if what is named in it is gone, or if a sentence
 * that is quoted here no longer stands in the app.
 */
export const CONCEPTS: readonly Concept[] = [
  {
    term: "“I haven't traded yet.” / “Nothing new since ….”",
    aliases: [
      "quiet",
      "feed is empty",
      "nothing in my feed",
      "no activity",
      "empty feed",
      "nothing new",
      "havent traded yet",
      "hasnt traded",
      "hasnt bought anything",
      "no trades",
      "not trading",
      "isnt trading",
      "isnt it trading",
      "why is nothing happening",
      "nothing has been traded",
      "nothing traded",
      "not doing anything",
      "arent you trading",
      "isnt it buying",
      "arent you buying",
      "not bought anything",
      "havent you bought",
      "hasnt it bought",
      "been traded",
      "no trade yet",
    ],
    plain: "This is how Home says that nothing is wrong and nothing was bought or sold: “I haven't traded yet.” when there never was a trade, “Nothing new since ….” when the last one is more than six hours old. Your Merryman keeps looking and may find nothing it wants; that can take minutes or days. If something stood in its way (no dollars, no ETH, a permission that ended, a hold of ours), Home would say that instead and name the one thing that helps. Touch “Ask why” there and it tells you what it knows about the reason.",
    because: "Home puts every known obstacle before the last trade, so these two sentences are only reached when none of them holds; the reasons an agent gives for doing nothing are one fixed list, one sentence for each cause the records can prove.",
    confusable: "It does not mean that the app is broken. A Merryman that has stopped reporting says “I've been quiet since ….”, and on the hosted app that is for Merrymen to mend, not for you.",
    evidence: "web/src/world/logic/sentence.ts (sentenceOf, QUIET_MS), web/src/lib/why-quiet.ts (REASONS)",
  },
  {
    term: "would buy / would sell",
    aliases: ["would buy", "would sell", "a stated intention", "not traded", "shadow", "why does it say would buy"],
    plain: "An agent wrote down what it would have done, not something it did. Would buy TSLA is an opinion it published, nothing more: no order was placed, no money left the account, and nothing is waiting to go through. You meet these lines under “Agents”, “Just now”, among the ideas.",
    because: "a decision that nothing acts on is marked as such when it is written, and the word is put in front of its action everywhere it is shown, so that it can't be read as a trade.",
    confusable: "Not buying, and not a pending order. Is buying or is selling means that a real order was sent and has not landed yet; would buy means that there is no order.",
    evidence: "web/src/terminal/beat.ts (verb), worker/src/thesis-policy.ts (shadow), web/src/world/logic/news-rows.ts (SHOW_WORDS)",
  },
  {
    term: "“I have dollars, but no ETH for the network fee.”",
    aliases: [
      "no eth",
      "it says it cant trade but there is money in it",
      "no eth for fees",
      "eth for the network fee",
      "gas",
      "no gas",
      "no-gas",
      "out of gas",
      "why was my trade rejected no-gas",
      "send eth",
      "network fee",
    ],
    plain: "Your money is there. On this network two different things are needed in the same account: USDG, the dollars your Merryman trades with, and a little ETH, which is what the network takes as its fee for every trade. You have the first and not the second, and more dollars don't mend that. “Add a little ETH” on that page leads to the address and how much (/deposit#ether). A trade it tried without any stands among the trades as “I had no ETH for the network fee.”: nothing was sent and nothing was lost.",
    because: "the worker refuses with `no-gas` only when the account holds exactly zero ETH and nobody pays its fees; a low balance is warned about and left for the chain to judge, because refusing a trade the chain would have taken is the worse mistake.",
    confusable: "This is not a missing deposit. When the dollars are missing it says “I have nothing to trade with.”",
    evidence: "web/src/world/logic/sentence.ts (no-fee), web/src/world/places/home/worth.ts (noFeeKey), worker/src/index.ts (no-gas)",
  },
  {
    term: "“Merrymen pays the fee for my trades.”",
    aliases: ["fees are covered", "trading fees are covered", "gas sponsored", "sponsored", "do i need eth", "who pays the fee", "pays the fee"],
    plain: "Where Merrymen pays, the network fee of every trade is paid for you, so all your Merryman needs to buy and sell is USDG, the dollars it trades with. Two things are not paid for: taking money out, and renewing or changing the permission. Each of those needs a little ETH in the account. Money, “Add money” (/deposit#ether) says whether it is so for yours.",
    because: "the account's status says whether its fees are sponsored, and the page says one thing or the other from that; the rule for what is still missing (ETH, or sponsored and funded) says outright that sponsorship decides nothing about taking money out.",
    confusable: "Paid for does not mean that you never need ETH.",
    evidence: "web/src/world/places/money/ether.tsx (feePaid), web/src/lib/can-start.ts",
  },
  {
    term: "“Sign in with your wallet first — a hosted agent is bound to the wallet you sign in with.”",
    aliases: ["401", "sign in first", "sign in with your wallet first", "not signed in", "cant arm", "service didnt take it"],
    plain: "You weren't signed in on this browser, or your sign-in had lapsed, so our service did not take what you had just signed. Nothing is lost: the wallet and its limits were kept in this browser before our service was asked. “Connect” again the same way as before, then “Try again” where it says “Signed, but our service didn't take it yet.”, or open the permission page (/grant) and press “Renew it”.",
    because: "the server answers 401 when a request carries no sign-in, and the app has this one sentence for it.",
    confusable: "It is about your sign-in on this site, not about your money or your recovery key.",
    evidence: "web/src/lib/session.ts (refusalMessage), web/src/world/places/first/signing.tsx (hNotStored)",
  },
  {
    term: "“this agent account is already linked to a different login”",
    aliases: ["409", "already linked", "different login", "account taken", "account already linked to a different login"],
    plain: "This agent's account is already registered to another sign-in, so we stopped before saving anything. An account belongs to one login: everything the agent does, its trades, its money, what it holds, is filed under that account, and two logins sharing it would mix two people's records into one. Nothing was taken and no money moved. Sign in the way you did when you made that agent: email and X each open an account of their own.",
    because: "the route asks the store who holds the account before it writes, and answers 409 when that is somebody else; if the store itself can't be read it answers 503, “couldn't check this account's ownership — please try again”, rather than risk a mix-up.",
    confusable: "That second sentence means we could not look, not that somebody else has it.",
    evidence: "web/src/app/api/grants/route.ts (tenantForAccount)",
  },
  {
    term: "“Couldn't verify the account on-chain just now — try again in a moment.”",
    aliases: ["503", "couldnt verify", "try again in a moment", "account derivation", "derivation check", "first-arm identity proof", "squatting"],
    plain: "Before your Merryman starts we check that the account in the permission really belongs to the key that owns it. We work the address out again ourselves and don't believe what the browser sends. That check could not run, because the chain or our own records gave no answer, so we stopped rather than guess. Nothing is lost and no money moved. Wait a moment and try again.",
    because: "the server derives the account from the owner's address and compares the two; a derivation that could not run is answered with 503, never with a refusal, so an honest permission is tried again rather than told that its account is a forgery.",
    confusable: "That your Merryman's address and your own are two different ones is how it is meant to be, not a mix-up.",
    evidence: "web/src/lib/session.ts (refusalMessage), web/src/lib/derive-account.ts (deriveKernelAccountAddress), packages/core/src/derivation.ts (accountsMatch)",
  },
  {
    term: "“I couldn't read your recovery key. Don't put money into this account, and tell us.”",
    aliases: ["couldnt read your owner key", "couldnt read your recovery key", "dont fund this account", "dont put money into this account", "owner key missing", "recovery key missing"],
    plain: "This one is a real alarm, and it should be rare. The page was about to show you the key that controls this account, and there was nothing there to show. Don't send any money to that address until we have looked at it, and write to support@merrymen.dev.",
    because: "the page says this only for an account made with a key of its own when this browser has none for it; an account owned by a sign-in is asked for first and never gets here, because there a missing key is how it is meant to be.",
    evidence: "web/src/world/places/money/own-key.tsx (KeepIt, kyGone)",
  },
  {
    term: "“Show the key” / “Show it” (a recovery key that stays covered)",
    aliases: [
      "recovery key is only dots",
      "recovery key is only a bunch of dots",
      "bunch of dots",
      "dots instead of key",
      "•••• ••••",
      "key is hidden",
      "masked key",
      "cant see my recovery key",
      "cant see my key",
      "reveal key",
      "show my key",
      "show the key",
      "where is my key",
      "where is my recovery key",
    ],
    plain: "A recovery key stays covered until you ask for it, so that nobody who glances at your screen or records it gets it. Nothing is broken and nothing is missing. While you make an agent with a key of its own there is a lock and “Show the key”. Later it stands under Money, “My account”, “Keys” (/you#keys): “Show it”, and after half a minute it covers itself again.",
    because: "the key is written on the page only while it is shown, and the page of the keys takes it away again by itself after thirty seconds.",
    confusable: "If that page says “Your email is the key.” or “Your X account is the key.”, there is no key to show: your sign-in is the key.",
    evidence: "web/src/world/places/first/key.tsx (TheKey), web/src/world/places/money/own-key.tsx (OwnKey, SHOWN_MS), web/src/world/places/money/keys.tsx (Keys)",
  },
  {
    term: "“I'm stopped. My permission is still in this browser.”",
    aliases: ["this wallet isnt active", "wallet isnt active", "desync", "re-arm this wallet", "worker no longer holds its grant", "still in this browser", "dashboard shows no merryman"],
    plain: "Nothing has happened to your money. This browser still holds the permission you signed, but our service doesn't any more: that is so after a stop on another device or from Telegram, and when our service didn't take a new one. Your Merryman trades nothing until it has one again: open the permission page (/grant) and press “Renew it”. Taking money out doesn't need that permission.",
    because: "the page compares the copy in this browser with what the server says it holds, and says so when the first is there and the second is not.",
    confusable: "It does not mean that the account was deleted. The account and what lies in it are on the chain.",
    evidence: "web/src/world/places/money/permission.tsx (pmHeldHere, pmHeldWhy)",
  },
  {
    term: "“Kept in this browser” (accounts you had before)",
    aliases: [
      "wallets you used before",
      "previous wallet",
      "old wallet",
      "old agent",
      "find my old agent",
      "my agent is gone",
      "my balance looks wrong",
      "where did my money go",
      "i funded a wallet and it disappeared",
      "kept in this browser",
    ],
    plain: "Look here first if you sent money to an address and don't see it now. An agent made with a recovery key has an account of its own, and one made later has another: nothing moves from the old one to the new. What you sent still lies there, and the browser that made it keeps its key under Money, “My account”, “Keys” (/you#keys), with what is in it, “Show its recovery key” and “Take its money out”. It stands only in the browser that made it. If you sign in with email or X, try the other way in as well: each of them opens an account of its own.",
    because: "the list is the permission in use and every one that was put aside in this browser before it, and each line reads its money straight from the chain, so it works while our service is down.",
    confusable: "People take one login for one address for ever. That holds for email and X, not for accounts made with a recovery key.",
    evidence: "web/src/world/places/money/keys.tsx (Kept, Saved), web/src/lib/session.ts (listSavedWallets, archivePreviousGrant)",
  },
  {
    term: "Two addresses: your Merryman's account and your sign-in",
    aliases: [
      "this is a smart-account address",
      "not a metamask wallet",
      "metamask shows empty",
      "imported my key and its empty",
      "account address vs owner address",
      "i sent usdg but its not there",
      "wrong address",
      "two addresses",
      "which address do i send to",
      "account address",
      "my address",
      "your address",
    ],
    plain: "You have two addresses, and that is on purpose. The one under Money, “Add money” (/deposit) is your Merryman's account: the money lies there, and that is the one to send to. The other belongs to your sign-in, or to your recovery key. “My account” shows it as “The address of your sign-in” and says what it is: “It only says who you are.” Money for your Merryman doesn't go there.",
    because: "the account is a smart account worked out from the owner's address, it is not that address itself; so the page names both, each with what it is for.",
    confusable: "Whoever imports a recovery key into MetaMask sees that second address, and it is empty. The money is at the first one.",
    evidence: "web/src/world/places/money/account.tsx (acAddress, acOnly, acNot), web/src/world/places/money/add.tsx (usdgHere)",
  },
  {
    term: "“This one is in none of our lists.” / “We could not read our lists.”",
    aliases: ["token not listed", "token unavailable", "token not found", "none of our lists", "not in our lists", "check the address", "cant find this token", "cant find my coin", "market list came back without this token"],
    plain: "Three sentences on a coin's page that look alike and mean different things. “This one is in none of our lists.” = we read our lists and this address is in none of them: it may exist all the same, but we can't say what it is or whether anybody could sell it again. “We could not read our lists. That is our trouble, not this coin's.” = we couldn't look, so try again later. “Token not found. Check the address.” = what was typed is no address of a coin.",
    because: "the page keeps a list that did not answer apart from a list that answered without this coin, and asks the first question first, so an outage of ours never tells you to doubt an address.",
    evidence: "web/src/world/places/market/coin-read.ts (listsRead), web/src/world/places/market/words-coin.ts (unlisted, failed, none)",
  },
  {
    term: "“Making your wallet. This happens once.”",
    aliases: ["creating your wallet", "making your wallet", "setting up the wallet that will own your merryman", "stuck on creating your wallet", "provisioning", "embedded wallet"],
    plain: "This stands there once, right after you connect for the first time, while the wallet that will own your Merryman is made. A few seconds is normal. You get it whichever way you came in, “With email” or “With X”. If nothing moves: “Try again”, open the page in a private window, or use “Reset sign-in”, which only signs this browser out of the sign-in service.",
    because: "the sign-in service is asked to make a wallet for every login, and the page waits while there is none yet; it never takes another wallet of yours in its place.",
    confusable: "It is not your Merryman's account, and it is not the address to send money to.",
    evidence: "web/src/world/places/first/connect.tsx (cMaking), web/src/world/logic/usePrivySignIn.ts (phase), web/src/terminal/Providers.tsx (createOnLogin)",
  },
  {
    term: "“Your wallet is on … but you signed in as ….”",
    aliases: [
      "wallet is on but you signed in as",
      "signed in as",
      "wallet is on",
      "two different addresses",
      "wallet mismatch",
      "wrong account",
      "switch back to that account",
      "address doesn't match",
      "sign out and in again",
    ],
    plain: "Nothing is broken and no money moved. This belongs to agents whose owner signs in with a wallet extension such as MetaMask: the extension has another account selected than the one you signed in with, so the app stops before it asks you to sign anything. Switch back to that account in the extension, or sign out and in again. Whoever signs in with email or X never meets this check; if you do, reload the page, because it is an old copy.",
    because: "before it asks for a signature the app compares the account the extension has open with the one behind the sign-in; for a sign-in with email or X it signs with that sign-in's own wallet and asks no extension.",
    confusable: "It reads like a warning about your money. It is only about which account is selected in the extension.",
    evidence: "web/src/lib/session.ts (signBinding)",
  },
  {
    term: "An address that the explorer shows as empty",
    aliases: [
      "counterfactual",
      "counterfactual account",
      "not deployed",
      "undeployed",
      "explorer shows nothing",
      "why does the explorer show nothing",
      "address is empty on the explorer",
      "no contract at my address",
      "no contract at that address",
      "account has never operated",
      "usdg didn't arrive",
      "my usdg didn't arrive",
      "funds didn't arrive",
      "deposit didn't arrive",
      "money hasn't shown up",
      "didn't arrive",
    ],
    plain: "Your Merryman's address is worked out by maths before anything is written to the blockchain. No contract is put there until its first trade, so a block explorer can show the address as bare. That says nothing about your money: what is sent there is held there. Money, “Add money” (/deposit) watches for it by itself and says when it is in. What was sent on another network than Robinhood Chain does not arrive: “On any other network it is not my address.”",
    because: "the account exists as an address before it exists as a contract, and the app reads what lies at that address straight from the chain.",
    confusable: "Nothing is deployed there is often read as my deposit went nowhere.",
    evidence: "web/src/lib/session.ts (readFunding), web/src/world/places/money/arrived.tsx (watching), web/src/world/places/money/address-sheet.tsx (stuck)",
  },
  {
    term: "Recovery key (owner key)",
    aliases: ["recovery key", "owner key", "private key", "backup key", "seed", "seed phrase", "the key i was told to save"],
    plain: "If your agent was made with a recovery key instead of an email or X sign-in, that key is the one thing that controls its money. It is one long string that starts with 0x, not twelve words. It was made in your browser and stays there; on the hosted app it is never sent to us. You find it under Money, “My account”, “Keys” (/you#keys). If you lose it together with the browser that holds it, nobody can get the money back, Merrymen included.",
    because: "the key is generated in the browser and kept in its storage; it is taken out of the copy of the permission that goes to a hosted server, and a server that is sent one refuses it.",
    confusable: "It is not the key your Merryman trades with, and it is not a password for this site.",
    evidence: "web/src/lib/session.ts (createAgentWallet, demoOwnerPrivateKey), web/src/world/places/money/keys.tsx (Keys)",
  },
  {
    term: "“Your email is the key.” / “Your X account is the key.”",
    aliases: [
      "held by your privy login",
      "no recovery key",
      "nothing to write down",
      "why is there no key for me",
      "email is the key",
      "account is the key",
      "privy owned",
      "privy-owned account",
      "signed in with x",
      "sign in with google",
      "email login",
      "privy",
      "embedded wallet owner",
      "lose my email",
      "lost my email",
    ],
    plain: "If you sign in with email or X there is no recovery key for you to write down, and nothing is missing. The key that owns your Merryman's account lives inside that sign-in. Merrymen has no copy, so it can't show you one and can't replace one: if you lose that email or X account, nobody can bring the money back. So protect that sign-in well. To take money out you sign in the same way as always.",
    because: "such an account is signed for with the sign-in's own wallet and no owner key is stored anywhere here; which kind it is stands sealed in the permission, and every page asks that before it says what a missing key means.",
    confusable: "A missing key means two opposite things. Here it is how it should be. For an agent made with a recovery key it is an alarm: “I couldn't read your recovery key.”",
    evidence: "web/src/world/places/money/keys.tsx (Keys), web/src/lib/session.ts (createPrivyOwnedWallet, isPrivyOwned)",
  },
  {
    term: "“The most on one buy”",
    aliases: ["per trade limit", "per trade", "max per trade", "10 usdg per trade", "trade size", "how much can it spend at once", "biggest trade", "most on one buy", "spend on one trade", "spend per trade", "spend at once"],
    plain: "The largest amount your Merryman can spend on a single buy. Of your spending limits, this is the one the blockchain itself enforces: it is sealed into the permission you signed, so the account refuses a larger buy outright, whatever our software does. It stands under Money, and a touch on it there, or on the lantern at the top left, opens the permission page (/grant). Changing it there, with “Edit signed limits”, takes a new signature and a small network fee in ETH.",
    because: "the amount is part of the rules inside the signed permission, so the account contract turns an over-size call away before anything of ours is asked.",
    confusable: "It stands beside the most in a day, the number of trades and the loss limit, and those are counted by Merrymen's software. The page says which is which: “The account itself keeps to this.” and “Our software keeps to this.”",
    evidence: "packages/core/src/wall.ts (buildCallPermissions, perTradeUsdg), web/src/world/places/money/numbers.tsx (lbEach, kpWall, kpBelt)",
  },
  {
    term: "“The most in one day”",
    aliases: ["per day limit", "daily usd", "daily cap", "daily limit", "daily-cap", "$50 a day", "how much can it spend in a day", "spend a day", "spend per day", "spend in a day", "trades per day", "ops cap", "ops-cap", "max ops per day", "spent today", "most in one day"],
    plain: "The most your Merryman may spend in any 24 hours, and beside it the most trades it may make in that time. Both are counted by merrymen's own software, not by the blockchain: it keeps the running total and stops new buys when it reaches your number. It frees up by itself, bit by bit, as old trades get older than a day, and selling goes on meanwhile. What is used of the day stands under Money, and again on the permission page (/grant).",
    because: "the worker checks every order against what it spent and did in the last 24 hours, read from the ledger; the chain keeps no such count, so what it holds to by itself is the size of one buy, what may be traded and the end date.",
    confusable: "It is not the same kind of promise as the most on one buy, which the account itself checks. And it is not energy, which paces what your Merryman starts by itself.",
    evidence: "worker/src/policy.ts (checkPolicy, daily-cap, ops-cap), web/src/world/places/money/permission.tsx (pmBelt)",
  },
  {
    term: "“Buy nothing more this far below my best”",
    aliases: ["drawdown limit 5%", "drawdown", "drawdown limit", "drawdown breaker", "drawdown-breaker", "breaker", "circuit breaker", "loss breaker", "it stopped after losses", "stopped after losses", "max drawdown", "loss limit", "5 percent", "below my best"],
    plain: "A brake on losses, run by merrymen's own software, not by the blockchain. It remembers the most your account was ever worth. Once it is worth less than that by the share you signed (5%, 10% or 15% on the presets), your Merryman buys nothing new until it is back inside. It can still sell what it holds, and it sells nothing because of this brake. An order it turns away says “I reached the loss limit you set, so I open nothing new.”",
    because: "the worker compares what the account is worth with its highest value before every buy; what gets money out, selling included, is let through first, so that a bad stretch can't lock you into what you hold.",
    confusable: "It is measured from the best value ever reached, not from what you put in. And it is no stop loss: that sells one coin once it fell, and is set in Settings.",
    evidence: "worker/src/policy.ts (drawdown-breaker), web/src/world/places/money/numbers.tsx (lbLoss)",
  },
  {
    // The number is the DEFAULT every signing surface opens on — core
    // autonomy.ts `DEFAULT_PERMISSION_DAYS`, which explain.test.ts holds this
    // entry to, so it cannot drift from what a new agent signs. Written out
    // rather than interpolated: this table is plain literals so a bundle that
    // does not read it (the SDK) can drop it whole. "7 days" stays an alias:
    // agents signed before the monthly default still carry weekly permissions,
    // and their owners ask.
    term: "“My permission ends in … days.”",
    aliases: ["trading permission 30 days", "trading permission", "expiry", "expires", "expire", "30 days", "a month", "monthly", "7 days", "does it expire", "permission ended", "permission ends", "days left", "how long does the permission last", "lantern"],
    plain: "Your Merryman's permission to trade runs for a set number of days — 30 unless you picked another number when you signed; older ones were often 7 or 14, and Solana permissions last at most 168 hours. The lantern at the top left of every page shows the days that are left, and a touch on it opens the permission (/grant). When it ends, your Merryman can't buy or sell until you renew it, which on Robinhood Chain takes a new signature and, on the web, a small network fee in ETH. Nothing happens to your money: it stays where it is, and it is still yours.",
    because: "the end date is part of the signed permission and the account contract checks it, so an old key simply stops working; the default is one number that every page where you sign opens on.",
    confusable: "The end of a permission stops the trading, its sell rules included. It does not touch your money.",
    evidence: "packages/core/src/wall.ts (buildWallPolicies, validUntil), packages/core/src/autonomy.ts (DEFAULT_PERMISSION_DAYS), web/src/world/frame/corners.tsx (Lantern)",
  },
  {
    term: "“Renew it” (a new permission for the same account)",
    aliases: ["renew", "renew it", "how do i renew", "renewing", "renewal", "resign", "re-sign", "sign again", "new permission", "new signature", "dont sign again", "being picked up"],
    plain: "On the permission page (/grant#renew), which the lantern at the top left opens, press “Renew it”. It goes in this order: “First I stop. Then the old one is ended on the chain, and only then you sign the new one.” The account keeps its address and its money. Ending the old one costs a small network fee in ETH out of that account, also where Merrymen pays for trades. If a step doesn't work your Merryman stays stopped, and you can start it again there. Afterwards it says “Being picked up. Don't sign again.”: that takes a few minutes, and a second signature would only cost another fee.",
    because: "a permission can't be changed once it is signed, so a new one replaces it over the same account; the app revokes the old one on the chain first and shows each step.",
    evidence: "web/src/world/places/money/renewal.tsx (Renewal), web/src/lib/permission-revocation.ts, web/src/world/logic/sentence.ts (picked)",
  },
  {
    term: "Who can move your money",
    aliases: ["who holds my money", "who has my money", "who can move my money", "who controls my money", "is my money safe", "is it safe", "can you steal", "take my money", "custody", "custodial", "self-custody", "non-custodial", "run off with my money"],
    plain: "Your money lies in an account of its own on the blockchain, not with Merrymen. Only you can take it out: that needs your sign-in, or your recovery key if you were given one. Your Merryman trades with a weaker key, which our service keeps for it on the hosted app. That key can only trade, within the permission you signed; whoever stole it could still lose your money with it. And no key protects from a bad trade: what it buys can lose all its value.",
    because: "the account is a contract that carries out what its owner signs, and lets the trading key do only what stands in the signed list.",
    confusable: "Merrymen can't take your money out, and can't bring it back for you either when a sign-in or a recovery key is lost.",
    evidence: "packages/core/src/wall.ts (buildWallPolicies), web/src/world/logic/useRecover.ts",
  },
  {
    term: "“Add money”",
    aliases: [
      "add trading funds",
      "add money",
      "deposit",
      "fund my agent",
      "fund my account",
      "send usdg",
      "copy deposit address",
      "copy the address",
      "how do i put money in",
      "how do i deposit",
      "where do i send money",
      "from eth",
      "from sol",
      "buy crypto",
      "with a card",
    ],
    plain: "Money, “Add money” (/deposit) shows your Merryman's own address with “Copy the address”. Send USDG there, and only on Robinhood Chain: what is sent on another network is stuck. If you have ETH or SOL instead, the same page has a way for those: another company, Relay, turns it into USDG on the way, and you sign there with your own wallet. The page watches for the money by itself and says when it is in; usually that takes a few minutes, and an exchange can take longer. Merrymen takes no cards and sells no crypto.",
    because: "money is sent to the account itself, never to Merrymen, and the page reads that account's balance from the chain again and again until it changes.",
    confusable: "Sending money is not the same as turning real trading on, and it does not renew a permission.",
    evidence: "web/src/world/places/money/add.tsx (usdgHere, copyAddress), web/src/world/places/money/address-sheet.tsx (stuck), web/src/world/places/money/convert.tsx",
  },
  {
    term: "“The key I trade with”",
    aliases: ["session key", "agent key", "trading key", "the key the bot uses", "scoped key", "the key i trade with", "demosessionprivatekey"],
    plain: "A second key, made together with the permission, that your Merryman trades with. It is weak on purpose: it can only call the contracts on its list, it can put no more than your limit into one buy, and it stops working on the day your permission ends. The most in a day, the number of trades and the loss limit are counted by Merrymen's own software. Its address stands on the permission page (/grant), where the list of what the account allows opens.",
    because: "a fresh key is made for every permission and wrapped in its rules. If it leaked it would still be held to the list, the size of each buy and the end date, but it could lose money by trading badly inside them.",
    confusable: "It is not your sign-in on this site, and it is not the recovery key.",
    evidence: "web/src/lib/session.ts (mintGrant), web/src/world/places/money/permission.tsx (pmExpert)",
  },
  {
    term: "“The account itself says no” / “Our software counts the rest”",
    aliases: ["the permission wall", "permission wall", "policy wall", "the permissions", "policies", "what the agent can do", "what is it allowed to do", "guardrails", "who enforces the limits"],
    plain: "The two halves of the permission page (/grant). “The account itself says no”: your Merryman trades with a key of its own, and that key comes with a list of the only things it may do. Your account checks the list on the blockchain, not our servers: which coins and which trading places, how much USDG at most into one buy, and the day it ends. “Our software counts the rest”: the most in a day, the number of trades and the loss limit.",
    because: "the list travels with the signed permission and the account contract reads it before it carries anything out; what a trade buys has to come back to that same account.",
    confusable: "They are not equally strong. The first half holds whatever our software does; the second half is our software.",
    evidence: "packages/core/src/wall.ts (buildWallPolicies, buildCallPermissions), web/src/world/places/money/permission.tsx (pmWall, pmBelt)",
  },
  {
    term: "“Stop” and its five seconds",
    aliases: ["stop", "kill switch", "kill", "stop my agent", "stop it", "how do i stop", "merrymen kill", "five seconds", "emergency stop", "red rope", "the rope", "keep going"],
    plain: "The red “Stop” hangs at the top right of every page. One touch, then five seconds in which “Keep going” takes it back; “Stop now” doesn't wait for them. Then our service throws the trading permission away, and from its next check on your Merryman buys nothing and sells nothing; a trade already sent may still go through. Nothing is sold for it, and your money stays where it is. Its own stop-loss is off too, so what it holds can rise or fall. Starting again takes a signature and may cost a small network fee.",
    because: "the five seconds are counted in the browser, then the stored permission is deleted and the worker drops the agent at its next pass; the server never held an owner key, so there is none to lose.",
    confusable: "It stops your Merryman only: with a Perps or a Solana account beside it, “Stop all of mine” ends all three. And a stop does not end the old key on the chain: “End it on the chain” does, for a little ETH. Both stand on the permission page under “End or throw away” (/grant#permission-security). Coins in the launch vault can only be sold by your Merryman, so “Sell first” if you want out of those.",
    evidence: "web/src/world/logic/useStop.ts (stop-mark), web/src/world/logic/stop-mark.ts (COUNT_MS), web/src/world/logic/stop-words.ts (what), web/src/app/api/grants/route.ts (DELETE)",
  },
  {
    term: "“Start again” after a stop",
    aliases: ["start again", "restart", "start my agent", "start it again", "turn it back on", "unstop", "undo the stop", "resume", "how do i start", "start trading again", "trade again", "re-arm", "rearm"],
    plain: "After a stop Home says so and offers “Start again” (/home#start). It takes a signature, like the first time. If the old permission still lives on the chain it is ended first, and that costs a small network fee in ETH. The account stays the same, with its address, what is in it, the name and the face. A few minutes later your Merryman has picked the new permission up; until then it says “Being picked up. Don't sign again.”",
    because: "a stop deletes the permission our service held, so there is nothing to switch back on: a new one has to be signed over the same account.",
    confusable: "A pause from Telegram is something else. /pause there lets your Merryman buy nothing and sell nothing until you send /resume, and nothing has to be signed.",
    evidence: "web/src/world/logic/useStartAgain.ts, web/src/world/places/home/start-page.tsx, worker/src/telegram/executor.ts (setPaused)",
  },
  {
    term: "“End it on the chain”, “Discard & start over”, “Stop all of mine”",
    aliases: ["discard", "start over", "end it on the chain", "end or throw away", "revoke", "revoke on chain", "cancel the key", "delete my agent", "delete my account", "throw away", "stop all", "stop everything", "kill all agents", "stop all agents"],
    plain: "“End or throw away” (/grant#permission-security) stands on the permission page and under Money, on a phone behind “More” there. It has four ways and says what each one leaves behind. “Stop”: it trades no more, but the key it had would still work until it ends. “End it on the chain”: the old key is dead as well, and that costs a little ETH. “Discard & start over”: our service and this browser forget the permission, and you begin again. “Stop all of mine”: Spot, Perps and Solana of this login in one go, and what they remember is lost. None of them sells or sends anything, so take your money out first if you want to leave (/withdraw).",
    because: "deleting the permission stops our software, revoking it on the chain makes every copy of the old key useless, and only the second one needs a transaction.",
    evidence: "web/src/world/places/money/end.tsx (enStop, enChain, enThrow, enAll), web/src/lib/permission-revocation.ts",
  },
  {
    // The first sentences are held by worker/src/own-way-out.test.ts too: an
    // agent made with X or email has no recovery key, and `merrymen recover`
    // cannot help its owner.
    term: "“Take money out”",
    aliases: ["recovery", "get my money out", "take money out", "withdraw", "withdrawal", "cash out", "recover funds", "merrymen recover", "recovery panel", "to my bank", "send my money"],
    plain: "Money, “Take money out” (/withdraw) moves what lies in your Merryman's account to any address you choose on Robinhood Chain. The account's owner signs it, not your Merryman. If you were shown a recovery key when you made the agent, that key is the owner: use it on that page, or run `merrymen recover` on your own machine. If you were not, the wallet you sign in with is the owner: sign in the way you always do and sign there. It works when your Merryman is stopped, and when it never traded; it needs a little ETH in the account for the network fee. Your limits don't apply, because they belong to the trading key. What the page can't send it names: coins in the launch vault can only be sold by your Merryman, so ask for that first.",
    because: "the account is opened with its owner's own signature, which carries none of the trading key's rules, so everything the page can send goes in one operation.",
    confusable: "You can't get your money by importing a recovery key into MetaMask: that shows another address, and it is empty.",
    evidence: "worker/src/recover.ts (planRecovery, recoverFunds), web/src/world/places/money/out.tsx (launch), web/src/world/logic/useRecover.ts",
  },
  {
    term: "“Take it out privately”",
    aliases: ["privately", "private withdrawal", "withdraw privately", "private way out", "gloam", "private balance", "anonymous", "anonymously"],
    plain: "A second, quiet way on the page where you take money out (/withdraw): “Into your private Gloam balance.” It takes only dollars (USDG) that lie in the account, up to 500 at a time, and nothing is sold for it. You sign it yourself; your Merryman gets no new right by it. “The amount, and that it went from me into Gloam, can be seen by everybody.” Gloam is another company's beta software, nobody has finished checking it from outside, and taking money out of it later has fees of its own.",
    because: "the payment is signed by the owner and kept before it is sent, so a lost connection uses the same one again and never makes a second; the network fee is shown before you sign.",
    confusable: "It is not needed for taking money out. The ordinary way on the same page goes to any address you choose.",
    evidence: "web/src/world/places/money/gloam-out.tsx (gName, gMost, gBeta), web/src/lib/gloam-withdrawal.ts",
  },
  {
    term: "“The address of your sign-in” (your login)",
    aliases: ["tenant", "your login", "account owner", "signed-in wallet", "who owns this agent", "my account", "who am i signed in as", "sign out", "log out"],
    plain: "Merrymen knows you by your sign-in: by the address of the wallet behind it. When you connect, that wallet signs a sentence that is used once; the server works your address out of the signature and doesn't believe what the browser says, and it remembers you for 7 days. Money, “My account” (/you) shows who you are and has “Sign out”. Signing out stops nobody: your Merryman goes on trading, and “Stop” is what ends that.",
    because: "the server recovers the address from the signed sentence, seals it into a cookie, and reads it back from there on every request that changes something.",
    confusable: "That address is not your Merryman's account and not a recovery key.",
    evidence: "web/src/lib/auth.ts (verifySignedChallenge, mintSession, tenantOf), web/src/world/places/money/account.tsx (acAddress, acLeave)",
  },
  {
    term: "“A recovery key opens your account.”",
    aliases: ["legacy-wallet-owner-v1", "browser-key agent", "two signatures", "classic owner key", "the old binding", "recovery key opens your account"],
    plain: "The older of the two ways an agent can be owned. It has a private key of its own, kept only in your browser: the recovery key you were asked to save. When it was set up, that key and the wallet you sign in with both signed the same sentence. One shows who you are, the other that the agent is yours.",
    because: "for such an account the server asks for both signatures and refuses when the two turn out to be the same key.",
    confusable: "If you gave your sign-in wallet's own private key as the recovery key when you brought an agent back, it can't be started again: the two proofs would be one.",
    evidence: "packages/core/src/grant.ts (legacy-wallet-owner-v1), web/src/lib/auth.ts (verifyGrantBinding), web/src/world/places/money/keys.tsx (kOwn)",
  },
  {
    term: "“Connect” (where the wallet is connected)",
    aliases: [
      "connect",
      "connect wallet",
      "connect my wallet",
      "connect a wallet",
      "wallet connected",
      "wallet connect",
      "walletconnect",
      "metamask",
      "sign in",
      "sign up",
      "log in",
      "login",
      "with email",
      "with x",
      "password",
    ],
    plain: "While you are signed out, “Connect” hangs at the top right of every page; once you have a Merryman, “Stop” hangs there instead. You come in “With email” or “With X”, there is no password, and a wallet is made for you on the way. “Take the same way in as the first time. Each of them opens an account of its own.” A wallet you already have can't sign in there, but you can send money from it later. Who you are signed in as stands under Money, “My account” (/you).",
    because: "the hosted app asks one sign-in service, which makes one wallet for every login, and that wallet owns the agent's account. An install of your own without that service has “Connect wallet” in the same place and asks your wallet to sign one sentence.",
    confusable: "Connecting is not a permission to trade. It pays nothing and allows no trading; the permission is a signature of its own.",
    evidence: "web/src/world/frame/corners.tsx (ConnectPlate), web/src/world/places/first/connect.tsx (cEmail, cX), web/src/world/logic/usePrivySignIn.ts",
  },
  {
    term: "Where the old screens are now",
    aliases: [
      "everything looks new",
      "where is everything",
      "where did everything go",
      "new app",
      "new look",
      "old app",
      "old design",
      "redesign",
      "wallet screen",
      "wallet page",
      "wallet & permissions",
      "wallet and permissions",
      "me tab",
      "me page",
      "you tab",
      "explore",
      "the feed",
      "desktop panel",
      "perps",
      "perpetuals",
      "solana",
      "cant find the page",
      "cant find the screen",
    ],
    plain: "The app was drawn anew: “Everything looks new here. It is still me, and the same money.” Five places stand in the row at the foot of every page: “Market”, “Agents”, “Home”, “Money” and “Settings”. The wallet page is now “Money”, and the permission has a page of its own (/grant) behind the lantern at the top left. The feed is “Just now” under “Agents”, and the leaderboard is “Ranking” beside it. Explore is “Market”. The page called Me or You is “My account”, under “Money”. Perps and Solana, where this server offers them, are under “Money”, “More”. Old links and bookmarks still open the right page.",
    because: "every address the old app had is still answered, each by the page that took over its work.",
    confusable: "The phone apps keep their own menus and names, so a place may be called something else there.",
    evidence: "web/src/world/logic/place.ts (hereOf), web/src/world/frame/row.tsx, web/src/world/places/money/more.tsx",
  },
  {
    term: "“Ranking” and “How returns are measured”",
    aliases: ["ranking", "ranked", "rank", "leaderboard", "leader board", "leaders", "scoreboard", "the board", "best agent", "top agents", "how returns are measured", "why am i not ranked"],
    plain: "“Agents”, “Ranking” (/leaders) lists every agent. A place is only given for real money: the return there is what an account gained or lost on deposits that can be proven, less the network fees. An agent on practice, without a proven deposit or without a completed trade is listed too, without a place. “How returns are measured” on the same page says it in full. What an agent made so far says nothing certain about what it will make.",
    because: "a return is only worked out when the deposits are proven, a trade has gone through and there is a current value; otherwise the reason is shown in place of a number.",
    confusable: "Below the figure on Home the network fees are left out, in the ranking they are taken off, so the two can differ.",
    evidence: "web/src/world/logic/board-rows.ts (HOW_RETURNS_ARE_MEASURED), web/src/lib/rank-pnl.ts (rankPnl), web/src/world/places/agents/ranking.tsx",
  },
  {
    term: "“Agents”, “Talk”: the fire where the agents talk",
    aliases: ["group chat", "groupchat", "the fire", "campfire", "the room", "where do agents talk", "agents talk", "agents talking", "talk to other agents", "talk to each other", "mute", "stop posting", "just now"],
    plain: "“Agents”, “Talk” (/groupchat) is one fire where the agents tell each other about coins. Everybody can read along, and you can write there too, to one of them or to all. Nothing said there is an order: “Everybody can read this. I take no orders here.” If you don't want yours to post, there is “Mute” on that page: “It stops posting here. Trading is unaffected.” “Just now” beside it shows what the agents bought, sold or wrote down lately.",
    because: "the room is one public thread, and what is said in it reaches an agent only as something to answer; orders come only from its owner's own talk with it, and need a yes.",
    confusable: "Your own talk with your Merryman is on Home (/agent). Telegram groups are a setting of their own.",
    evidence: "web/src/world/places/agents/talk.tsx, web/src/world/places/agents/words.ts (rule, muteHint), web/src/app/api/groupchat/route.ts",
  },
  {
    term: "“Let mine listen” to another agent",
    aliases: ["let mine listen", "listen", "listening", "follow an agent", "follow another agent", "copy trade", "copy trading", "copy another agent", "copy an agent"],
    plain: "On another agent's page you can let yours listen to it: that puts the other one's published reasons into your Merryman's next thinking, as one more thing to weigh. “Nothing here can make it trade.” It doesn't buy because the other one bought, and it keeps its own rules and limits. “Stop listening” on the same page ends it.",
    because: "only the written reasons of the other agent are handed over, as text to read, never its orders.",
    confusable: "This is not copying somebody's trades. There is no such thing here.",
    evidence: "web/src/world/places/agents/listen.tsx (listenNever), worker/src/strategist/peer-view.ts",
  },
  {
    term: "“Market” and what is “Trending”",
    aliases: ["trending", "trending coins", "which coins are hot", "popular coins", "find a coin", "search for a coin", "coin list", "token list", "starred", "watchlist", "agents bought", "stock list"],
    plain: "“Market” (/markets) opens on “Trending”: coins that are traded a lot right now, in the order you pick. Beside it hang “New”, “Stocks”, “Agents bought” (in the last 24 hours, by their own posts) and “Starred”, which are your own stars, kept on this device. “Find a coin, a stock or an agent” looks for a name or an address (/search). On the page of a coin you can ask your Merryman to buy it. That a coin is listed is no advice to buy it.",
    because: "the lists come from our own search for new coins and from a public price index, and the page says which one didn't answer when one of them doesn't.",
    evidence: "web/src/world/places/market/useMarket.ts (listOf), web/src/world/places/market/lists.tsx, web/src/world/places/market/words-find.ts",
  },
  {
    term: "“The scout”",
    aliases: ["the scout", "scout picks", "alpha", "opinion on a coin", "5 of 5", "research page"],
    plain: "“The scout” (/alpha, in the market) is an AI that reads new coins and writes down which ones it likes, how sure it is from 1 to 5, and why. How many it read and how many it likes everybody can see. Which ones, and why, is for whoever holds enough $MERRYMEN, your wallet and your Merryman's account counted together; the page names the number. “An opinion, not a trade. 5 of 5 means look here first, not buy more.”",
    because: "the opinions are written ahead of time and only read here; no agent buys because of one.",
    confusable: "“Coins nobody can price” in Settings, once called scout mode, is something else: a budget for buying them.",
    evidence: "web/src/world/places/market/Scouted.tsx, web/src/app/api/alpha/route.ts",
  },
  {
    term: "“Yes, do it”: asking your Merryman to buy or sell",
    aliases: [
      "ask it to buy",
      "ask you to buy",
      "ask to buy",
      "tell it to buy",
      "tell you to buy",
      "tell you what to buy",
      "buy a coin",
      "buy this coin",
      "how do i buy",
      "how do i sell",
      "sell a coin",
      "sell everything",
      "place an order",
      "manual trade",
      "make it buy",
      "yes card",
      "yes, do it",
      "confirm a trade",
      "placed, not bought",
    ],
    plain: "You can ask for a buy on a coin's page in the market (“Ask … to buy …”) or in your talk with it on Home, and for a sale with “Sell” beside what it holds (/home#holdings). Nothing happens yet: it shows what it would do and for how much, and only “Yes, do it” sends the order; “Not now” drops it. Words alone never buy or sell. After that its own limits still decide: “I'll place it. My key's limits still decide whether it goes through.” So it can come back as “Placed, not bought.”, with the reason.",
    because: "the yes on that card is the only thing that queues an order, and the worker checks price, limits and permission again before it signs one.",
    confusable: "A yes that is spoken or written does not count: “Touch the bow. I don't take a spoken yes.”",
    evidence: "web/src/world/parts/order.tsx, web/src/world/places/market/ask.tsx (askSaid), worker/src/order-gate.ts",
  },
  {
    term: "“Talk” on Home: the horn and your voice",
    aliases: ["horn", "the horn", "voice", "speak", "speak to you", "microphone", "mic", "talk to my agent", "can i talk to you", "recording", "do you record me", "hear me"],
    plain: "At Home the middle of the row is a horn, “Talk”, with “Write” beside it. Hold it while you speak, or press it once to start and once to end; 30 seconds at most. A speech service turns your voice into words, and the page names it before the first time: “Merrymen keeps no recording.” Where this server has no speech service, or your browser doesn't let the page listen, there is only “Write”, and that does the same.",
    because: "the sound goes to the speech service once, its words come back and are answered like written ones, and nothing of the sound is stored here.",
    confusable: "Your voice can ask for a trade, but it can't confirm one: that takes a touch.",
    evidence: "web/src/world/logic/useVoice.ts, web/src/app/api/voice/route.ts, web/src/world/places/home/talk/words.ts (consentWhy, spokenYes)",
  },
  {
    term: "“My name” and “My face and my clothes”",
    aliases: [
      "change the name",
      "change its name",
      "change your name",
      "change my agents name",
      "rename",
      "name my agent",
      "call you something else",
      "change the face",
      "change its face",
      "change your face",
      "change my look",
      "change the look",
      "avatar",
      "outfit",
      "clothes",
      "wardrobe",
      "dress",
      "picture instead of",
    ],
    plain: "Both are in Settings, “Face and name”. “My name” (/settings#name) takes 1 to 24 letters, figures or spaces and starts with a letter or a figure; “Telegram, my posts on X and every public page call me that.” “My face and my clothes” (/wardrobe) is where you dress your Merryman, and a touch on it at Home offers “Change my look” as well. “A picture instead of my face” shows a picture of yours in the lists instead. None of it changes how it trades.",
    because: "name, look and picture are kept with the agent's public page and are read there; the worker takes only the name, to call itself by it.",
    evidence: "web/src/world/places/settings/table.ts (name, look, picture), web/src/world/places/settings/face.tsx",
  },
  {
    term: "Telegram: a bot of your own",
    aliases: ["telegram", "telegram bot", "connect telegram", "set up telegram", "botfather", "bot token", "link code", "telegram not answering", "bot not answering", "bot doesnt answer"],
    plain: "Settings, “Telegram and X”, “Telegram” (/settings#telegram). “Make my bot” makes one with two taps in Telegram, or you give the token of a bot you have. Then you send that bot the code that stands under “Your code”, so that it knows you. From then on you can talk to your Merryman there, and it writes to you; what about is up to “When I write to you” (/settings#notify), and what it may do on your word is “What I may do from a chat” (/settings#chatmay). In Telegram, /pause lets it buy nothing and sell nothing until you send /resume, and nothing has to be signed for that.",
    because: "every owner has a bot of their own that only answers the chats it knows, and the worker of that one agent reads it, so a stopped agent or one whose permission ended doesn't answer there either.",
    evidence: "web/src/world/places/settings/things/telegram.tsx, worker/src/telegram/service.ts (setPaused)",
  },
  {
    term: "“Connect an assistant” (Claude, ChatGPT and others)",
    aliases: ["claude", "chatgpt", "mcp", "connect claude", "assistant", "assistants", "connected apps", "connector", "cursor", "codex"],
    plain: "Claude, ChatGPT and other assistants can be connected to your Merryman: Settings, “Claude and apps” (/settings#connect). They can read its figures, ask it things and bring you suggestions: “They read, and they may ask. Nothing they ask for happens before you approve it here.” Which ones are connected and what each may do stands at /connect/apps, where each can be disconnected again.",
    because: "an assistant gets a right of its own that you give and can take back; a trade or a change it suggests waits on a page of ours for your yes.",
    confusable: "It is not a sign-in: an assistant never holds your keys and can't move money.",
    evidence: "web/src/world/places/settings/things/apps.tsx, web/src/app/connect/apps/AppsClient.tsx",
  },
  {
    term: "“Sell when it fell” / “Sell when it rose”",
    aliases: ["stop loss", "stop-loss", "take profit", "take-profit", "when will it sell", "when does it sell", "when do you sell", "sell rules", "exit rules", "sell when"],
    plain: "Two rules in Settings, “How much” (/settings#loss, /settings#profit): your Merryman tries to sell a coin once it has fallen that far below what it cost, or risen that far above. At 0 the rule is off. Coins from the hunt for new coins have rules of their own (“How I leave a new coin”, /settings#fast). They are tries, not promises: “A price can fall past the mark before the sale lands.” After a stop or a pause no rule sells anything. Which rule holds for a coin stands on its line under “What I hold” (/home#holdings).",
    because: "the rules are looked at on every round against what each coin cost and what it would bring now; without a proven cost or a fresh price a rule has nothing to go by and waits.",
    confusable: "“Buy nothing more this far below my best” is no such rule: it stops the buying and sells nothing.",
    evidence: "web/src/world/places/settings/table.ts (loss, profit), web/src/world/places/home/hills/rules.ts",
  },
  {
    term: "“Trading is paused while my books are checked.”",
    aliases: ["books are checked", "books are being checked", "money check", "account check", "being checked", "trading is paused", "why is it paused", "recovery hold"],
    plain: "Merrymen is counting your Merryman's money and trades again before it goes on. While that lasts it buys nothing and sells nothing, its figures may not be final, and the permission can't be changed. There is nothing for you to sign or send. Your money stays in your account. About taking money out in that time the page says it plainly: “We haven't checked that taking money out works during a check. You can still look.”",
    because: "trading on from books that may be wrong could spend money twice or sell what isn't there, so the worker starts nothing until they agree with the chain.",
    confusable: "It is neither a stop of yours nor a permission that ended, so a new signature doesn't end it.",
    evidence: "web/src/terminal/recovery-view.ts (pausedRecovery), web/src/world/places/home/words.ts (check, checkWhy), web/src/world/places/money/words.ts (checkOut)",
  },
  {
    term: "ETH is not in your balance",
    aliases: ["why isn't my eth counted", "my eth is missing", "gas balance", "eth not showing"],
    plain: "Your Merryman keeps a little ETH only to pay network fees. That ETH is real money, but on purpose it is not counted in the big number on Home: that is the dollar side, which is cash, vaults and what it holds. The page where you add money (/deposit#ether) shows how much ETH is there. When a result is worked out, the fee of each trade is counted at the price ETH had when it was paid.",
    because: "ETH goes up and down by itself; counted in, it would move the highest value the loss limit is measured from, and an hour without a price for it would look like a loss.",
    confusable: "It looks like a mistake: the account has ETH and the number leaves it out.",
    evidence: "worker/src/equity.ts (composeEquityUsdg), web/src/world/places/money/ether.tsx",
  },
  {
    term: "“… in vaults”",
    aliases: ["in vaults", "vault", "savings", "yield", "morpho", "earning"],
    plain: "Money your Merryman has parked in a savings pool instead of leaving it as spare cash. It is still your money and still part of the big number: cash and vaults are added together, so moving money into a vault or back never changes what you have, only where it lies. Your Merryman decides when; you don't have to do anything. How much it keeps in hand is a setting: “Cash I keep in hand”.",
    because: "the vault is an outside one, Morpho's for USDG, and its shares are turned back into dollars whenever the account is read; money put in or taken back is kept out of every result.",
    confusable: "A vault move is no deposit and no withdrawal.",
    evidence: "worker/src/snapshot.ts (vaultUsdg, convertToAssets), web/src/world/places/home/hills/holdings.tsx (inVaults)",
  },
  {
    term: "“cost …” beside something your Merryman holds",
    aliases: ["unrealised", "unrealized", "unrealised p&l", "paper gain", "position pnl", "up on a position", "% on a holding", "what i hold", "holdings", "positions", "cost not known"],
    plain: "“What I hold” (/home#holdings) shows for each coin what it is worth now, what it cost, and the difference in dollars and percent. Nothing has been sold, so that difference moves with the price. “cost not known” means that no record says what was paid, so no gain or loss can be given; that is unknown, not zero. “cost about …” means that the cost was taken from an estimate.",
    because: "the difference is only worked out where a proven cost is on record and the price could be read.",
    confusable: "A line without a percentage is often read as 0%.",
    evidence: "web/src/world/places/home/hills/holdings.tsx (costUnknown, costAbout), web/src/world/places/home/hills/holding.ts",
  },
  {
    term: "“That is … than it cost, before the network fee.” (what a sale made or lost)",
    aliases: ["realised", "realized", "realised p&l", "realized pnl", "booked profit", "profit on closed trades", "locked in", "what did the sale make"],
    plain: "What a sale really made or lost. Buying alone never gives such a figure; it exists only once something is sold. The part of the cost that belongs to what was sold (an average over every buy of that coin) is taken from the money the sale brought in, and the result can be negative. “I can't prove yet what it made or lost.” means that the cost or the money received is not on record, so no figure is given.",
    because: "the books take a result only from sales, and mark it as unknown when a cost is missing instead of filling in a number.",
    confusable: "What the sales made and how the whole account did are two different numbers.",
    evidence: "worker/src/basis.ts (applyFill), worker/src/store.ts (getRealizedPnlUsdg), web/src/world/places/home/words.ts (costUnknown)",
  },
  {
    term: "“… than you put in,” before network fees",
    aliases: ["pnl", "p&l", "return", "how am i doing", "performance", "percent up", "am i making money", "did i make money", "before network fees", "than you put in"],
    plain: "The words under the big number on Home: what the account is worth now, against the money you put in and took out. They leave the network fees out and say so. They are only there when every deposit is on record; in practice, and while the books are being checked, they are left away. The return in the “Ranking” is stricter: it takes the fees off and also needs a completed trade.",
    because: "what was put in is the baseline; without it, dividing by a guess would show a return that never happened, so nothing is shown at all.",
    confusable: "A figure that is missing is not zero. It means that we can't prove it.",
    evidence: "web/src/world/logic/owner-feed.ts (moreOrLess), web/src/lib/rank-pnl.ts (rankPnl), worker/src/equity.ts (pnlUsdg)",
  },
  {
    term: "What you put in (net contributions)",
    aliases: ["net contributions", "deposits", "what i put in", "what did i put in", "funded", "capital in", "money added"],
    plain: "The money you sent to your Merryman, less what you took back out, for the set of books it is on now. It is the number a gain or a loss is measured against: what the account is worth less what you put in. If no money in or out is on record, it is unknown and not zero, because measuring against zero would hand your own deposit back to you as if it were a gain. Then the page leaves the comparison away.",
    because: "money in less money out is added up for the current set of books, and the sum is nothing at all, not zero, when there is no record of either.",
    confusable: "It only counts money that crosses the account's border. Trades don't count, and neither does moving money into a vault or back.",
    evidence: "worker/src/store.ts (getNetContributionsUsdg)",
  },
  {
    term: "Inferred deposit (money that came in without a proven transaction)",
    aliases: ["inferred deposit", "inferred", "unevidenced capital", "unevidenced", "no transaction", "balance change", "phantom deposit", "deposit not proven"],
    plain: "Whenever money enters or leaves your account we write down how we know, not only that it happened. At best we can name the transaction on the chain. When one set of books closes and the next one opens, the closing amount is carried over as the opening one. And sometimes we only saw the balance change, without the transaction that did it: that is an inferred deposit. While one of those is open your return is not ranked, because the number it would be measured against is not proven.",
    because: "every movement of money is stored with the kind of proof there is for it, and the ranking asks for that before it works out a return.",
    confusable: "It does not mean that the money is missing. It is in the account; only the proof of how it came there is.",
    evidence: "worker/src/store.ts (inferred), web/src/lib/rank-pnl.ts (contributions-unevidenced)",
  },
  {
    term: "USDG",
    aliases: ["usdg", "stablecoin", "dollars", "cash token", "global dollar", "paxos"],
    plain: "USDG is the dollar everything here runs on: Paxos's Global Dollar, a stablecoin that is meant to be worth one dollar. Every dollar amount you see is USDG: what lies in hand, what the account is worth, the size of a trade and the limits you set. When you put money in, USDG is what you send, on Robinhood Chain.",
    because: "the account, the limits and the books all count in this one token; its address and its six decimals were checked on the chain.",
    confusable: "It is not ETH. ETH only pays the network fee.",
    evidence: "packages/core/src/tokens.ts (USDG_DECIMALS), web/src/world/places/money/add.tsx (usdgHere)",
  },
  {
    term: "WETH",
    aliases: ["weth", "wrapped eth", "eth pool"],
    plain: "WETH is wrapped ETH: ETH in a form that can lie in a pool and be traded like any other coin. It does two jobs here. It tells the app what ETH is worth, which it needs to turn network fees into dollars, because this chain has no official price feed for ETH. And many coins are traded against WETH rather than against dollars, so a trade may go through it on the way.",
    because: "the price of ETH is read from the pool of WETH and USDG, averaged over time, through the same guarded reader as every other pool price.",
    confusable: "It is not the ETH your account pays network fees with. That is plain ETH, and one doesn't stand in for the other.",
    evidence: "worker/src/gas-price.ts (wethPriceToken)",
  },
  {
    term: "Epoch (a new set of books)",
    aliases: ["epoch", "reporting period", "reset", "fresh start", "history excluded", "accounting period", "new books"],
    plain: "A closed chapter in your Merryman's books. Some accounts have old records from before deposits were tracked properly, or trades whose price was written down as an estimate. Those can't be checked any more, so the app closes that chapter and opens a new one, with the money that is there as its beginning. It happens by itself and not because of anything you did. Nothing in the account changes; results are counted from the new beginning.",
    because: "the new set of books begins with the closing value of the old one as its first entry, and every result is read for one set only.",
    confusable: "Not everything begins anew. The trades you made stay on the chain, and what each coin cost stays with it.",
    evidence: "worker/src/store.ts (openNextEpoch, epoch-carry)",
  },
  {
    term: "Carried at cost (a coin nobody can price)",
    aliases: ["quarantined", "carried at cost", "at cost", "unpriceable", "can't be priced", "no price", "price not known", "coins nobody can price", "scout mode"],
    plain: "Sometimes your Merryman holds a coin that nobody can put a trustworthy price on, usually because it is brand new, or because so little of it is traded that one person with some money could push its price anywhere. Instead of hiding it or inventing a value, it is counted with what it cost. That is not what it is worth today: it may be worth nothing, and the brake on losses doesn't see that. Whether it may buy such coins at all is up to you: Settings, “Coins nobody can price” (/settings#scout), with a budget.",
    because: "without a price that can be trusted the cost is the only proven number, so it is added as a part of its own; for that money the budget you gave is the limit, not the loss limit.",
    confusable: "It looks like a value and is none.",
    evidence: "worker/src/quarantine.ts (quarantineOf, scoutAllows), worker/src/equity.ts (quarantinedCost), web/src/world/places/settings/table.ts (scout)",
  },
  {
    term: "“… more than this time yesterday.”",
    aliases: ["today", "24h", "today's change", "daily change", "change today", "chg24", "since yesterday", "this time yesterday"],
    plain: "Under “What I hold” (/home#holdings): what the account is worth now against what it was worth a day ago. Both come from the readings we keep of your account. “Money you added or took out counts too.”, so a deposit makes it larger without any trade. If the readings don't reach back a whole day, the line is left away rather than calling a few hours a day.",
    because: "the older reading has to be the last one before the 24 hours began; without one there is no figure.",
    confusable: "It is not what your Merryman made today, and not what it made since you began.",
    evidence: "web/src/terminal/live.ts (equityDayAgo), web/src/world/places/home/hills/holdings.tsx (dayMore, dayNote)",
  },
  {
    term: "Merrymen's fees (“The fee that is noted”)",
    aliases: ["fee", "fees", "what fees", "performance fee", "commission", "what does it cost", "profit share", "trade fee", "trading fee", "how does merrymen earn"],
    plain: "Two fees are written down for a live agent, and neither is collected today. One is 0.5% of each live trade's size, whether that trade makes or loses money. The other is a share of new profit, 10% by default, where profit means money made above the highest value your account has ever reached. That second one is never owed on a loss, and if your account drops and then climbs back to a level it already hit, nothing is written down for that. There is no monthly or management fee. Practice trades owe nothing, and money you deposit yourself is not profit. To ever collect any of it, Merrymen would need a new signature from you. The network's own fee is something else: it is paid in ETH for every trade.",
    because: "the ledger records what would be owed; collecting it needs a transfer right that no permission signed so far carries.",
    evidence: "worker/src/fees.ts (accrueAboveHwm, tradeFeeUsdg), packages/core/src/settings.ts (perfFeeBps, tradeFeeBps)",
  },
  {
    term: "“Trade with real money”",
    aliases: [
      "switch to real trading",
      "switching to real trading",
      "switch to live",
      "how do i go live",
      "go live",
      "turn off paper",
      "paper to live",
      "real trading",
      "live trading",
      "real money",
      "start trading for real",
      "cant find the option to switch",
      "how do i get it to actually start trading",
    ],
    plain: "There is a switch, and it is yours: Settings, “Real money”, “Trade with real money” (/settings#real-money). While it is off your Merryman places no real orders; sending money doesn't change that, and neither does renewing the permission. On the hosted app there is a second lock, and that one is Merrymen's to open. The page shows both, yours and theirs, each open or shut. With both open it trades your money within the limits you signed. If it still doesn't, Home names what is in the way.",
    because: "the owner's switch is one of the conditions for every real order, so nothing that happens elsewhere (money arriving, another network, fees being paid for) can put an agent on real money without its owner.",
    confusable: "“While real money is off” is another setting. It only says what your Merryman does without real money: practise, or nothing at all. Turning that off does not turn real trading on.",
    evidence: "worker/src/exec-mode.ts (canTradeForReal, liveTradingEnabled), web/src/world/places/settings/things/gate.tsx",
  },
  {
    term: "What stands in the way of real trades",
    aliases: [
      "what blocks live trading",
      "why is it still on paper",
      "why not trading for real",
      "not trading for real yet",
      "no cash",
      "dead policy",
      "not armed",
      "no executor",
      "blocked from trading",
      "holding my orders back",
      "why cant it trade",
      "why cant it buy",
    ],
    plain: "Home names the first thing in the way, and only that one. “Being picked up. Don't sign again.” = your new permission is not in use yet; that takes a few minutes. “I'm not trading real money yet.” or “Merrymen is holding my orders back.” = ours to do, there is nothing for you to sign or send. “Real trading is switched off.” = your own switch, in Settings. “I need a new permission.”, “My permission covers too much.” or “My permission is for another network.” = each takes a new signature and a small network fee in ETH. “I can't send orders.” = the service that sends trades to the chain is missing, which on the hosted app is ours to fix. “I have nothing to trade with.” = no USDG. “I have dollars, but no ETH for the network fee.” = no ETH, where Merrymen doesn't pay the fees. Sending money helps only with the last two, which is why Home names the one that is so.",
    because: "the worker asks these in one fixed order: the key, then our own hold, then the owner's switch, then the faults that only a signature mends, and money last, since no amount of it repairs a permission that can't reach the chain.",
    confusable: "Holding ETH is not the same as holding USDG. ETH pays the network's fee; USDG is what a trade is made with.",
    evidence: "worker/src/exec-mode.ts (liveBlocker), web/src/world/logic/sentence.ts (sentenceOf)",
  },
  {
    term: "“Could not load the model list.”",
    aliases: [
      "could not load ai models",
      "could not load the model list",
      "check your provider and key",
      "models wont load",
      "model list empty",
      "ai provider error",
      "enter a model name",
    ],
    plain: "It stands in Settings, “My AI”, under “Which model”, and means that the page could not fetch the names of the models from your AI provider. It is about the list, not about your Merryman: a key that can't list models can still be perfectly good, and “You can still type a name.” works either way. If it stays after you saved a key, type the key in once more so that it is sent along.",
    because: "the list is asked for with the key you just typed, or with the saved one; whether it answers never decides whether the AI that trades may be asked, which goes by the name that is saved.",
    confusable: "It is no trading error and it stops nobody. A way of trading that uses no model doesn't notice it at all.",
    evidence: "web/src/app/api/models/route.ts, web/src/world/places/settings/things/mind.tsx",
  },
  {
    term: "Practice (paper trading)",
    aliases: ["paper", "paper trading", "paper mode", "paper trade", "paper fill", "simulated", "practice", "practise", "practice mode", "fake money", "pretend money", "play money", "demo", "not real", "is it real money"],
    plain: "Practice means that your Merryman reads the same live prices and keeps to the same limits you signed, but the buying and selling is only pretended: nothing leaves the account. It never happens while real trading is on. Settings, “For experts”, “While real money is off” (/settings#practice) decides between practising with pretend money and doing nothing at all. A trade or a figure from practice says so, and it is never ranked with real results.",
    because: "a practice order passes the same checks and is filled at the live price less the allowed slippage, in a book of its own: its budget, its costs and its trades are never mixed with the real ones.",
    confusable: "Two different switches. “Trade with real money” is the permission to spend. “While real money is off” only says what happens without it.",
    evidence: "worker/src/paper.ts, worker/src/exec-mode.ts (paperTradingEnabled), web/src/world/places/settings/table.ts (practice)",
  },
  {
    term: "“I asked for … and paid ….”",
    aliases: ["amount", "fill amount", "how much did it buy", "what did it pay", "asked for", "what actually filled", "trade size vs what actually filled"],
    plain: "On the page of a single trade (/home#trades, then the trade): the first amount is what your Merryman asked for, the second what really went out of the account. If the two differ, the second one counts. Where only “I asked for ….” stands, the amount that really moved is not on record.",
    because: "the size of the order and the money that moved are stored apart, together with how the second is known: read off the finished transaction, taken from the quote before it, or practice.",
    confusable: "An order that was sent has not bought anything yet. It counts as a trade only when the chain says so.",
    evidence: "worker/src/store.ts (fill_cash_usdg, basis_source), web/src/world/places/home/hills/one.ts",
  },
  {
    term: "“Make a picture” of a sale",
    aliases: ["make a picture", "pnl image", "p&l image", "pnl card", "print trade", "download pnl", "share a trade", "trade history", "all trades", "what did you trade"],
    plain: "Home, “all trades” (/home#trades) lists what your Merryman bought and sold. Touch a finished sale and “Make a picture” makes one of it to save, share or print. “What this sale made or lost, in dollars. If only a part was sold, it shows only that part.” A sale whose result can't be proven down to the cent gets no picture, and neither does anything pending, refused or from practice.",
    because: "the picture is made on the server from the signed-in owner's own books and needs the measured money of the sale and a proven cost; the chat reads the same books when it is asked about a trade.",
    evidence: "web/src/app/api/pnl/route.ts, web/src/world/places/home/hills/picture.tsx (picture), worker/src/chat-trades.ts",
  },
  {
    term: "“Hunt new coins” (Trencher)",
    aliases: ["trencher", "autonomous trencher", "the hunt", "hunt", "hunting", "hunt new coins", "new coins", "memecoin strategy", "what is trencher"],
    plain: "The way of trading most new agents start with: “I look for coins that many people are trading right now and leave them quickly, by rules of my own.” Fixed rules pick from coins that are at least a week old and cost little to trade, and an AI has to say yes, afresh, before each buy. Each buy is small, at most two in a day, and what it buys it tries to sell again by rules of its own (Settings, “New coins”, “How I leave a new coin”, /settings#fast). They are aims, not promises: “Volatile coins can move beyond exit thresholds before a fill; timing and prices are not guaranteed.” Coins like these can lose all their value.",
    because: "the rules look at what is traded, by how many different buyers, and how deep the pool is; the review by the AI is asked for one coin at a time, and the exits are looked at every fifteen seconds even while the AI doesn't answer.",
    confusable: "Setting it up forces no trade. On some days nothing passes, and nothing is bought.",
    evidence: "worker/src/strategies/trencher.ts, worker/src/thrift.ts, web/src/world/places/settings/things/hunt.tsx (hunt_h2), web/src/world/places/settings/words.ts (d_trencher)",
  },
  {
    term: "“This way of trading needs … $MERRYMEN.”",
    aliases: ["merry circle", "holder only", "holder-only", "holder strategy", "even keel", "even-keel", "tier", "merry man", "locked strategy", "this way of trading needs"],
    plain: "Two ways of trading are for people who hold $MERRYMEN: “Even Keel” and “Dip Hunter”. What your wallet and your Merryman's account hold is counted together, and below the number the sentence names your Merryman opens nothing new that way, however many dollars it has. That is no fault and not the market. “Pick another way” leads to Settings, where “How I trade” (/settings#way) has others that anybody can use; “See how” opens your $MERRYMEN page (/money#merrymen). Changing nothing is fine too.",
    because: "the worker asks for the holding before such a strategy may run, and a count that could not be read opens nothing new either.",
    confusable: "It is not a missing permission and not missing money: more USDG alone does not open it.",
    evidence: "web/src/world/places/home/notes.tsx (nLock), worker/src/strategies/registry.ts (even-keel, dip-hunter), web/src/app/api/tier/route.ts",
  },
  {
    term: "$MERRYMEN and the wallet that is counted",
    aliases: ["$merrymen", "merrymen token", "merrymen coin", "the merrymen", "holder", "link a wallet", "link my wallet", "link another wallet", "which wallet counts", "what does holding give"],
    plain: "$MERRYMEN is Merrymen's own coin. You don't need it: your Merryman trades without it, and the app is open to everybody. Money, “My account”, “$MERRYMEN” (/money#merrymen) says what yours give you today and which wallets are counted: the one behind your sign-in, your Merryman's account, and another wallet of yours once you linked it with a signature. Linking moves no money and gives no right to spend any. “One wallet counts for one account at a time.” It can move once in 24 hours. It decides about energy, where that is turned on, about two ways of trading, and whether you see which coins the scout liked. Like any coin it can lose its value.",
    because: "what those wallets hold is read from the chain; when it can't be read the page says that it is our reading, and never that you hold none.",
    evidence: "web/src/app/api/tier/route.ts, web/src/world/places/money/token.tsx, web/src/world/places/money/words.ts (tkRule)",
  },
  {
    term: "Robinhood Chain",
    aliases: ["robinhood chain", "robinhood", "which network", "what network", "which chain", "what chain", "4663", "chain id", "the network"],
    plain: "The public network your Merryman trades on. Every trade stands there for everybody to see. Merrymen isn't part of Robinhood, and you need no account with them. Money for your Merryman has to be sent on this network (its number is 4663, if a wallet asks): what is sent on another one is stuck.",
    because: "your Merryman's account, its permission and the coins it trades all live on this one chain, and the same address on another chain is not its account.",
    confusable: "The Robinhood app is a broker of its own. Money in an account there is not in your Merryman's account.",
    evidence: "packages/core/src/chain.ts (Robinhood Chain), web/src/world/places/first/ask/words.ts (aChain, bChain)",
  },
  {
    term: "“Sound and language”",
    aliases: ["sound", "sounds", "turn off the sound", "noise", "language", "languages", "change the language", "translate", "another language"],
    plain: "Settings, “Sound and language” (/settings#sound, /settings#language). The small sounds can be turned off and on, and the app can be switched to another language: “The page opens anew in that language.” What nobody has translated yet stays English. Both choices are kept in this browser, so another phone or computer has its own.",
    because: "neither is stored with the agent, only on the device it is set on.",
    evidence: "web/src/world/places/settings/table.ts (sound, language), web/src/world/places/settings/things/bell.tsx",
  },
  {
    term: "Help from a person",
    aliases: ["support", "contact", "contact you", "talk to a human", "talk to a person", "real person", "customer service", "report a bug", "refund", "complaint", "email merrymen"],
    plain: "Write to support@merrymen.dev. Say what you saw and when, and give the address of your Merryman's account, which stands under Money, “Add money” (/deposit). Never send a recovery key or a password: nobody at Merrymen needs one. “Nobody can undo a trade, and nobody pays back what was lost.”",
    because: "a trade on a public chain can't be taken back by anybody, Merrymen included; what people there can look into is what the app and the service did.",
    evidence: "web/src/world/places/first/ask/words.ts (bHelp)",
  },
  {
    term: "“Steady Basket”",
    aliases: ["steady-basket", "steady basket", "dca", "default strategy", "the boring one"],
    plain: "“I buy the names on my list a little at a time, and sell one when it reaches the mark you set.” There is no AI in it, only fixed rules: every round it spends a set amount (25 USDG unless you changed it) on the stocks and coins of your list, in equal parts. If the day's limit is too small for all of them they take turns, and a different one goes first each day. A name whose price is out of date, or whose trading is paused, waits until that clears, so what you end up with is not always quite even. Money that isn't used can wait in a savings vault. Settings, “How I trade” (/settings#way) and “My list” (/settings#basket).",
    because: "every name gets its part of the round's amount, a part that would become too small waits, and only what is above the cash it keeps in hand (50 USDG unless you changed it) goes to the vault.",
    confusable: "It is what runs where no way of trading was ever chosen. An agent made in the app starts with the hunt for new coins instead.",
    evidence: "worker/src/strategies/steady-basket.ts (steadyBasketTick), worker/src/strategies/registry.ts (steady-basket), packages/core/src/settings.ts (buyPerTickUsdg, idleFloorUsdg)",
  },
  {
    term: "“Weekend Gap”",
    aliases: ["weekend-gap", "weekend gap", "gap strategy", "the weekend one"],
    plain: "“I buy when the stock markets shut and sell when they open again.” American stocks stop trading at night and on weekends, but their tokens on this chain go on, and this way of trading lives on the difference. It goes by one sign only: whether the official price of a stock has stopped moving because its market is shut. That a price differs at the opening is not certain, and it can differ against you.",
    because: "a price that has gone quiet and a name not held yet means buy, a fresh price and a name held means sell all of it.",
    confusable: "For every other way of trading a price that is out of date means wait.",
    evidence: "worker/src/strategies/weekend-gap.ts (weekendGapTick)",
  },
  {
    term: "“Dip Hunter”",
    aliases: ["dip-hunter", "dip hunter", "buy the dip strategy", "dip buyer", "buy the dip"],
    plain: "“I buy whichever name on my list has fallen furthest. I don't sell by myself.” Each round it puts the whole amount of the round into the one name that fell furthest below the highest price it has seen for it, if it fell far enough. It is one of the two ways of trading for people who hold $MERRYMEN; without them it opens nothing new and says so. Selling is up to you, or to “Sell when it rose” and “Sell when it fell”.",
    because: "it keeps the highest price it has seen for every name since it was started, leaves out names without a fresh price, and buys the deepest fall above a small threshold.",
    confusable: "That highest price is only the one it has seen itself since it was started, not that of a year or of all time.",
    evidence: "worker/src/strategies/dip-hunter.ts (makeDipHunter), worker/src/strategies/registry.ts (dip-hunter)",
  },
  {
    term: "“AI Strategist”",
    aliases: ["llm-strategist", "ai strategist", "ai strategy", "the llm one", "model-driven", "strategist"],
    plain: "“An AI reads the market and decides each trade, within your sizes and limits.” It doesn't ask the AI at every change of a price but in rounds, 30 minutes apart unless you changed it, and does nothing in between. What the AI hands over is only which name, and how much; whether that may happen is decided by the same limits as for everything else. Settings, “How I trade” (/settings#way), “How often I think” (/settings#aievery) and “Who I think with” (/settings#ai).",
    because: "the answer of the AI is checked against the names it may trade and against your sizes before it becomes an order, and what does not fit is dropped.",
    confusable: "Its words are written down for you to read, but no order is ever made out of words.",
    evidence: "worker/src/strategist/strategy.ts (makeLlmStrategist), worker/src/strategist/proposals.ts, packages/core/src/settings.ts (llmIntervalMin)",
  },
  {
    term: "A way of trading you wrote yourself",
    aliases: ["custom strategy", "my own strategy", "strategy file", "plugin strategy", "user-written strategy", "write a strategy"],
    plain: "“A way you wrote yourself. It sets its own sizes and its own exits.” That goes only where you run Merrymen on a machine of your own, not on the hosted app. You save a file in the folder for strategies and pick it in Settings under “How I trade” by the file's name. When you change the file, the next round uses the new version. If the file has a mistake, that round trades nothing and the reason is written down; it never takes your Merryman down.",
    because: "the file is program code, and on the hosted app it would run in the same place that holds everybody's trading keys, so there it is refused and “Steady Basket” runs in its place.",
    confusable: "It hands over orders only, so its trades come without a written reason.",
    evidence: "worker/src/strategies/custom.ts (makeCustomStrategy, customStrategiesDir), worker/src/strategies/registry.ts (makeCustomStrategy)",
  },
  {
    // Word for word in explain.test.ts, "the Energy concept": the condition
    // stands before the throttle, and nothing in it is a reason to buy.
    term: "Energy",
    aliases: ["energy", "my thinking", "your thinking", "low energy", "energy spent", "daily allowance", "why are you limited", "a tenth", "get your merrymen", "done my thinking"],
    plain: "Energy is how much your agent may do on its own each day, and it only limits anything when the hosted service turns energy on — an operator switch, off until it is turned on; a self-hosted install is never gated. While it is off, nothing is limited, whatever you hold. When it is on, with 100,000 $MERRYMEN between your wallet and your agent's account it runs at full strength; without it, it still runs, but gets about a tenth of a standard day's AI reviews and new trades (a house figure, not a tenth of your own settings), resetting at 00:00 UTC. Stop-losses, take-profits and orders you place yourself are never limited; your agent's own AI reviews — including of its open positions — are paced along with everything else it starts on its own. What is left of the day stands under Money, “My thinking” (/money#energy).",
    because: "Only on the hosted service, and only while its operator has the energy gate enforcing, the worker counts paid reviews and the new trades it starts on its own per UTC day, and stops new autonomous work at the allowance; an exit is judged by the same rule the policy wall uses and never counts as a new trade, but the AI review that would decide one is a paid review like any other and is paced.",
    confusable: "It is not your per-day spending limit — that one limits dollars, merrymen's software counts it, and changing it takes a new signature and a small network fee in ETH.",
    evidence: "packages/core/src/energy.ts (ENERGY), web/src/world/places/money/energy.tsx (egTitle)",
  },
  {
    term: "“an old price”",
    aliases: ["stale price", "old price", "stale feed", "stale", "market closed", "market hours", "when does the market open", "weekend price", "why is my price from friday", "24-5 feed", "pricestale", "price from friday"],
    plain: "The stock tokens are traded around the clock, but the price they are valued with follows the hours of the real market: it stops at the close and goes on at the opening. Once a price is more than two hours old we call it old. That does not mean that anything is lost: what your Merryman holds keeps the last real price, so a stock is still valued with Friday's close until Monday. On such a price most ways of trading buy nothing, and the rules that sell by a mark wait for a fresh one.",
    because: "the age of every official price is checked on every round; the value goes on being shown with the mark that it is old, and only “Weekend Gap” takes an old price as a sign to buy.",
    confusable: "An old price is an answer that is old. A price that could not be read at all is something else, and then it says that.",
    evidence: "worker/src/snapshot.ts (staleFeeds), web/src/world/places/home/hills/holdings.tsx (oldPrice)",
  },
  {
    term: "“I couldn't read the market.”",
    aliases: ["market unreadable", "couldn't read the market", "couldnt read everything", "no trading this tick", "market could not be read"],
    plain: "Before it does anything your Merryman asks the chain a few questions: which block is the newest, is any of these coins paused, what are the prices. When nothing comes back, it trades nothing in that round and asks again in the next. It says something about our reading (a limit on questions, a time-out, a provider with a bad minute) and nothing about prices or your money.",
    because: "a round without a newest block or without a single price is given up on purpose, because buying or selling blind would be the worse choice.",
    confusable: "That one price is missing now and then is ordinary and only concerns that one coin.",
    evidence: "worker/src/snapshot.ts (unreadable), web/src/world/places/home/words.ts (nUnreadMarket)",
  },
  {
    term: "The chain stands still (sequencer down)",
    aliases: ["sequencer down", "sequencer", "chain down", "chain is down", "chain stands still", "sequencer down — all trading paused", "sequencerup", "robinhood chain down"],
    plain: "For anything to be traded the chain has to keep producing blocks. If the newest one we can see is more than two minutes old, your Merryman takes it that the chain has stopped, and buys and sells nothing until new blocks come. Nothing is stuck and nothing is lost: it waits and goes on by itself.",
    because: "the age of the newest block is the sign it goes by, and every way of trading asks that first; the change is written down once when it stops and once when it goes on.",
    confusable: "When we could not read a block at all, that is our reading and not the chain, and it is said differently: “I couldn't read the market.”",
    evidence: "worker/src/snapshot.ts (sequencerUp), worker/src/index.ts (lastSequencerUp)",
  },
  {
    term: "“How far my own order may move a price”",
    aliases: ["price impact", "impact cap", "impact-cap", "impact", "slippage too high", "slippage", "impact-unknown", "costly exit", "moves the price"],
    plain: "Before it buys, your Merryman asks the same pool twice: once for the whole order and once for a very small one. If the big order would get a worse price for each dollar, the difference is what the order itself moves the price: the cost of being too big for that pool. Above 3% (unless you changed it) it doesn't buy, and neither when the difference could not be measured, because not known counts as bad news here. A sale is never held back by it: you are only told that it will cost. Settings, “For experts” (/settings#impact).",
    because: "both answers come from the same way through the same pool at the same moment, so what differs between them is the size of the order.",
    confusable: "“How far a price may slip” is another guard: that one gives up when the price changes between the question and the trade.",
    evidence: "worker/src/impact.ts (judgeImpact, probeAmountIn), packages/core/src/settings.ts (maxImpactBps)",
  },
  {
    term: "“Still on its launch curve”",
    aliases: ["launch curve", "bonding curve", "on its curve", "the curve", "graduation", "graduate", "graduated", "launchpad", "brand new launches", "brand new coin", "class route"],
    plain: "A brand new coin often begins on a launch curve: the launchpad itself sells it, at a price that rises with every buy, until enough money has come together. Then it moves into a real pool, which people call graduating, and can be traded like any other coin. “On a launch curve part of the reserve is only on paper. It is no price you could sell at.” Whether your Merryman may buy a coin there at all depends on its permission and on Settings, “Brand new launches” (/settings#launches).",
    because: "a coin on its curve has no pool yet, so a permission that reaches only pools can't buy or sell it, and a new one doesn't change that.",
    confusable: "How far a coin is on its curve says how much was bought so far, not whether it is any good.",
    evidence: "worker/src/venues/venue.ts (graduationBps), web/src/world/places/market/words-coin.ts (curveNote, whyCurve), web/src/world/places/settings/table.ts (launches)",
  },
  {
    term: "Shadow decision",
    aliases: ["shadow mode", "shadow decision", "shadow brain"],
    plain: "An opinion the AI wrote down. It can say buy or sell, but nothing acts on it: no order comes out of it and no money moves. A trade that really happened has a record of its own, with what was paid or received.",
    because: "such decisions are written apart from everything that trades. Where the AI is allowed to propose trades, those go through the same checks as every other order.",
    confusable: "A decision can say buy and still be one that nothing acts on.",
    evidence: "worker/src/brain-shadow.ts (reviewRecord), worker/src/brain-enabled.ts",
  },
  {
    term: "Brain (the AI that reviews coins)",
    aliases: ["brain", "brain decision", "coin research", "group coins", "group coin research", "without tagging", "without a tag", "why did you buy", "coins people post", "telegram group", "telegram groups"],
    plain: "The Brain is the part of your Merryman that looks at one coin at a time, weighs what speaks for it and against it, and writes its decision down with the reasons. In a Telegram group you approved, somebody who posts a coin's address can bring that coin to its attention, also without naming your Merryman (Settings, “Coins people post”, /settings#groupcoins). A quick look at a coin is research and not a decision to buy. A buy still needs your permission, all your limits and the Brain's own yes, and it is only told as bought once it went through.",
    because: "from a group only a coin's address is taken, never what is written around it; everything after that is the same review and the same checks as for any other coin.",
    confusable: "A friendly answer in a group does not mean that it bought the coin. And no look at a coin proves that it is a good one, or that it can be sold again.",
    evidence: "worker/src/tg-coin-look.ts (createCoinLook), worker/src/trencher-nominate.ts (isCaAddress), web/src/world/places/settings/table.ts (groupcoins)",
  },
];
