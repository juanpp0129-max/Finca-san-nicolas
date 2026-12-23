#!/usr/bin/env bash
set -euo pipefail
d=android-evidence
mkdir -p "$d"
exec > >(tee "$d/install.txt") 2>&1
pkg=com.fincasannicolas.avicola
old=Finca_San_Nicolas_Android_1_48_0.apk
new=Finca_San_Nicolas_Android_1_49_0.apk
sha256sum -c next49/qa/candidate.sha256
adb wait-for-device
adb shell getprop ro.build.version.sdk | tr -d '\r' | tee "$d/api.txt"
[[ "$(cat "$d/api.txt")" == 35 ]]
adb shell wm size | tee "$d/size.txt"
adb shell wm density | tee "$d/density.txt"
adb install "$old"
adb shell dumpsys package "$pkg" > "$d/base-package.txt"
grep 'versionCode=202612057' "$d/base-package.txt"
activity=$(adb shell cmd package resolve-activity --brief "$pkg" | tail -1 | tr -d '\r')
[[ "$activity" == "$pkg/"* ]]
adb logcat -c
adb shell am start -W -n "$activity"
sleep 5
adb shell pidof "$pkg" | tee "$d/base-pid.txt"
adb exec-out screencap -p > "$d/base-home.png"
adb shell uiautomator dump /sdcard/qa-ui.xml || true
adb pull /sdcard/qa-ui.xml "$d/base-ui.xml" || true
# Optional private sandbox marker only when already debuggable. Never root or alter APK signing.
marker=no
if adb shell run-as "$pkg" id >/dev/null 2>&1; then
  adb shell "run-as $pkg sh -c 'echo qa-1490-synthetic > files/qa-1490-marker.txt'"
  marker=yes
fi
echo "Marcador privado opcional: $marker"
# The test must not uninstall the installed package.
adb install -r "$new"
adb shell dumpsys package "$pkg" > "$d/updated-package.txt"
grep 'versionCode=202612058' "$d/updated-package.txt"
grep 'versionName=1.49.0' "$d/updated-package.txt"
idfield=''
for field in appId userId; do
  if grep -q -m1 "$field=" "$d/base-package.txt" && grep -q -m1 "$field=" "$d/updated-package.txt"; then idfield="$field";break;fi
done
[[ -n "$idfield" ]] || { echo "No se identificó UID/appId en dumpsys";exit 1; }
for field in firstInstallTime dataDir "$idfield"; do
  a="$(grep -m1 "$field=" "$d/base-package.txt" | xargs)"
  b="$(grep -m1 "$field=" "$d/updated-package.txt" | xargs)"
  [[ -n "$a" && "$a" == "$b" ]] || { echo "Cambió $field: $a -> $b"; exit 1; }
  echo "$field preservado: $a"
done
if [[ "$marker" == yes ]]; then
  adb shell "run-as $pkg cat files/qa-1490-marker.txt" | grep -F qa-1490-synthetic
fi
adb shell am start -W -n "$activity"
sleep 7
adb shell pidof "$pkg" | tee "$d/updated-pid.txt"
adb exec-out screencap -p > "$d/updated-home.png"
adb shell input swipe 500 1710 500 540 450
sleep 2
adb exec-out screencap -p > "$d/updated-home-scroll1.png"
adb shell input swipe 500 1710 500 540 450
sleep 2
adb exec-out screencap -p > "$d/updated-home-scroll2.png"
adb shell input swipe 500 540 500 1830 400
adb shell input swipe 500 540 500 1830 400
adb shell uiautomator dump /sdcard/qa-ui.xml || true
adb pull /sdcard/qa-ui.xml "$d/updated-ui.xml" || true
adb shell settings put system font_scale 1.3
adb shell am force-stop "$pkg"
adb shell am start -W -n "$activity"
sleep 4
adb shell pidof "$pkg"
adb exec-out screencap -p > "$d/font130-home.png"
adb shell settings put system font_scale 1.0
adb logcat -d -s AndroidRuntime:E > "$d/androidruntime.txt"
if grep -E 'FATAL EXCEPTION|Process: com.fincasannicolas.avicola' "$d/androidruntime.txt"; then
  echo 'Error de ejecución Android'; exit 1
fi
echo 'PASÓ: versión previa instalada y reemplazada -r, identidad/datos sandbox conservados, proceso real vivo.'
echo 'Nota: datos reales no utilizados; el marcador de archivo solo se comprueba cuando run-as está habilitado.'
