#!/usr/bin/env bash
set -euo pipefail
if [[ "$#" != 2 ]]; then echo "Usage: ./buildapk.sh INPUT.html OUTPUT.apk" >&2; exit 2; fi
INPUT=$(realpath -e -- "$1")
OUTPUT=$(realpath -m -- "$2")
[[ "$OUTPUT" = *.apk && "$INPUT" != "$OUTPUT" ]] || exit 2
cd "$(dirname "$(realpath "$0")")/android"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -f android35.jar && -x ./aapt2 && -f r8.jar && -d tool/usr/share/java ]]; then
 PLATFORM=android35.jar
 AAPT=./aapt2
 DEXER=(java -cp r8.jar com.android.tools.r8.D8)
 SIGNER=(java -cp 'tool/usr/share/java/*' com.android.apksigner.ApkSignerTool)
else
 PLATFORM="$SDK/platforms/android-35/android.jar"
 BUILD_TOOLS="$SDK/build-tools/${ANDROID_BUILD_TOOLS_VERSION:-35.0.0}"
 AAPT="$BUILD_TOOLS/aapt2"
 DEXER=("$BUILD_TOOLS/d8")
 SIGNER=("$BUILD_TOOLS/apksigner")
 if [[ -z "$SDK" || ! -f "$PLATFORM" || ! -x "$AAPT" || ! -x "${DEXER[0]}" || ! -x "${SIGNER[0]}" ]]; then
  echo 'Set ANDROID_HOME and install Android platform 35 and build-tools 35.0.0.' >&2
  exit 2
 fi
fi
if [[ ! -f base.apk || res/drawable/racer.xml -nt base.apk || AndroidManifest.xml -nt base.apk ]];then
 "$AAPT" compile --dir res -o compiled.zip
 "$AAPT" link -I "$PLATFORM" --manifest AndroidManifest.xml -o base.apk compiled.zip
fi
if [[ ! -f dex/classes.dex || MainActivity.java -nt dex/classes.dex ]];then
 mkdir -p classes dex
 java -m jdk.compiler/com.sun.tools.javac.Main -Xlint:-options -source 8 -target 8 -encoding UTF-8 -classpath "$PLATFORM" -d classes MainActivity.java
 "${DEXER[@]}" --min-api 23 --lib "$PLATFORM" --output dex classes/jp/farm/pocketrally/world/*.class
fi
umask 077
mkdir -p signing
if [[ ! -f signing/world.p12 ]];then
 openssl rand -hex 32 > signing/pass
 keytool -genkeypair -storetype PKCS12 -keystore signing/world.p12 -alias world -storepass:file signing/pass -keyalg RSA -keysize 3072 -dname 'CN=Pocket Rally World,OU=Preview' -validity 10000
fi
sign_apk() {
 "${SIGNER[@]}" "$@"
}
WORK=$(mktemp -d ./build.XXXXXXXX)
trap 'rm -rf -- "$WORK"' EXIT
python3 bundle.py make "$INPUT" "$WORK/unsigned.apk"
sign_apk sign --ks signing/world.p12 --ks-key-alias world --ks-pass file:signing/pass --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$WORK/app.apk" "$WORK/unsigned.apk"
sign_apk verify --verbose --print-certs "$WORK/app.apk"
python3 bundle.py verify "$INPUT" "$WORK/app.apk"
"$AAPT" dump badging "$WORK/app.apk" > "$WORK/report"
grep -E "^(package:|minSdkVersion|targetSdkVersion|application-label:|launchable-activity:)" "$WORK/report"
grep -q "jp.farm.pocketrally.world.MainActivity" "$WORK/report"
mv -f "$WORK/app.apk" "$OUTPUT"
chmod 644 "$OUTPUT"
