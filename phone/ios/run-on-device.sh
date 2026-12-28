#!/bin/sh
# Builds the app and puts it on the iPhone or iPad that hangs on the cable.
#
#   ./run-on-device.sh <TEAM_ID>                         the real app, as dev.merrymen.app.dev
#   ./run-on-device.sh <TEAM_ID> <folder of the try-out>  the try-out, with that folder inside
#
# A private (free) team is enough; what it signs runs for seven days.
set -eu
team="${1:?usage: ./run-on-device.sh <TEAM_ID> [folder of the try-out]}"
folder="${2:+$(cd "$2" && pwd)}"
cd "$(dirname "$0")"
if [ -n "$folder" ]; then scheme=Tryout bundle=dev.merrymen.app.tryout; else scheme=Merrymen bundle=dev.merrymen.app.dev; fi

device=$(xcrun devicectl list devices 2>/dev/null | awk '/connected/ && !/simulated/ { for (i = 1; i <= NF; i++) if ($i ~ /^[0-9A-F-]{25,}$/) { print $i; exit } }')
[ -n "$device" ] || { echo "No iPhone connected. Plug it in, unlock it, tap Trust and turn on Developer Mode." >&2; exit 1; }

xcodegen generate >/dev/null
xcodebuild build -project Merrymen.xcodeproj -scheme "$scheme" -configuration Release \
  -destination "id=$device" -derivedDataPath build/Device -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$team" PRODUCT_BUNDLE_IDENTIFIER="$bundle" TRYOUT_FOLDER="$folder"
xcrun devicectl device install app --device "$device" "build/Device/Build/Products/Release-iphoneos/$scheme.app"
xcrun devicectl device process launch --device "$device" "$bundle"
