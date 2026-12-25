/**
 * STANDING PICTURES OF THE APP'S OWN COUNTRY AND ITS PEOPLE, for pages that must be there before any code is.
 * Taken from the same engine that draws the app, so the evening outside is the evening inside. Every person is a film
 * of 8 drawings side by side. Written by a tool: when the country changes, take them again instead of editing this.
 */

/** A film: its drawings side by side. For people, x y w h are in body lengths, from the middle of the body. `lamp`: where a light burns in it, in parts of the drawing. */
export type Film = { src: string; n: number; x: number; y: number; w: number; h: number; lamp?: readonly [number, number] };
/** The country behind them, in points of its own picture. `unit` is one body length, `foot` how far the middle of the body is above the lower edge. */
export type Land = { src: string; w: number; h: number; unit: number; foot: number; fire: Film };

/** `s` for a phone, `l` for a wide window. */
export const LAND: { s: Land; l: Land } = {
  s: { src: new URL("./art/land-s.webp", import.meta.url).href, w: 530, h: 420, unit: 276, foot: 158, fire: { src: new URL("./art/fire-s.webp", import.meta.url).href, n: 8, x: 89, y: 193.5, w: 56.5, h: 80.5 } },
  l: { src: new URL("./art/land-l.webp", import.meta.url).href, w: 920, h: 620, unit: 372, foot: 226, fire: { src: new URL("./art/fire-l.webp", import.meta.url).href, n: 8, x: 164, y: 291, w: 77.5, h: 113 } },
};

export const PEOPLE = {
  wave: { src: new URL("./art/wave.webp", import.meta.url).href, n: 8, x: -0.2875, y: -0.5518, w: 0.4714, h: 1.075 },
  holdout: { src: new URL("./art/holdout.webp", import.meta.url).href, n: 8, x: -0.1946, y: -0.5375, w: 0.4518, h: 1.0714 },
  palms: { src: new URL("./art/palms.webp", import.meta.url).href, n: 8, x: -0.3804, y: -0.5554, w: 0.6732, h: 1.0679 },
  thumb: { src: new URL("./art/thumb.webp", import.meta.url).href, n: 8, x: -0.1982, y: -0.5429, w: 0.4339, h: 1.0839 },
  asleep: { src: new URL("./art/asleep.webp", import.meta.url).href, n: 8, x: -0.3429, y: -0.3161, w: 0.5625, h: 0.8964 },
  peer: { src: new URL("./art/peer.webp", import.meta.url).href, n: 8, x: -0.1768, y: -0.4661, w: 0.4232, h: 1.0429 },
  startle: { src: new URL("./art/startle.webp", import.meta.url).href, n: 8, x: -0.2643, y: -0.4607, w: 0.5679, h: 1.0375 },
  think: { src: new URL("./art/think.webp", import.meta.url).href, n: 8, x: -0.1268, y: -0.5607, w: 0.2607, h: 1.0804 },
  lantern: { src: new URL("./art/lantern.webp", import.meta.url).href, n: 8, x: -0.4411, y: -0.5429, w: 0.6357, h: 1.0857, lamp: [0.1875, 0.5518] },
  dance: { src: new URL("./art/dance.webp", import.meta.url).href, n: 8, x: -0.1946, y: -0.5589, w: 0.4446, h: 1.0911 },
  call: { src: new URL("./art/call.webp", import.meta.url).href, n: 8, x: -0.2196, y: -0.4893, w: 0.5696, h: 0.9839 },
  listen: { src: new URL("./art/listen.webp", import.meta.url).href, n: 8, x: -0.2018, y: -0.5393, w: 0.5589, h: 1.0929 },
  wrenThumb: { src: new URL("./art/wrenThumb.webp", import.meta.url).href, n: 8, x: -0.1821, y: -0.5446, w: 0.3929, h: 1.0893 },
  wrenPalms: { src: new URL("./art/wrenPalms.webp", import.meta.url).href, n: 8, x: -0.375, y: -0.5607, w: 0.6696, h: 1.0768 },
  johnThumb: { src: new URL("./art/johnThumb.webp", import.meta.url).href, n: 8, x: -0.2018, y: -0.5429, w: 0.5429, h: 1.0964 },
  johnPalms: { src: new URL("./art/johnPalms.webp", import.meta.url).href, n: 8, x: -0.3929, y: -0.5571, w: 0.7571, h: 1.0839 },
  fold: { src: new URL("./art/fold.webp", import.meta.url).href, n: 8, x: -0.2036, y: -0.5411, w: 0.5571, h: 1.0929 },
} satisfies Record<string, Film>;
export type Who = keyof typeof PEOPLE;
