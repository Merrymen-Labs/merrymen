# Fonts

The app is set in two hands, both loaded by `web/src/app/layout.tsx` through
`next/font`, which fetches them when the app is built and serves them from our own
address: **Rakkas** for what is said large, and **Shantell Sans** for everything else.

Neither of them can write Thai, and `next/font` publishes no Thai for them, so
`NotoSansThai-thai.woff2` lies here and `web/src/world/base.css` names it for exactly
the Thai letters. It is the Thai subset of [Noto Sans Thai](https://fonts.google.com/noto/specimen/Noto+Sans+Thai),
retrieved September 2026; its SIL Open Font License is `NotoSansThai-OFL.txt`.

Chinese, Japanese and Korean are written in the reader's own system font: a web font
for them weighs megabytes, and every device sold there has a good one.
