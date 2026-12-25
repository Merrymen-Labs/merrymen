/** Where the art lives once built. The bundler gives each file a name made from its contents, so it may be kept for ever. */
export const ART = {
  moves: new URL("../art/moves.bin", import.meta.url).href,
  robin: { shape: new URL("../art/robin.bin", import.meta.url).href, paint: new URL("../art/robin.webp", import.meta.url).href, parts: new URL("../art/robin-parts.webp", import.meta.url).href },
  wren: { shape: new URL("../art/wren.bin", import.meta.url).href, paint: new URL("../art/wren.webp", import.meta.url).href, parts: new URL("../art/wren-parts.webp", import.meta.url).href },
  john: { shape: new URL("../art/john.bin", import.meta.url).href, paint: new URL("../art/john.webp", import.meta.url).href, parts: new URL("../art/john-parts.webp", import.meta.url).href },
};
