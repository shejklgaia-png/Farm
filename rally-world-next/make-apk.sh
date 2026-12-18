#!/bin/bash
set -euo pipefail
if [ "$#" -ne 5 ]; then echo "Usage: make-apk.sh PUBLIC_SPKI_FILE APK_KEYSTORE APK_PASS_FILE HTML APK_OUTPUT" >&2; exit 2; fi
pub=$(realpath -e "$1"); key=$(realpath -e "$2"); pass=$(realpath -e "$3"); html=$(realpath -e "$4"); out=$(realpath -m "$5")
src=$(dirname "$(realpath "$0")")
umask 077
w=$(mktemp -d)
trap 'rm -rf -- "$w"' EXIT
cp -r "$src"/android "$src"/buildapk.sh "$w"/
python3 - "$pub" "$w/android/MainActivity.java" <<'PY'
import base64,sys,pathlib
p,v=map(pathlib.Path,sys.argv[1:]); b=p.read_text().strip(); key=base64.b64decode(b,validate=True)
assert 400<len(key)<450 and key.startswith(b'\x30\x82')
s=v.read_text(); assert s.count('__WORLD_NEXT_PUBLIC_SPKI__')==1
v.write_text(s.replace('__WORLD_NEXT_PUBLIC_SPKI__',b))
PY
install -d -m 700 "$w/android/signing"
install -m 600 "$key" "$w/android/signing/world.p12"
install -m 600 "$pass" "$w/android/signing/pass"
bash "$w/buildapk.sh" "$html" "$out"
