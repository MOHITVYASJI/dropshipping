#!/bin/sh
# Builds the APK with Ubuntu's packages: apt-get install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
# Usage: KEYSTORE=/path/bazzimar.keystore STOREPASS=... ./build.sh out.apk   (the key is never kept in this repo)
# Raise VERSION for every new APK you share, and sign with the same key, or phones refuse the update.
set -eu
: "${KEYSTORE:?}" "${STOREPASS:?}"
export STOREPASS
VERSION=1
here=$(cd "$(dirname "$0")" && pwd)
out=$(realpath -m "${1:-Bazzimar.apk}")
jar=/usr/lib/android-sdk/platforms/android-23/android.jar
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/classes"
javac -nowarn -source 8 -target 8 -bootclasspath "$jar" -d "$tmp/classes" "$here"/src/com/bazzimar/app/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$tmp/classes.dex" "$tmp/classes"
aapt package -f -M "$here/AndroidManifest.xml" -S "$here/res" -I "$jar" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code $VERSION --version-name 1.$VERSION -F "$tmp/unaligned.apk"
(cd "$tmp" && aapt add unaligned.apk classes.dex >/dev/null)
zipalign -p 4 "$tmp/unaligned.apk" "$tmp/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --v4-signing-enabled false --out "$out" "$tmp/aligned.apk"
apksigner verify "$out"
