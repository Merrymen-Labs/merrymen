# Merrymen for iPhone and iPad

One web view around app.merrymen.dev, and what a page cannot do itself. What the two say to each other is in [../README.md](../README.md).

- `Sources/Addresses.swift` where an address goes, and the return of a sign-in with X. `Sources/Ask.swift` a question and its answer. No UIKit in either: `Tests/run.sh` tries them on a Mac.
- `Sources/Shell.swift` the screen. `Sources/Bridge.swift` the answers. `Sources/Pages.swift` only in the try-out: hands out the pages that lie in the app.
- `Resources/Launch.storyboard` is the start picture, for the system and for the app.

The project file is made by `xcodegen generate` (Xcode 26 or later). On a phone with a cable: `./run-on-device.sh <TEAM_ID>`, or with the folder of the try-out behind it. To see that it builds, without a phone and without a team:

    xcodebuild build -project Merrymen.xcodeproj -scheme Merrymen -sdk iphoneos -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO

For the try-out: `-scheme Tryout TRYOUT_FOLDER=<folder>`. It opens no page outside and has no sign-in, and its folder is never committed.

## Sign-in with X

As built here, X opens inside the app, as in the older one. The better way is the phone's own browser sheet, where its owner may be signed in to X already. It comes back at `https://app.merrymen.dev/auth/ios`, and the system hands that address only to an app that our website names (iOS 17.4 or later). That needs a paid Apple team, so it is switched on by whoever has one:

1. Put `web/public/.well-known/apple-app-site-association` online: `{"webcredentials":{"apps":["<TEAM_ID>.dev.merrymen.app"]}}`, served as JSON, with its path among the open ones in `web/src/middleware.ts`.
2. If Privy's dashboard keeps a list of addresses it may send people to, add `https://app.merrymen.dev/auth/ios`.
3. Build with `MERRYMEN_LINKED=YES MERRYMEN_ENTITLEMENTS=Linked.entitlements`.

It never comes back through a scheme of the app's own (`dev.merrymen.app://`): any app on the phone can write the same one on its sign and would be handed the sign-in.
