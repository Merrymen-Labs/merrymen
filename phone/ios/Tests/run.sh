#!/bin/sh
# The two files without UIKit, tried on this Mac.
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -r "$out"' EXIT
xcrun swiftc -swift-version 5 Sources/Addresses.swift Sources/Ask.swift Tests/main.swift -o "$out/tests"
"$out/tests"
