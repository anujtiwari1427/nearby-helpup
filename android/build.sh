#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/classes"
"$tools/aapt2" compile --dir res -o "$tmp/res.zip"
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml -o "$tmp/app.apk" "$tmp/res.zip"
javac --release 8 -classpath "$platform" -d "$tmp/classes" MainActivity.java
"$tools/d8" --min-api 24 --lib "$platform" --output "$tmp" "$tmp"/classes/app/nearbyhelpup/mobile/*.class
(cd "$tmp" && zip -q app.apk classes.dex)
"$tools/zipalign" -f 4 "$tmp/app.apk" "$tmp/aligned.apk"
if [[ -z "${KEYSTORE:-}" ]]; then
  KEYSTORE="$tmp/test.jks"
  export STORE_PASS="$(openssl rand -hex 24)"
  keytool -genkeypair -alias helpup -keyalg RSA -keysize 3072 -validity 3650 -keystore "$KEYSTORE" -storepass:env STORE_PASS -dname "CN=Nearby HelpUp Test"
fi
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STORE_PASS --out NearbyHelpUp.apk "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs NearbyHelpUp.apk
"$tools/aapt" dump badging NearbyHelpUp.apk | grep -E '^(package:|launchable-activity:|sdkVersion:)'
sha256sum NearbyHelpUp.apk
