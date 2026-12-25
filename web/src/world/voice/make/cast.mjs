// WHO SPEAKS. Three bodies, three voices, all of them designed for Merrymen: they are in no other product, and nobody can
// take them back. The runners-up stay here, each with a number, so that another one can be taken: `node make.mjs --take 5`.
// `voice` is whose voice is in the app. `chosen` is the voice whose takes were picked by hand (sounds.mjs, takes.mjs).
export const MODEL = "eleven_v4";
/** Lower is more varied, higher is steadier. Laughter that is written out letter by letter gets stiff when it is too free. */
export const SETTINGS = { stability: 0.5, similarity_boost: 0.85 };
export const CAST = {
  robin: { voice: "nFMEcJSJTNNrdeTGcdy7", chosen: "nFMEcJSJTNNrdeTGcdy7", name: "Robin, young and bright",
    is: "Clear, bright, boyish tenor of a young man of twenty, the open hearted hero of an anime. Quick and eager, springy, warm, a little cheeky, a laugh always close by. Clean smooth tone, light neutral American accent, close clean studio recording." },
  john: { voice: "PkTXieBppkfmJbGFa5YO", chosen: "PkTXieBppkfmJbGFa5YO", name: "John, big and calm",
    is: "Very deep bass voice of a huge, gentle man of about forty, an easygoing giant from an anime who finds everything slightly funny. Low, round, warm and chesty, a little gravel at the end of a sentence. Plain, dry, amused, ordinary talking pace. Neutral American accent, close clean studio recording." },
  wren: { voice: "IquMPpdFn9OyKh38XMtJ", chosen: "IquMPpdFn9OyKh38XMtJ", name: "Wren, husky and quick",
    is: "Husky, raspy, smoky voice of a woman in her late twenties, a quick-witted thief from an anime who always has a joke ready. Audibly hoarse and grainy, low for a woman, crisp and fast, teasing, with a grin you can hear. Neutral American accent, close clean studio recording." },
};
/** What there is to listen to and to choose from: two were made for Merrymen, the third is from the public library. */
export const CANDIDATES = {
  robin: [
    { n: 1, what: "made for Merrymen", voice: "nFMEcJSJTNNrdeTGcdy7", take: "Z5xhgRHql98VPmV8b5cG" }, { n: 2, what: "made for Merrymen, a little rounder", voice: "xDCc9JDC0xRHSSAymQhq", take: "J5yeJdRen0iYwKXPOgxt" }, { n: 3, what: "from the library: Valf", voice: "unWb9iRIK7Xxf4A5Hfis", take: "VfNGtB6bthG2ES3vg2Kg" }],
  john: [
    { n: 4, what: "made for Merrymen", voice: "PkTXieBppkfmJbGFa5YO", take: "Btp1BBAsSOz6bwTb5RwJ" }, { n: 5, what: "made for Merrymen, less deep", voice: "tCYJ83FOJ1hsmNMSbJm7", take: "oyJuffwSlg6N5LZP0KPA" }, { n: 6, what: "from the library: Carter", voice: "qNkzaJoHLLdpvgh5tISm", take: "I3LZD0wGCvH3a8P4Znxf" }],
  wren: [
    { n: 7, what: "made for Merrymen", voice: "IquMPpdFn9OyKh38XMtJ", take: "ef5kYxqKceZ6OtfT6oUv" }, { n: 8, what: "made for Merrymen, clearer and higher", voice: "km8D7ALtiquxBugEoD7w", take: "lnvHeRcxr1QROcTpoSH3" }, { n: 9, what: "from the library: Kathie", voice: "o9B86nZP8mMLaT5FBEzP", take: "KmKhaea2JiDsnAx8QD3w" }],
};
