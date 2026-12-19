#!/usr/bin/env bash
set -euo pipefail

# Lightweight pure Android SDK builder (no Gradle/Maven required)
# Produces a signed installable APK: android/dist/proginschool.apk

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"

if [[ -z "$SDK_ROOT" || ! -d "$SDK_ROOT" ]]; then
  echo "Error: ANDROID_HOME or ANDROID_SDK_ROOT must point to an Android SDK installation." >&2
  exit 1
fi

BUILD_TOOLS_DIR="$(ls -d "$SDK_ROOT"/build-tools/* 2>/dev/null | sort -V | tail -n 1)"
PLATFORM_DIR="$(ls -d "$SDK_ROOT"/platforms/android-* 2>/dev/null | sort -V | tail -n 1)"

if [[ -z "$BUILD_TOOLS_DIR" || -z "$PLATFORM_DIR" ]]; then
  echo "Error: Could not find Android build-tools or platforms under $SDK_ROOT" >&2
  exit 1
fi

ANDROID_JAR="$PLATFORM_DIR/android.jar"
AAPT2="$BUILD_TOOLS_DIR/aapt2"
D8="$BUILD_TOOLS_DIR/d8"
ZIPALIGN="$BUILD_TOOLS_DIR/zipalign"
APKSIGNER="$BUILD_TOOLS_DIR/apksigner"

BUILD_DIR="$SCRIPT_DIR/build"
DIST_DIR="$SCRIPT_DIR/dist"
KEYSTORE="${KEYSTORE_PATH:-$BUILD_DIR/proginschool-release.jks}"
KEY_ALIAS="${KEY_ALIAS:-proginschool}"
KEY_PASS="${KEY_PASS:-proginschool2026}"

rm -rf "$BUILD_DIR" "$DIST_DIR"
mkdir -p "$BUILD_DIR/res_flat" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$DIST_DIR"

echo "==> Using build-tools: $BUILD_TOOLS_DIR"
echo "==> Using platform:    $PLATFORM_DIR"

echo "==> 1/5 Compiling resources with aapt2..."
"$AAPT2" compile --dir "$SCRIPT_DIR/res" -o "$BUILD_DIR/res_flat/resources.zip"

echo "==> 2/5 Linking resources and manifest..."
"$AAPT2" link \
  -o "$BUILD_DIR/unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$SCRIPT_DIR/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  -R "$BUILD_DIR/res_flat/resources.zip" \
  --auto-add-overlay

echo "==> 3/5 Compiling Java sources..."
javac -source 11 -target 11 \
  -classpath "$ANDROID_JAR" \
  -d "$BUILD_DIR/classes" \
  "$BUILD_DIR/gen/org/proginschool/code/R.java" \
  "$SCRIPT_DIR/src/org/proginschool/code/MainActivity.java"

echo "==> 4/5 Converting bytecode to DEX..."
"$D8" \
  --min-api 24 \
  --lib "$ANDROID_JAR" \
  --output "$BUILD_DIR/dex" \
  "$BUILD_DIR"/classes/org/proginschool/code/*.class

(cd "$BUILD_DIR/dex" && zip -q -u "$BUILD_DIR/unsigned.apk" classes.dex)

echo "==> 5/5 Aligning & signing APK..."
"$ZIPALIGN" -f -p 4 "$BUILD_DIR/unsigned.apk" "$BUILD_DIR/aligned.apk"

if [[ ! -f "$KEYSTORE" ]]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass "$KEY_PASS" \
    -keypass "$KEY_PASS" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=ProgInSchool, O=ProgInSchool, L=Kyiv, C=UA"
fi

OUT_APK="$DIST_DIR/proginschool.apk"
"$APKSIGNER" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KEY_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --out "$OUT_APK" \
  "$BUILD_DIR/aligned.apk"

"$APKSIGNER" verify --verbose "$OUT_APK"
ls -lh "$OUT_APK"
echo "==> Done! Signed APK ready at: $OUT_APK"
