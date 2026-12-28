# The phone apps

One thin native shell for each phone around the web app: [android](android) and [ios](ios). Everything a person sees and does is the page of app.merrymen.dev, so a change there reaches the phones with the next deploy. The shell adds what a page cannot do itself, and it never holds or sees a key: the wallet stays in the page, as in a browser.

`android-native`, `ios-native` and `mobile` are the older apps with screens of their own. They stay until these two have been tried on real phones.

## What the page and the shell say to each other

The shell puts its mark at the end of the web view's user agent: `MerrymenShell/1 (android; 1.0.0)` or `MerrymenShell/1 (ios; 1.0.0)`, on the iPhone with `; return` behind the number when that build can take a sign-in with X back at `/auth/ios`. The page and the server know it by that mark alone, and the mark proves nothing: it only decides what is offered.

One question is one JSON text, `{"id": 7, "ask": "face", ...}`. Its answer is one JSON text, `{"id": 7, "ok": true}` or `{"id": 7, "ok": false, "why": "no"}`.

- Android: `window.merrymenShell.postMessage(text)`, answers come as `message` events on `window.merrymenShell`.
- iPhone: `window.webkit.messageHandlers.merrymenShell.postMessage(text)` gives a promise of the answer's text.

| `ask` | with | answer |
| --- | --- | --- |
| `face` | `why`: one short sentence in the owner's language, at most 120 letters | `ok` when the phone knew its owner by face, finger or code. Else `why`: `no` (not known, or closed) or `none` (this phone has no lock) |
| `buzz` | `kind`: `tap`, `good` or `bad` | `ok` |
| `share` | `title`, `text`, `url` (https) and `picture` (a PNG as `data:image/png;base64,...`, at most 3 MB), each may be missing | `ok` when the sheet was opened, else `why`: `no` |
| `ready` | | `ok`. The page stands, so the start picture goes away |
| anything else, also another `kind` | | `why`: `unknown` |

The shell answers only the main frame of `https://app.merrymen.dev`. No other page, frame or window can ask it anything. `face` is a lock on the screen and no proof: the server never relies on it, and nothing is signed by it. What is no question at all is refused by the iPhone (the promise fails) and not answered by Android, so whoever asks has to stop waiting by itself.

## What the shell does by itself

- It shows the start picture until `ready`, for a page that never says it until two seconds after it has loaded, and never longer than eight seconds. Without a connection it shows a page of its own with one button.
- Every address that is not ours opens in the phone's browser. Sign-in with X runs in the phone's own browser sheet and comes back through `/auth/android` or `/auth/ios`. Wallet apps, Telegram, mail and telephone open by their own links, from our own page alone, and the list of names is the same in both shells. Only the sign-in service, and X while somebody connects their agent to it, may stand in the view beside our own pages. A window of the page that comes to one of our own addresses is closed, and the address opens in the page.
- Both returns are addresses of ours that the phone hands only to the app our website names, never a scheme of the app's own, which any other app could claim. On the iPhone X stays in the view until such a build runs and the page has asked its first question, which tells the shell that the web app is new enough.
- It lets the page use the microphone, after the phone has asked its owner, and nothing else: no camera, no place, no contacts.
- It draws under the status bar and tells the page how much room the phone's own bars take (`env(safe-area-inset-*)`). Where a phone's web view is too old to say so, the shell keeps that room itself.
- It keeps nothing in a backup and allows no connection without https.

## Trying the look without the real app

Both can be built as a try-out that carries a folder of finished pages inside and never goes to the internet, nor opens anything outside. It has a name and an identifier of its own, so it stands beside the real one. Its pages have an address of their own inside the app, and there the shell answers that address and no other.
