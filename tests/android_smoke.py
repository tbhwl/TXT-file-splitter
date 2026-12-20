"""Smoke-test the installed app through Android's accessibility tree."""
from subprocess import check_output
import re
import time
from xml.etree import ElementTree as ET

def adb(*args):
    return check_output(["adb", *args], timeout=30).decode("utf-8", errors="replace")

def press(node):
    x,y,r,b = map(int,re.findall(r"\d+",node.get("bounds")))
    adb("shell","input","tap",str((x+r)//2),str((y+b)//2))

def wait_node(label):
    deadline = time.monotonic()+60
    seen = []
    while time.monotonic() < deadline:
        time.sleep(1)
        if "dumped" not in adb("shell", "uiautomator", "dump", "/sdcard/preview.xml").lower():
            continue
        raw = adb("exec-out", "cat", "/sdcard/preview.xml")
        if "<hierarchy" not in raw:
            continue
        seen = []
        tree = ET.fromstring(raw)
        if "Pixel Launcher" in raw and "responding" in raw:
            wait = tree.find(".//node[@text='Wait']")
            if wait is not None:
                print("Waiting for the emulator launcher")
                press(wait)
                time.sleep(3)
                continue
        for n in tree.iter("node"):
            value = (n.get("text","")+" "+n.get("content-desc","")).strip()
            if value:
                seen.append(value)
            exact = label in (n.get("text","").strip(), n.get("content-desc","").strip())
            if exact or (label == "分割并保存" and value.startswith(label)):
                print("Visible:", label, n.get("bounds"))
                return n
    raise AssertionError((label, seen[:65]))

def tap(label):
    press(wait_node(label))

tap("粘贴文字")
wait_node("添加到工坊")
tap("关闭")
time.sleep(1)
tap("合并")
wait_node("合并设置")
tap("分割")
wait_node("分割设置")
for _ in range(2):
    adb("shell","input","swipe","400","1250","400","400","450")
    time.sleep(.6)
tap("月亮邮局_1.txt · 6 行")
wait_node("保存 TXT")
tap("关闭")
tap("分割并保存")
time.sleep(2)
# The document picker belongs to Android. Cancel instead of writing to a shared folder.
focus = adb("shell","dumpsys","window","windows")
assert "documentsui" in focus.lower(), "Android document picker did not appear"
adb("shell","input","keyevent","4")
print("Offline app opened, dialog and modes switched, Android export picker started.")
