/** WHAT IS SAID ABOUT WHAT THE SCOUT READ, in English. The scout is a machine that reads coins nobody has bought yet; it never trades. */
export const SCOUT = {
  title: "The scout",
  read: "The scout has read {n} coins.", readOne: "The scout has read one coin.", likes: "It likes {n} of them.", likesOne: "It likes one of them.", likesNone: "It likes none of them.", likesIt: "It likes it.", likesNot: "It does not like it.",
  idle: "The scout reads new coins.",
  ago: "Read {ago}.",
  back: "Back", again: "Try again", look: "Look again",
  reading: "I'm asking the scout.",
  failed: "We could not reach the scout just now. That is our trouble.",

  // who may see it
  forWho: "Which ones, and why, is for whoever holds", token: "MERRYMEN",
  together: "Your wallet and your agent's account count together.",
  less: "Yours hold less than that.",
  lessStill: "We looked again just now. Yours hold less than that.",
  unread: "We could not read what yours hold just now. That is our trouble.",
  signIn: "Connect, and we look what yours hold.", connect: "Connect",
  other: "They are in another wallet",
  inside: "What is in there", inA: "Every coin it read: the ones it likes, and the ones it passed on.", inB: "How sure it is, from 1 to 5, and why, in one sentence.", inC: "What their websites say, and what they leave out.",

  // the desk
  passed: "It passed on {n}", passedOne: "It passed on one",
  noModel: "The scout has not read anything yet.", modelFailed: "The scout could not read just now. That is our trouble, not the coins'.", nonePicked: "No picks this time. Look again later.",
  noIndex: "Our price index does not answer just now, so prices are missing here.", cut: "Part of the market could not be read.", noSites: "It did not look at websites this time.",
  sure: "{n} of 5", sureSaid: "It is {n} of 5 sure.",
  note: "An opinion, not a trade. 5 of 5 means look here first, not buy more.",

  // what a website said: only what was counted there, never its own words
  nothing: "Its makers published nothing.", down: "Its website is down.", up: "Its website is up.", upWith: "Its website is up. It {what}.", last: "{first} and {last}",
  names: "names this coin's address", never: "never names this coin's address", loud: "makes {n} loud promises", loudOne: "makes one loud promise", loudNone: "makes no loud promises", links: "links to {n} other websites", linksOne: "links to one other website", linksNone: "links to no other website",
} as const;
