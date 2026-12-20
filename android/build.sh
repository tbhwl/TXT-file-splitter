#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to an Android SDK with platform 35 and build-tools 35.0.0}"
bt="$ANDROID_HOME/build-tools/35.0.0"
platform="$ANDROID_HOME/platforms/android-35/android.jar"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
mkdir -p "$out/classes" dist
"$bt/aapt2" compile --dir android/res -o "$out/resources.zip"
"$bt/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml \
    -A web -o "$out/app.apk" "$out/resources.zip"
javac -encoding UTF-8 --release 8 -classpath "$platform" -d "$out/classes" android/MainActivity.java
jar cf "$out/app.jar" -C "$out/classes" .
"$bt/d8" --min-api 26 --lib "$platform" --output "$out" "$out/app.jar"
(cd "$out" && zip -q -0 app.apk classes.dex)
"$bt/zipalign" -f 4 "$out/app.apk" "$out/aligned.apk"
if [[ -z "${APK_KEYSTORE:-}" ]]; then
  export APK_KEYSTORE="$out/preview.p12" APK_ALIAS=preview APK_PASSWORD
  APK_PASSWORD="$(openssl rand -hex 24)"
  keytool -genkeypair -noprompt -alias "$APK_ALIAS" -keystore "$APK_KEYSTORE" \
    -storepass:env APK_PASSWORD -keypass:env APK_PASSWORD -keyalg RSA -keysize 2048 \
    -validity 10000 -dname "CN=Paper Workshop Preview"
fi
apk="dist/TXT-Splitter.apk"
"$bt/apksigner" sign --ks "$APK_KEYSTORE" --ks-key-alias "$APK_ALIAS" \
    --ks-pass env:APK_PASSWORD --key-pass env:APK_PASSWORD --out "$apk" "$out/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs "$apk"
"$bt/aapt" dump badging "$apk" | head -n 20 || true
sha256sum "$apk"
