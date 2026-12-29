# The Android shell

One activity with one web view that shows app.merrymen.dev. What it says to the page and does by itself stands in [../README.md](../README.md). `Addresses.kt` decides what stays in the view, `Bridge.kt` answers the page, `Files.kt` brings files in and out, and `MainActivity.kt` holds them together.

It needs JDK 17 and an Android SDK with platform 36 and build-tools 35.0.0.

```bash
export JAVA_HOME="$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
./gradlew --no-daemon --max-workers=2 testDebugUnitTest lintRelease assembleDebug
# The try-out, with a folder of finished pages (index.html first) inside:
./gradlew --no-daemon --max-workers=2 assembleTryout -Pmerrymen.tryout=/path/to/pages
# On a phone with USB debugging:
"$ANDROID_HOME/platform-tools/adb" install -r app/build/outputs/apk/debug/app-debug.apk
```

Without a cable, send the APK to the phone, open it there and allow the installation once. The debug app is `dev.merrymen.app.debug`, the try-out `dev.merrymen.app.tryout`, so both stand beside the real one.

A release needs the upload key, handed over as [android-native/RELEASING.md](../../android-native/RELEASING.md) describes, and a higher `versionCode` each time. Only an app signed with a key named in `web/public/.well-known/assetlinks.json` gets the way back from X. Every other build asks X inside the view.
