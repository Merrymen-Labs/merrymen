/**
 * WHERE SOMEBODY WANTS TO GO, spoken or written: "show me my trades", "take me to my money", "open the settings". Pure.
 *
 * It only ever opens a page. The whole sentence has to be the wish: "show me why you sold" is a question for the agent, and
 * "withdraw" opens the page where money is taken out, where nothing leaves without the owner's own hand.
 */
const PLACES: readonly (readonly [RegExp, string])[] = [
  [/home|home page|start page|fire/, "/home"],
  [/markets?|coins|trending( coins)?|hot coins|new coins|meme ?coins|what is trending|trends/, "/markets"],
  [/search|find a coin|coin search/, "/search"],
  [/leader ?board|leaders|rankings?|(best|top) (agents|merrymen|traders)|score ?board/, "/leaders"],
  [/(other )?(agents|merrymen)|group ?chat|camp ?fire|agents talking/, "/groupchat"],
  [/feed|news|what (the )?others (do|did|bought|sold)|others trades/, "/feed"],
  [/money|balance|funds|wallet/, "/money"],
  [/deposits?|(add|put in|send|bring) (some |more )?money|top up|put (some |more )?money in/, "/deposit"],
  [/withdraw(als?)?|withdraw (some |my )?money|take (some |my )?money out|cash out|get my money out/, "/withdraw"],
  [/holdings|positions|portfolio|bag|what you hold|what you are holding|coins you (hold|have)/, "/home#holdings"],
  [/trades|trade history|history|what you (bought|sold|traded|did)|last trades/, "/home#trades"],
  [/coins you (want|would like)|wish ?list|wishes/, "/home#wants"],
  [/limits|permissions?/, "/limits"], [/settings|options/, "/settings"],
  [/wardrobe|face|look|looks|clothes|outfit|character/, "/wardrobe"], [/account|profile/, "/you"],
];
const FIRST = /^((please|ok|okay|hey|now|so|and|well|can you|could you|will you|would you|i want to|i would like to|let me|lets) )+/, ASK = /^(show me|show|open|take me to|bring me to|go to|go back to|see|go|look at|give me|where is|where are|what is in) /;
const OWN = /^((the|my|your|our|all|a|to|of) )*/, END = /( (page|screen|please|now|again|for me|there|here))+$/;

export function goWishOf(text: string): string | null {
  const t = text.normalize("NFKC").toLowerCase().replace(/[’‘`´]/g, "'").replace(/\b(i)'d\b/g, "$1 would").replace(/\b(that|what|where)'s\b/g, "$1 is").replace(/\blet's\b/g, "lets").replace(/'s\b/g, "").replace(/'/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (!t || t.length > 60) return null; const what = t.replace(FIRST, "").replace(ASK, "").replace(OWN, "").replace(END, "").trim();
  for (const [words, to] of PLACES) if (new RegExp(`^(?:${words.source})$`).test(what)) return to;
  return null;
}
