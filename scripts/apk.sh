#!/usr/bin/env bash
# Package the Android web assets with standard Android SDK tools and a JDK.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK directory}"
tools="${ANDROID_HOME}/build-tools/${BUILD_TOOLS_VERSION:-35.0.0}"
platform="$ANDROID_HOME/platforms/android-35/android.jar"
out="$(pwd)/build"
mkdir -p "$out"
work="$(mktemp -d "$out/apk.XXXXXXXX")"
mkdir -p "$work/classes"
"$tools/aapt2" compile --dir android/res -o "$work/resources.zip"
"$tools/aapt2" link -o "$work/app.apk" -I "$platform" --manifest android/AndroidManifest.xml --java "$work/gen" -A "$out/webview" "$work/resources.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$work/classes" android/*.java "$work"/gen/dev/luma/companion/preview/R.java
"$tools/d8" --min-api 26 --lib "$platform" --output "$work" "$work"/classes/dev/luma/companion/preview/*.class
(cd "$work" && zip -q app.apk classes.dex)
"$tools/zipalign" -f 4 "$work/app.apk" "$work/aligned.apk"
key="${LUMA_DEBUG_KEY:-$out/debug.keystore}"
if [[ ! -f "$key" ]]; then
  keytool -genkeypair -keystore "$key" -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -storepass android -keypass android -dname "CN=Android Debug,O=Android,C=US"
fi
apk="$out/Luma-0.26-preview.apk"
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --out "$apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$apk"
"$tools/aapt" dump badging "$apk" | grep -E '^(package|sdkVersion|targetSdkVersion|launchable-activity)'
