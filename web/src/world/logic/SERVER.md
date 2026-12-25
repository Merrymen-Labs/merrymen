# What the server answers

For whoever builds the new screens. One part per address: what to send, what comes back, every refusal, an example.

**For all of them**

- The session is the `mm_session` cookie, so a plain same-origin `fetch` is signed in. There is no other way to say who you are, and no way to ask as somebody else.
- "Hosted" is merrymen.dev. "Own machine" is a self-hosted install: nobody signs in there, and the one agent is the one on the disk.
- A refusal is `{ "error": "a sentence", "code": "a-code" }`. Choose your words by `code`; `error` is there for people who read the answer raw.
- `Retry-After` is in seconds, on every 429 and on a 503 that passes by itself.
- `null` always means "we could not read it" or "it was never recorded". It is never a zero. Draw a dash.
- `?wallet=perps` is refused with 400 `wallet-not-supported` everywhere below.
- Times are whole seconds since 1970 unless a line says otherwise.

---

## `GET /api/voice`: is the horn on?

Anybody may ask. Not stored by the browser, so ask once when Home opens.

```json
{ "on": true, "why": null, "service": "Groq", "maxSeconds": 30, "maxBytes": 1500000,
  "types": ["audio/webm;codecs=opus", "audio/mp4", "audio/wav"] }
```

- `on: false` comes with `why: "voice-off"` (nobody switched it on, the usual case) or `"voice-not-configured"` (switched on, no key). Draw the quill, not the horn.
- `service` is the company that turns voice into words: "Groq" or "OpenAI". Name it before the first recording.
- `types`: take the first one `MediaRecorder.isTypeSupported` says yes to. Chrome, Firefox and Safari all take one of the first two.
- Stop the recorder at `maxSeconds`. One spare second is allowed on the server, no more.

## `POST /api/voice`: one recording into words

Signed in (own machine: nobody). The body IS the recording: `fetch("/api/voice", { method: "POST", body: blob, headers: { "content-type": blob.type } })`. No form, no JSON.

```json
{ "text": "sell half of the pepe" }
```

`{ "text": "" }` means nobody was heard: "I didn't catch that. Nothing was sent." It is an answer, not an error, and an accidental press ends here at no cost.

Nothing reaches the agent from here. Show the words, then send them through `/api/chat` as typed ones.

| status | code | what to do |
|---|---|---|
| 401 | `signed-out` | ask to sign in |
| 400 | `sound-cut-off` | "Nothing was sent." Offer again |
| 413 | `sound-too-big`, `sound-too-long` | over 1.5 MB, or over 30 seconds |
| 415 | `sound-type`, `sound-unreadable` | a recording we cannot measure; offer writing |
| 429 | `voice-too-often` | more than 6 in a minute |
| 429 | `voice-day-owner`, `voice-day-everyone` | this owner's 100 for today, or everybody's; writing still works. `Retry-After` runs to midnight UTC |
| 502 | `voice-failed` | the company gave no words. "Nothing was sent." |
| 503 | `voice-off`, `voice-not-configured` | as in GET |
| 503 | `voice-busy` | the company is full, try again in a moment |
| 503 | `voice-count-unread` | today's count could not be read, so we do not spend; offer writing |
| 504 | `voice-slow` | nothing within 20 seconds |

What leaves for the company: the sound, and a line of spelling help with our own words and the names of the coins this agent holds. No address, no amount, no owner. Merrymen keeps one number per owner per day and nothing else. What the company keeps is the company's own rule: say who it is, and do not promise for them.

If a page ever wants to play the recording back, our content policy blocks `blob:` sound today.

---

## `GET /api/opening`: what a new agent is allowed today

Anybody may ask, signed out too. The same answer for everybody; a browser may keep it for 30 seconds.

```json
{ "level": "paper", "asOf": 1766650000, "why": null }
```

| level | what a new agent may do | what to say before somebody pays in |
|---|---|---|
| `trade` | everything its owner allows | nothing: hide the waiting line |
| `exits-only` | sell only, so for a new one: nothing yet | the waiting line |
| `paper` | practice only | the waiting line |
| `observe` | look and think, start nothing | the waiting line |
| `held` | it is not started at all | the waiting line |
| `unknown` | we do not know | the waiting line. Never "it is open" |

The waiting line is SPEC 3.3's "New ones wait until Merrymen opens real trading for them. We can't give a date."

- `asOf` is when the machine that runs the agents last said so (it speaks once a minute). Null on an own machine, where the answer is that machine's own setting.
- `why` comes only with `unknown`: `no-word` (nothing said in the last ten minutes), `unread` (we could not look), `not-understood`.
- It is about NEW agents. What an existing one may do is in its own status: `/api/grants` and `/api/why-quiet`.
- There is no error answer besides the wallet one; a question we cannot answer is `unknown` with status 200.
