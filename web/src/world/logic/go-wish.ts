/**
 * WHERE SOMEBODY WANTS TO GO, spoken or written: "show me my trades", "take me to my money", "open the settings". Pure.
 *
 * It only ever opens a page. The whole sentence has to be the wish: "show me why you sold" is a question for the agent, and
 * "withdraw" opens the page where money is taken out, where nothing leaves without the owner's own hand.
 */
const PLACES: readonly (readonly [RegExp, string])[] = [
  [/home page|start page|fire|(?:take me |go )?(?:back )?home/, "/home"],
  [/markets?|coins|trending( coins)?|hot coins|new coins|meme ?coins|what is trending|trends/, "/markets"],
  [/search|find a coin|coin search/, "/search"],
  [/leader ?board|leaders|rankings?|(best|top) (agents|merrymen|traders)|score ?board/, "/leaders"],
  [/(other )?(agents|merrymen)|group ?chat|camp ?fire|agents talking/, "/groupchat"],
  [/feed|news|what (the )?others (do|did|bought|sold)|others trades/, "/feed"],
  [/money|balance|funds|wallet/, "/money"],
  [/deposits?|(add|put in|send|bring) (some |more )?money|top up|put (some |more )?money in/, "/deposit"],
  [/withdraw(als?)?|withdraw (some |my )?money|take (some |my )?money out|cash out|get my money out/, "/withdraw"],
  [/holdings|(?:open )?positions|portfolio|bag|what you hold|what you are holding|coins you (hold|have)/, "/home#holdings"],
  [/trades|trade history|history|what you (bought|sold|traded|did)|last trades/, "/home#trades"],
  [/coins you (want|would like)|wish ?list|wishes/, "/home#wants"],
  [/limits|permissions?/, "/limits"], [/settings|options/, "/settings"],
  [/wardrobe|face|look|looks|clothes|outfit|character/, "/wardrobe"], [/account|profile/, "/you"],
];
const FIRST = /^((please|ok|okay|hey|now|so|and|well|can you|could you|will you|would you|i want to|i would like to|let me|lets) )+/, ASK = /^(show me|show|open|take me to|bring me to|go to|go back to|see|go|look at|give me|where is|where are|what is in) /;
const OWN = /^((the|my|your|our|all|a|to|of) )*/, END = /( (page|screen|please|right now|now|again|for me|there|here))+$/;

/** "Can I see …" of a page that only shows. Where money comes in or goes out nobody asks to see something. */
const MAY_SEE = /^(can|could|may) i (?=see )/, ACTS = new Set(["/deposit", "/withdraw"]);
const HELD = [/^(what|(which|what) (coins|assets)) (do (you|i|we) (hold|own|have)|(are you|am i|are we) holding)$/, /^do (i|we|you) have (any )?(open )?positions$/];
/** "My coins" are what is held, "coins" are the market: so the my is looked at before it goes. */
const MINE = [/^(what are )?(all (of )?)?(my|our|your) (coins|assets)$/, /^what (i|we|you) (hold|own|have)$/];
/** "Open a perp" may be an order: only who asks or wants to see gets there. */
const PERPS = [/^what do (i|we|you) (hold|have) in perps$/, /^do (i|we|you) have (any )?(open )?(perps|perp positions)$/, /^((show me|show|see|where are|take me to) ((my|our|your|the) )?|what are (my|our|your) )(open )?(perps|perp positions|positions (on|in) perps)$/];

/** `perps`: is there a perps page for this owner? */
export function goWishOf(text: string, perps = false): string | null {
  // "$MONEY" and "@wallet" are names of something else.
  const all = text.normalize("NFKC"); if (/[@#%\p{Sc}]/u.test(all)) return null;
  const t = all.toLowerCase().replace(/[’‘`´]/g, "'").replace(/\b(i)'d\b/g, "$1 would").replace(/\b(that|what|where)'s\b/g, "$1 is").replace(/\byou're\b/g, "you are").replace(/\blet's\b/g, "lets").replace(/'s\b/g, "").replace(/'/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (!t || t.length > 60) return null; const asked = t.replace(FIRST, "").replace(END, "").trim(), sees = MAY_SEE.test(asked), wish = asked.replace(MAY_SEE, ""), subject = wish.replace(ASK, "");
  if (HELD.some((r) => r.test(asked)) || MINE.some((r) => r.test(subject))) return "/home#holdings"; if (perps && PERPS.some((r) => r.test(wish))) return "/perps";
  const what = subject.replace(OWN, "").trim(); for (const [words, to] of PLACES) if (new RegExp(`^(?:${words.source})$`).test(what)) return sees && ACTS.has(to) ? null : to;
  return null;
}
