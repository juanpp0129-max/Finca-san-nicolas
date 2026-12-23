#!/usr/bin/env bash
set -euo pipefail
d=android-evidence
mkdir -p "$d"
exec > >(tee "$d/install.txt") 2>&1
pkg=com.fincasannicolas.avicola
old=Finca_San_Nicolas_Android_1_50_0.apk
new=Finca_San_Nicolas_Android_1_51_0.apk
sha256sum -c next51/qa/candidate.sha256
adb wait-for-device
adb shell getprop ro.build.version.sdk | tr -d '\r' | tee "$d/api.txt"
[[ "$(cat "$d/api.txt")" == 35 ]]
adb shell wm size | tee "$d/size.txt"
adb shell wm density | tee "$d/density.txt"
adb install "$old"
adb shell dumpsys package "$pkg" > "$d/base-package.txt"
grep 'versionCode=202612059' "$d/base-package.txt"
activity=$(adb shell cmd package resolve-activity --brief "$pkg" | tail -1 | tr -d '\r')
[[ "$activity" == "$pkg/"* ]]
start_app() {
  local label=$1
  adb shell am start -W -n "$activity" | tr -d '\r' | tee "$d/$label-launch.txt"
  grep -Eq '^Status: ok[[:space:]]*$' "$d/$label-launch.txt"
  grep -F "Activity: $activity" "$d/$label-launch.txt"
}
record_pid() {
  local label=$1 pid
  pid=$(adb shell pidof "$pkg" | tr -d '\r')
  [[ "$pid" =~ ^[0-9]+([[:space:]]+[0-9]+)*$ ]] || {
    echo "No hay proceso vivo de $pkg ($label)"; exit 1
  }
  printf '%s\n' "$pid" | tee "$d/$label-pid.txt"
}
# Clear and later collect both runtime crashes and ActivityManager events.
adb logcat -b main -b system -b crash -b events -c
start_app base
sleep 5
record_pid base
adb exec-out screencap -p > "$d/base-home.png"
# Do not start the separate UiAutomation service: in the first CI run
# its own PID 3802 crashed (Bad file descriptor), while the app stayed alive.
adb shell dumpsys activity activities > "$d/base-activities.txt"
# Optional private sandbox marker only when already debuggable. Never root or alter APK signing.
marker=no
if adb shell run-as "$pkg" id >/dev/null 2>&1; then
  adb shell "run-as $pkg sh -c 'echo qa-1510-synthetic > files/qa-1510-marker.txt'"
  marker=yes
fi
echo "Marcador privado opcional: $marker"
# The test must not uninstall the installed package.
adb install -r "$new"
adb shell dumpsys package "$pkg" > "$d/updated-package.txt"
grep 'versionCode=202612060' "$d/updated-package.txt"
grep 'versionName=1.51.0' "$d/updated-package.txt"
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
  adb shell "run-as $pkg cat files/qa-1510-marker.txt" | grep -F qa-1510-synthetic
fi
start_app updated
sleep 7
record_pid updated
adb exec-out screencap -p > "$d/updated-home.png"
adb shell input swipe 500 1710 500 540 450
sleep 2
adb exec-out screencap -p > "$d/updated-home-scroll1.png"
adb shell input swipe 500 1710 500 540 450
sleep 2
adb exec-out screencap -p > "$d/updated-home-scroll2.png"
adb shell input swipe 500 540 500 1830 400
adb shell input swipe 500 540 500 1830 400
record_pid after-scroll
cmp "$d/updated-pid.txt" "$d/after-scroll-pid.txt"
adb shell dumpsys activity activities > "$d/updated-activities.txt"
adb shell settings put system font_scale 1.3
trap 'adb shell settings put system font_scale 1.0 >/dev/null 2>&1 || true' EXIT
adb shell am force-stop "$pkg"
start_app font130
sleep 4
record_pid font130
adb exec-out screencap -p > "$d/font130-home.png"
adb shell settings put system font_scale 1.0
trap - EXIT
adb logcat -b main -b system -b crash -d -v threadtime -s AndroidRuntime:E > "$d/androidruntime.txt"
adb logcat -b events -d -v threadtime -s am_crash:I am_anr:I > "$d/am-crash-anr.txt"
# A fatal exception is a release-blocking failure when owned by this app,
# not when an unrelated emulator component reports a crash. Check the
# explicit process name (including app subprocesses), recorded app PIDs
# and ActivityManager crash/ANR events. Keep the complete logs as evidence.
python3 - "$pkg" "$d" <<'PY'
import pathlib, re, sys
package, directory = sys.argv[1], pathlib.Path(sys.argv[2])
pids = {
    pid
    for label in ('base', 'updated', 'after-scroll', 'font130')
    for pid in (directory / (label + '-pid.txt')).read_text().split()
}
runtime = (directory / 'androidruntime.txt').read_text(errors='replace')
events = (directory / 'am-crash-anr.txt').read_text(errors='replace')
package_pattern = re.escape(package)
process = re.compile(r'\bProcess:\s*' + package_pattern + r'(?=[:\s,]|$)')
event = re.compile(r'\b(?:am_crash|am_anr)\s*:\s*[^\n]*?(?<![\w.])' + package_pattern + r'(?=[:,\s\]]|$)')
owned_fatal = re.compile(
    r'^\S+\s+\S+\s+(?:' + '|'.join(sorted(map(re.escape, pids))) +
    r')\s+\d+\s+E\s+AndroidRuntime:\s+FATAL EXCEPTION',
    flags=re.MULTILINE,
)
bad = [
    line for line in runtime.splitlines()
    if process.search(line) or owned_fatal.search(line)
] + [line for line in events.splitlines() if event.search(line)]
if bad:
    print('Error de ejecución/ANR de la aplicación:')
    print('\n'.join(bad))
    sys.exit(1)
print('Procesos de la app verificados: ' + ', '.join(sorted(pids)))
print('Sin crash ni ANR atribuible a la app en los logs monitorizados.')
PY
echo 'PASÓ: versión previa instalada y reemplazada -r, identidad/datos sandbox conservados, proceso real vivo.'
echo 'Nota: datos reales no utilizados; el marcador de archivo solo se comprueba cuando run-as está habilitado.'
