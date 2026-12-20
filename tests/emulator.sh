#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
system="system-images;android-35;google_apis;x86_64"
sdkmanager "emulator" "platform-tools" "$system" >/dev/null
echo no | avdmanager create avd --name paper --package "$system" --device pixel_5
adb start-server
accel=off
if test -w /dev/kvm; then accel=on; fi
echo "Hardware acceleration: $accel"
emulator @paper -accel "$accel" -no-window -no-snapshot -no-audio -no-boot-anim \
  -gpu swiftshader_indirect -camera-back none -camera-front none -memory 2048 \
  > "$RUNNER_TEMP/emulator.log" 2>&1 &
pid=$!
trap 'adb emu kill || true' EXIT
for i in {1..120}; do
  kill -0 "$pid" || { tail -60 "$RUNNER_TEMP/emulator.log"; exit 1; }
  if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then break; fi
  sleep 3
done
adb shell wm size 900x1600
adb shell wm density 360
adb shell input keyevent 82
adb shell svc wifi disable
adb shell svc data disable
adb install dist/TXT-Splitter.apk
adb shell am start -W -n io.github.tbhwl.txtsplitter/.MainActivity
if ! python tests/android_smoke.py; then
  adb logcat -d -s AndroidRuntime:E chromium:E | tail -45
  tail -15 "$RUNNER_TEMP/emulator.log"
  exit 1
fi
