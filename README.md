<p align="center"><img src="docs/paper.svg" width="190" alt="小纸片与剪刀"></p>

# 纸片工坊 · TXT 分割与合并

把长篇 TXT 分成几份，或把选中的文件按顺序拼回去。打开即可用《月亮邮局》试手，拖动滑块观察分界，点彩色纸片读开头和结尾。导入自己的文件后，示例会自动退出。

**[下载安卓 APK](https://github.com/tbhwl/TXT-file-splitter/releases/download/v3.0-preview/TXT-Splitter.apk)**　·　**[下载电脑离线版](https://github.com/tbhwl/TXT-file-splitter/releases/download/v3.0-preview/TXT-Splitter.html)**　·　[界面截图](https://github.com/tbhwl/TXT-file-splitter/releases/download/v3.0-preview/UI-previews.zip)　·　[经典版说明](CLASSIC.md)

当前公开版本为 [v3.0-preview](https://github.com/tbhwl/TXT-file-splitter/releases/tag/v3.0-preview)。安卓和电脑版均可单独下载，无需解压。文件校验值见 [SHA256SUMS.txt](https://github.com/tbhwl/TXT-file-splitter/releases/download/v3.0-preview/SHA256SUMS.txt)。

| 使用场景 | 如何打开 |
| --- | --- |
| 安卓手机 | 安装下载好的 `TXT-Splitter.apk`。最低 Android 8.0，请使用更新过的 Android System WebView。 |
| Windows、macOS、Linux | 用现代浏览器打开下载好的 `TXT-Splitter.html`。不需要 Python 或服务器。 |
| 下载了整个仓库 | 双击 `web/index.html` 或 Windows 下的 `启动工具.bat`。保留 web 目录中的 JS 和 CSS。 |
| 使用经典版 | 直接运行根目录的 `TXT分割工具.exe`，或装好 Python 后双击 `启动经典版.bat`。 |

本次预览版已在 [Android 15 模拟器](https://github.com/tbhwl/TXT-file-splitter/actions/runs/50590308112) 验证断网启动、模式切换、分片预览及打开系统保存窗口。测试在另存为时取消，未验证具体设备的存储提供程序。APK 的 SHA-256 为 `9935bea05b2245e70245a1c1d5979ac4c31c8a933b9df768acef5c769ad5efca`。

## 分割和还原

1. 选择一个或多个 TXT，或粘贴文本。电脑上也可直接拖入文件。
2. 拖动滑块，或输入 1 到 500 的份数。默认优先在章节标题、分隔线或空行附近下刀。关闭「智能断点」可严格均分。只有一行的文件只会生成一份。
3. 点文件列表中的名称切换预览对象。色块对应原文行号范围。点分片名看内容，点右侧图标单独保存，底部按钮将所有文件打包。可用 `{name}`、`{n}`、`{total}` 设置名称。
4. 还原时先解压，选择同一篇文章的分片，切到「合并」，按分片序号排序，检查顺序。选择「直接拼接」和「保持原样」，关闭空行整理。合并时也可以插入来源标记、统一换行符或手动调整顺序。

## 文件与隐私

- 内容只在本机处理。安卓使用系统文件选择器和另存为窗口，不申请网络或全盘存储权限。仅记住主题、份数、智能断点开关。退出前请保存结果。
- 支持自动识别 UTF-8、带 BOM 的 UTF-16、GB18030 和 Big5。自动判断有局限，请检查预览。输出统一为 UTF-8，原始编码、BOM 不会随合并恢复。
- 一次最多 50 个非空 TXT，合计 20 MiB、100 万行，最多导出 2,000 份。ZIP 使用存储模式，附带 UTF-8 的 `split_report.csv`，包含原文行号、输出字节数和 CRC32。
- 要扫描文件夹、输出 GB18030、写入后读回做 SHA256 校验，或处理更大的文件，请使用[经典版](CLASSIC.md)。

## 构建与测试

网页资源同时用于桌面浏览器和安卓应用。无需第三方前端运行库。

```sh
# Node.js 22 和 Python 3
node --test tests/core.test.js
python tests/portable.py
# Linux，安装 Playwright 和 Chrome 后可跑三种宽度的交互测试
npm install --no-save --ignore-scripts playwright@1.56.1
CHROME_BIN="$(which google-chrome)" node tests/browser.cjs
# Linux，JDK 17、Android SDK Platform 35、Build Tools 35.0.0、zip 和 openssl
export ANDROID_HOME="$HOME/Android/Sdk"
bash android/build.sh
```

安卓产物在 `dist/TXT-Splitter.apk`。自动构建使用一次性预览签名，重新构建的包可能需要卸载旧版后安装。长期分发前，请在本机设置 `APK_KEYSTORE`、`APK_ALIAS` 和 `APK_PASSWORD` 使用自己的固定签名，密钥库与密钥口令需一致。请不要提交私钥或密码。

[构建流程](.github/workflows/check.yml) 会执行分割/合并测试、浏览器交互测试和 APK 签名检查。手动触发或提交消息带有 `[emulator]` 时，还会在 Android 15 模拟器里安装并离线启动应用。

[MIT 许可](LICENSE)
