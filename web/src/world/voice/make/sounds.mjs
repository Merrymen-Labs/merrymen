// WHAT IS HEARD WITHOUT A WORD, in every language. For each sound: what it is, how it was asked for, how loud it is among
// the others (LUFS), and whether it is among the common ones that are fetched first, and in which order.
//
// `cut` says which piece of what comes back is used when nobody has chosen by hand (after a voice was swapped): "all",
// "last" burst, "first" burst, or the "end" from the last breath on. `most` is the longest it may be, in seconds.
export const SOUNDS = {
  giggle:   { is: "a short laugh", first: 2, say: "[laughs]", john: "[chuckles] Heh heh heh.", wren: "[giggles] Hee hee hee, ha ha!", lufs: -19, common: true, takes: 3, most: 1.4 },
  laugh:    { is: "laughing while being tickled", first: 3, say: "[laughs while being tickled] Ah, haha, hey, haha!", john: "[laughs] Ha ha ha!", wren: "[laughs harder] Ha ha ha ha ha!", lufs: -18, common: true, takes: 4, most: 2.4 },
  gasping:  { is: "laughing, out of breath", first: 10, say: "[laughing hard, catching his breath]", john: "[laughing, out of breath] Hahaha, haah, haah.", wren: "[laughing, out of breath] Hahaha, haah, haah!", lufs: -19, common: true, takes: 2, cut: "end", most: 3 },
  chuckle:  { is: "a chuckle to oneself", first: 12, say: "[chuckles] Heh heh heh.", wren: "[snickers] Heh heh heh.", lufs: -21, common: true, takes: 2, most: 1.4 },
  whoa:     { is: "lifted off the ground", first: 4, say: "[surprised] Whoa!", lufs: -17, common: true, takes: 3, most: 1.1 },
  whoaoa:   { is: "losing the ground, longer", say: "[startled] Wh-whoa-oa-oa!", john: null, lufs: -17, takes: 2, most: 1.6 },
  yell:     { is: "thrown through the air", first: 7, say: "[shouting] Waaaaaaah!", john: null, lufs: -16, common: true, takes: 2, most: 2.1 },
  oof:      { is: "landing", first: 8, say: "[winded] Oof!", lufs: -18, common: true, takes: 3, cut: "last", most: 0.8 },
  hm:       { is: "poked: what is it?", first: 1, say: "[curious] Hm?", lufs: -19, common: true, takes: 2, most: 0.8 },
  huh:      { is: "poked again", first: 5, say: "[surprised] Huh?", lufs: -19, common: true, takes: 2, most: 0.9 },
  mmm:      { is: "stroked, content", first: 6, say: "[content] Mmmm.", lufs: -21, common: true, takes: 3, most: 1.3 },
  hmm:      { is: "thinking", say: "[thinking] Hmmm.", lufs: -21, takes: 2, most: 1.3 },
  oh:       { is: "a gasp, then oh", say: "[gasps] Oh!", lufs: -18, takes: 2, most: 1.4 },
  joy:      { is: "a delighted breath: money came back with a gain", say: "[delighted] Haah!", lufs: -19, takes: 2, most: 1.1 },
  aha:      { is: "caught it", first: 13, say: "[triumphant] Aha!", john: "[pleased] Aha!", lufs: -18, common: true, takes: 2, most: 1.1 },
  sigh:     { is: "a small sigh: money came back with a loss", say: "[sighs] Haaah.", lufs: -23, takes: 2, cut: "last", most: 1.2 },
  ow:       { is: "hit on the head", first: 9, say: "[hurt] Ow!", john: "[mildly annoyed] Ow.", lufs: -18, common: true, takes: 2, most: 1 },
  hup:      { is: "jumping", say: "[energetic] Hup!", lufs: -17, takes: 2, cut: "last", most: 0.6 },
  yawn:     { is: "yawning", say: "[yawns] Aaaaah, haaah.", lufs: -22, takes: 2, most: 3.6 },
  hum:      { is: "humming a little tune while waiting", say: "[humming a happy little tune] Hm hm hmm, hm hm hm hmmm, hm hmm.", lufs: -24, takes: 2, most: 4.6 },
  sneeze:   { is: "a sneeze, with the breath before it", say: "[sneezes] Ah, ah, achoo!", john: "[sneezes] Achoo!", lufs: -18, takes: 2, most: 2 },
  dizzy:    { is: "going round, about to fall", say: "[dizzy] Whoa, oa, oa, oa.", lufs: -20, takes: 2, cut: "first", most: 1.8 },
  groan:    { is: "sitting there with stars round the head", say: "[dizzy] Whoa, oa, oa, oa.", lufs: -22, takes: 1, cut: "last", most: 1.5 },
  phew:     { is: "that is over", first: 11, say: "[relieved] Phew.", lufs: -20, common: true, takes: 2, most: 1 },
  pant:     { is: "out of breath after running", say: "[panting, out of breath] Hah, hah, hah, hah.", lufs: -22, takes: 2, cut: "end", most: 2.6 },
  nuh:      { is: "no, not that again", say: "[refusing, playful] Nuh uh.", lufs: -19, takes: 2, most: 1.1 },
  strain:   { is: "lifting you", only: ["john"], say: "[lifting something with ease] Hnnn.", lufs: -20, takes: 2, most: 1.2 },
};

const R1 = "qcG7nF4iFYO5YhdX0OOe", R2 = "m6hYDH1AVHnCvXJVXcMn", R3 = "NkEtnUAW4xFLgfJ0gbsH", R4 = "p4pS6gp59beKxX6ks57U", R5 = "N6ct3HfkocDPbyJd7otl", R6 = "LVBPvFzr1QzFvfTIMbLL", R7 = "zNHcU7qOkCqPQB30REvM", R8 = "x9aKgEnCgK9orF9aqUDq", R9 = "UHN3QauxYUU6tvwBEFNS", RA = "osOplB4bAokLAds9aNd3", RB = "TwEUSN3aNk7AcTocOzva", RC = "DKcCEMdpEVByEaUsN3ZX", RD = "gRuaJv8fMjyb3NSylHWi";
const J1 = "D5s7JxKGuOF0ys4ZlWMN", J2 = "JE9NOwx4htFMcCBAua0v", J3 = "nt0xi8sqyslRVSvNxwKo", J4 = "a3nZMcu3z4vgF6zdTtXM", J5 = "L5gJOYsJGDjq4XTrV3d6", J6 = "CHpFc99qpqZsYu35n134", J7 = "uYiN5Iqd3ciEroPCDcCO", J8 = "jz9ss8UctD2gQeos8TqK", J9 = "QfR7uFEdhVAZiNct0Uni", JA = "HkD5OcDFjvOLL5NaiuSv", JB = "AqQWfRd4HReh2b1Rljdh", JC = "ZAxfWVkW61033u026zKL";
const W1 = "G6QZb75DKTviNMx8T4GW", W2 = "UFFBbfwAYtK5jOdtkgDE", W3 = "whqa6hbNMri7fNgvPEtr", W4 = "QI3rzAQr9bmDuJVhFwiD", W5 = "KE1Yl5TQBN0Q7StDJmWK", W6 = "NlbMviunpyMsXyDz9IJJ", W7 = "cUuH0nsIvXcFyqVSD5lV", W8 = "ME1QKCVUQXhzJ4a27lRb", W9 = "AZjbgsaiVy2tJfI5Zbfz", WA = "QXSryGp2qE8EafSeVtQ9", WB = "bcFwRYSVESy6drqMOMcr", WC = "bBWFUjdZyHbJtfwMUwNS";
/** What was chosen out of the first recordings, by measurements and by a second listener (NOTES.md): [recording, which piece of it, from, to in seconds of that piece]. */
export const CHOSEN = {
  robin: {
    giggle: [[RD, 1], [RB, 1], [RD, 4, 0.1, 0.85]], laugh: [[RD, 3, 0, 1.22], [RD, 2, 1.36], [RA, 2, 1.08, 2.18], [RC, 2, 0, 0.92]], gasping: [[RD, 5, 1.5], [R1, 3, 2.45]], chuckle: [[R1, 4, 0, 1.02], [R2, 4, 0.98]],
    whoa: [[R1, 5], [R2, 5], [R3, 5]], whoaoa: [[R1, 6], [R3, 6]], yell: [[R1, 7], [R3, 7]], oof: [[RC, 8, 0.96], [R2, 8, 0.66], [R3, 8, 0.77]], hm: [[R4, 1], [R6, 1]], huh: [[R4, 2], [R5, 2]], mmm: [[R4, 3], [R5, 3], [R6, 3]], hmm: [[R4, 4], [R6, 4]],
    oh: [[R4, 5], [R5, 5]], joy: [[R4, 6], [R6, 6]], aha: [[R4, 7], [R6, 7]], sigh: [[R4, 8, 0.93], [R5, 8, 0.93]], ow: [[R4, 9], [R6, 9]], hup: [[RB, 7], [RD, 7, 0.68]], yawn: [[R7, 1], [R9, 1]], hum: [[R7, 2, 2.62], [R8, 2, 2.5]],
    sneeze: [[R7, 3, 1.55], [R9, 3, 1.45]], dizzy: [[R7, 4, 0, 1.68], [RD, 9]], groan: [[RB, 9, 1.4]], phew: [[R7, 5], [R8, 5]], pant: [[R8, 6, 2.32], [R7, 6, 2.0]], nuh: [[R8, 7], [R9, 7]],
  },
  john: {
    giggle: [[J1, 1], [J2, 1], [J3, 1]], laugh: [[J1, 2, 0, 0.98], [J1, 2, 1.17], [J2, 2, 0, 0.98], [J2, 2, 1.33]], gasping: [[J1, 4, 0.88, 2.92], [J1, 3, 1.25, 2.9]], chuckle: [[J3, 1], [J1, 1]],
    whoa: [[J1, 5], [J2, 5], [J3, 5, 0.93]], oof: [[JA, 3], [JB, 3]], hm: [[J4, 1], [J6, 1]], huh: [[J4, 2], [J5, 2]], mmm: [[J4, 3], [J5, 3], [J6, 3]], hmm: [[J4, 4], [J5, 4]],
    oh: [[J4, 5], [J5, 5]], joy: [[J4, 6], [J5, 6]], aha: [[J4, 7], [J5, 7]], sigh: [[J4, 8, 0.93], [J5, 8, 1.08]], ow: [[JA, 4], [JC, 4]], hup: [[JA, 2], [JB, 2]], yawn: [[J7, 1], [J8, 1]], hum: [[J7, 2, 1.86], [J8, 2, 2.98]],
    sneeze: [[JA, 5, 0.12], [JC, 5, 0.12]], dizzy: [[J7, 4, 0, 1.5], [J9, 4, 0, 1.75]], groan: [[J7, 4, 2.22]], phew: [[J7, 5], [J8, 5]], pant: [[J7, 6, 2.0], [J9, 6, 2.0]], nuh: [[J7, 7], [J8, 7]], strain: [[JC, 6], [JA, 6, 1.22, 2.1]],
  },
  wren: {
    giggle: [[W3, 1, 0, 1.38], [W1, 1, 0.95], [WA, 1]], laugh: [[W3, 2, 0.62, 1.62], [W3, 2, 2.12], [W2, 2, 0.33, 1.3], [W2, 2, 1.68]], gasping: [[W2, 3, 1.1], [W1, 3, 1.55]], chuckle: [[W1, 4, 0.72], [W2, 4, 0.52]],
    whoa: [[W1, 5], [W2, 5], [W3, 5, 0, 0.76]], whoaoa: [[W1, 6], [W2, 6]], yell: [[W1, 7], [W2, 7]], oof: [[WB, 5], [W3, 8], [W1, 8, 0.6]], hm: [[W4, 1], [W6, 1]], huh: [[W4, 2], [W5, 2]], mmm: [[W4, 3], [W5, 3], [W6, 3]], hmm: [[W4, 4], [W6, 4]],
    oh: [[W4, 5], [W5, 5]], joy: [[W5, 6], [W6, 6]], aha: [[W4, 7], [W6, 7]], sigh: [[W4, 8, 0.98], [W6, 8, 0.83]], ow: [[W4, 9], [W5, 9]], hup: [[WA, 4], [WC, 4, 0.68]], yawn: [[W7, 1], [W9, 1]], hum: [[W7, 2, 2.6], [WA, 7]],
    sneeze: [[W7, 3, 1.5], [W8, 3, 1.38]], dizzy: [[W7, 4, 0, 1.8], [W8, 4, 0, 1.75]], groan: [[W7, 4, 2.48]], phew: [[W7, 5], [W8, 5]], pant: [[W8, 6, 2.5], [W7, 6, 2.68]], nuh: [[W7, 7], [W8, 7]],
  },
};
