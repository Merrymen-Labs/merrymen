/**
 * STANDING PICTURES OF THE APP'S OWN COUNTRY AND ITS PEOPLE, for pages that must be there before any code is.
 * Taken from the same engine that draws the app, so the evening outside is the evening inside. Every person is a film
 * of 8 drawings side by side. Written by a tool: when the country changes, take them again instead of editing this.
 */

/** A film: its drawings side by side. For people, x y w h are in body lengths, from the middle of the body. */
export type Film = { src: string; n: number; x: number; y: number; w: number; h: number };
/** The country behind them, in points of its own picture. `unit` is one body length, `foot` how far the middle of the body is above the lower edge. */
export type Land = { src: string; w: number; h: number; unit: number; foot: number; fire: Film };

/** `s` for a phone, `l` for a wide window. */
export const LAND: { s: Land; l: Land } = {
  s: { src: new URL("./art/land-s.webp", import.meta.url).href, w: 530, h: 420, unit: 276, foot: 158, fire: { src: new URL("./art/fire-s.webp", import.meta.url).href, n: 8, x: 89.5, y: 193.5, w: 54, h: 80.5 } },
  l: { src: new URL("./art/land-l.webp", import.meta.url).href, w: 920, h: 620, unit: 372, foot: 226, fire: { src: new URL("./art/fire-l.webp", import.meta.url).href, n: 8, x: 165.5, y: 291, w: 74.5, h: 113 } },
};

export const PEOPLE = {
  wave: { src: new URL("./art/wave.webp", import.meta.url).href, n: 8, x: -0.2821, y: -0.5536, w: 0.4839, h: 1.0768 },
  holdout: { src: new URL("./art/holdout.webp", import.meta.url).href, n: 8, x: -0.2, y: -0.5411, w: 0.4607, h: 1.0768 },
  palms: { src: new URL("./art/palms.webp", import.meta.url).href, n: 8, x: -0.3839, y: -0.5589, w: 0.6786, h: 1.0732 },
  thumb: { src: new URL("./art/thumb.webp", import.meta.url).href, n: 8, x: -0.1964, y: -0.5446, w: 0.4375, h: 1.0875 },
  asleep: { src: new URL("./art/asleep.webp", import.meta.url).href, n: 8, x: -0.3411, y: -0.3125, w: 0.5589, h: 0.8839 },
  peer: { src: new URL("./art/peer.webp", import.meta.url).href, n: 8, x: -0.1786, y: -0.4714, w: 0.4268, h: 1.0429 },
  startle: { src: new URL("./art/startle.webp", import.meta.url).href, n: 8, x: -0.2661, y: -0.4625, w: 0.5714, h: 1.0339 },
  think: { src: new URL("./art/think.webp", import.meta.url).href, n: 8, x: -0.1268, y: -0.5625, w: 0.2607, h: 1.0839 },
  lantern: { src: new URL("./art/lantern.webp", import.meta.url).href, n: 8, x: -0.4429, y: -0.5464, w: 0.6375, h: 1.0911 },
  dance: { src: new URL("./art/dance.webp", import.meta.url).href, n: 8, x: -0.1964, y: -0.5607, w: 0.45, h: 1.0946 },
  call: { src: new URL("./art/call.webp", import.meta.url).href, n: 8, x: -0.2304, y: -0.4911, w: 0.5732, h: 0.9571 },
  listen: { src: new URL("./art/listen.webp", import.meta.url).href, n: 8, x: -0.2018, y: -0.5429, w: 0.5464, h: 1.0982 },
  wrenThumb: { src: new URL("./art/wrenThumb.webp", import.meta.url).href, n: 8, x: -0.1821, y: -0.5464, w: 0.3946, h: 1.0929 },
  wrenPalms: { src: new URL("./art/wrenPalms.webp", import.meta.url).href, n: 8, x: -0.3786, y: -0.5643, w: 0.675, h: 1.0804 },
  johnThumb: { src: new URL("./art/johnThumb.webp", import.meta.url).href, n: 8, x: -0.2018, y: -0.5446, w: 0.5304, h: 1.1 },
  johnPalms: { src: new URL("./art/johnPalms.webp", import.meta.url).href, n: 8, x: -0.3964, y: -0.5607, w: 0.7679, h: 1.0893 },
  fold: { src: new URL("./art/fold.webp", import.meta.url).href, n: 8, x: -0.2036, y: -0.5429, w: 0.5804, h: 1.0982 },
} satisfies Record<string, Film>;
export type Who = keyof typeof PEOPLE;
