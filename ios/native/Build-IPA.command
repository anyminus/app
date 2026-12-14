#!/bin/bash
# Local, unsigned development artifact for SideStore/Sideloadly; not App Store export.
set -euo pipefail
cd "$(dirname "$0")"
PROJECT="$PWD/AnyMinus.xcodeproj"
OUT="$HOME/Library/Developer/AnyMinusBuilds"
mkdir -p "$OUT"
STAMP="$(date +%Y%m%d-%H%M%S)-$$"
ARCHIVE="$OUT/AnyMinus-$STAMP.xcarchive"
LOG="$OUT/AnyMinus-$STAMP.log"
IPA="$OUT/AnyMinus-$STAMP.ipa"
STAGE=""
cleanup() { if [[ -n "$STAGE" && -d "$STAGE" ]]; then rm -rf -- "$STAGE"; fi; }
trap cleanup EXIT
[[ -d "$PROJECT" ]] || { echo "AnyMinus.xcodeproj not found"; exit 1; }
echo 'Checking Xcode and iOS SDK...'
xcodebuild -version
xcrun --sdk iphoneos --show-sdk-path
echo "Build log: $LOG"
xcodebuild -project "$PROJECT" -scheme AnyMinus -configuration Release \
    -destination 'generic/platform=iOS' -archivePath "$ARCHIVE" \
    CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO archive 2>&1 | tee "$LOG"
APP="$ARCHIVE/Products/Applications/AnyMinus.app"
[[ -f "$APP/Info.plist" && -f "$APP/AnyMinus" ]] || { echo 'Archived app is missing'; exit 1; }
STAGE="$(mktemp -d "$OUT/ipa-stage.XXXXXX")"
mkdir "$STAGE/Payload"
/usr/bin/ditto "$APP" "$STAGE/Payload/AnyMinus.app"
(cd "$STAGE" && /usr/bin/zip -qry "$IPA" Payload)
/usr/bin/unzip -tq "$IPA"
echo "IPA created: $IPA"
open -R "$IPA"
