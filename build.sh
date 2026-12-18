#!/bin/bash
# Velora City Runner — builds signed test APK + Play AAB (target API 36, min 24).
# Toolchain: ~/workspace/apk-build/tools (JDK 17, SDK 36 platform + build-tools, bundletool).
set -euo pipefail
ROOT="$HOME/workspace/apk-build"
PROJ="$ROOT/velora-city-runner"
SRC="$PROJ/app/src/main"
export JAVA_HOME="$ROOT/tools/jdk"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$ROOT/tools/sdk36/android-16"
ANDROID_JAR="$ROOT/tools/sdk36/android-36/android.jar"
BUNDLETOOL="$ROOT/tools/sdk36/bundletool-all.jar"
OUTDIR="$HOME/workspace/goals/play-store-endless-runner-game/files"
KS="$PROJ/velora-upload.keystore"
PASS_FILE="$PROJ/keystore-password.txt"
WORK="$PROJ/build"
mkdir -p "$OUTDIR" "$WORK"

# --- upload keystore (created once; BACK THIS UP — Play uploads need it forever) ---
if [ ! -f "$KS" ]; then
  if [ ! -f "$PASS_FILE" ]; then
    PW=$(head -c 24 /dev/urandom | base64); printf "%s\n%s\n" "$PW" "$PW" > "$PASS_FILE"  # apksigner reads store+key lines
    chmod 600 "$PASS_FILE"
  fi
  keytool -genkeypair -keystore "$KS" -alias velora-upload \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$(cat "$PASS_FILE")" -keypass "$(cat "$PASS_FILE")" \
    -dname "CN=AGISpecialist, O=AGISpecialist, C=BD" >/dev/null 2>&1
  chmod 600 "$KS"
  echo "Created new upload keystore: $KS (back it up!)"
fi

rm -rf "$WORK/classes" "$WORK/dex" "$WORK/module" "$WORK/unsigned.aab" "$WORK/base.zip" "$WORK/base-proto.zip" "$WORK/unsigned.apk" "$WORK/aligned.apk"
mkdir -p "$WORK/classes" "$WORK/dex"

# --- compile resources + java + dex (shared) ---
"$BT/aapt2" compile --dir "$SRC/res" -o "$WORK/compiled-res.zip"
find "$SRC/java" -name '*.java' > "$WORK/sources.txt"
javac -g:none -encoding UTF-8 -source 8 -target 8 -classpath "$ANDROID_JAR" \
  -d "$WORK/classes" @"$WORK/sources.txt"
(cd "$WORK/classes" && find . -name '*.class' | sed 's|^\./||') > "$WORK/classlist.txt"
"$BT/d8" --release --lib "$ANDROID_JAR" --min-api 24 --output "$WORK/dex" \
  $(while read -r c; do echo "$WORK/classes/$c"; done < "$WORK/classlist.txt")

# --- APK ---
"$BT/aapt2" link -o "$WORK/unsigned.apk" -I "$ANDROID_JAR" \
  --manifest "$SRC/AndroidManifest.xml" -A "$SRC/assets" \
  --min-sdk-version 24 --target-sdk-version 36 \
  "$WORK/compiled-res.zip"
(cd "$WORK/dex" && zip -q "$WORK/unsigned.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$WORK/unsigned.apk" "$WORK/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias velora-upload \
  --ks-pass "file:$PASS_FILE" --key-pass "file:$PASS_FILE" \
  --out "$OUTDIR/Velora-City-Runner-v3.0.apk" "$WORK/aligned.apk"
echo "BUILT APK: $OUTDIR/Velora-City-Runner-v3.0.apk"

# --- AAB (proto-format module via aapt2 + bundletool) ---
"$BT/aapt2" link --proto-format -o "$WORK/base-proto.zip" -I "$ANDROID_JAR" \
  --manifest "$SRC/AndroidManifest.xml" -A "$SRC/assets" \
  --min-sdk-version 24 --target-sdk-version 36 \
  "$WORK/compiled-res.zip"
mkdir -p "$WORK/module/manifest" "$WORK/module/dex"
(cd "$WORK/module" && unzip -q -o "$WORK/base-proto.zip")
mv "$WORK/module/AndroidManifest.xml" "$WORK/module/manifest/AndroidManifest.xml"
cp "$WORK/dex/classes.dex" "$WORK/module/dex/classes.dex"
(cd "$WORK/module" && zip -q -r "$WORK/base.zip" manifest dex res assets resources.pb)
java -jar "$BUNDLETOOL" build-bundle --modules="$WORK/base.zip" \
  --output="$WORK/unsigned.aab"
PW=$(head -n1 "$PASS_FILE")
jarsigner -keystore "$KS" -storepass "$PW" -keypass "$PW" \
  -signedjar "$OUTDIR/Velora-City-Runner-v3.0.aab" "$WORK/unsigned.aab" velora-upload >/dev/null
echo "BUILT AAB: $OUTDIR/Velora-City-Runner-v3.0.aab"
ls -lh "$OUTDIR"/Velora-City-Runner-v3.0.*
