#!/usr/bin/env bash
# Builds an installable APK: dist-android/acopitch.apk
# Needs JDK 17 (JAVA_HOME) and the Android SDK (ANDROID_HOME). Other chips: ARCHS=arm64-v8a,x86_64
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to your Android SDK folder}"
: "${JAVA_HOME:?Set JAVA_HOME to a JDK 17 folder}"

CI=1 npx expo prebuild --platform android --no-install
# useLegacyPackaging compresses the native code: a much smaller download, for a bit more space on the phone.
(cd android && ./gradlew app:assembleRelease -PreactNativeArchitectures="${ARCHS:-arm64-v8a}" -Pexpo.useLegacyPackaging=true --console=plain)

mkdir -p dist-android
cp android/app/build/outputs/apk/release/app-release.apk dist-android/acopitch.apk
ls -lh dist-android/acopitch.apk
