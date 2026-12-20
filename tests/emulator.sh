#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
system="system-images;android-35;google_apis;x86_64"
export ANDROID_AVD_HOME="$RUNNER_TEMP/avd"
export ANDROID_USER_HOME="$RUNNER_TEMP/android-home"
mkdir -p "$ANDROID_AVD_HOME" "$ANDROID_USER_HOME"
sdkmanager "emulator" "platform-tools" "$system" >/dev/null
echo no | avdmanager create avd --name paper --package "$system" --device pixel_5 --path "$ANDROID_AVD_HOME/paper.avd"
emulator -list-avds | grep -x paper
adb start-server
accel=off
if [[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted && -c /dev/kvm && ! -w /dev/kvm ]]; then
  # Only the test user on this disposable VM needs hardware acceleration.
  if ! command -v setfacl >/dev/null; then sudo -n apt-get install -y acl; fi
  sudo -n setfacl -m "u:$USER:rw" /dev/kvm || echo "Using software emulation"
fi
if test -w /dev/kvm; then accel=on; fi
echo "Hardware acceleration: $accel"
"$ANDROID_HOME/emulator/emulator" -avd paper -accel "$accel" -no-window -no-snapshot -no-audio -no-boot-anim \
  -gpu swiftshader -camera-back none -camera-front none -memory 2048 \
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
sleep 12
adb shell svc wifi disable
adb shell svc data disable
adb install --no-incremental dist/TXT-Splitter.apk
adb shell am start -W -n io.github.tbhwl.txtsplitter/.MainActivity
if ! python tests/android_smoke.py; then
  adb logcat -d -s AndroidRuntime:E chromium:E | tail -45
  tail -15 "$RUNNER_TEMP/emulator.log"
  exit 1
fi
