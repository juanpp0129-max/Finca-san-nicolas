#!/usr/bin/env bash
set -euo pipefail
mkdir -p android-evidence
pkg=com.fincasannicolas.avicola
adb install Finca_San_Nicolas_Android_1_46_9.apk
activity=$(adb shell cmd package resolve-activity --brief "$pkg" | tr -d '\r' | tail -1)
adb shell am start -W -n "$activity"
sleep 8
adb shell dumpsys package "$pkg" > android-evidence/base-package.txt
grep 'versionCode=202612055' android-evidence/base-package.txt
adb exec-out screencap -p > android-evidence/base.png
adb shell am force-stop "$pkg"
adb install -r candidato/Finca_San_Nicolas_Android_1_47_0.apk
adb shell dumpsys package "$pkg" > android-evidence/updated-package.txt
grep 'versionCode=202612056' android-evidence/updated-package.txt
old=$(grep -m1 'firstInstallTime=' android-evidence/base-package.txt | xargs)
new=$(grep -m1 'firstInstallTime=' android-evidence/updated-package.txt | xargs)
test -n "$old"; test "$old" = "$new"
adb logcat -c
adb shell am start -W -n "$activity"
sleep 8
adb shell pidof "$pkg"
adb shell dumpsys activity activities > android-evidence/activity.txt
grep -q "$pkg" android-evidence/activity.txt
adb exec-out screencap -p > android-evidence/updated.png
adb logcat -d -s AndroidRuntime:E > android-evidence/android-runtime.txt
! grep -q 'FATAL EXCEPTION' android-evidence/android-runtime.txt
echo 'Actualizacion instalada sin desinstalar; misma fecha de primera instalacion, proceso activo y sin excepcion fatal' | tee android-evidence/result.txt
