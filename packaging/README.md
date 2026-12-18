# 旷野之翼 · Wings of the Wild · 离线下载与构建

[下载 v0.1.0-beta.1](https://github.com/light-witness-lab/feather-trail/releases/tag/v0.1.0-beta.1)　·　[全部版本](https://github.com/light-witness-lab/feather-trail/releases)　·　[在线联机](https://180.184.86.243:8443/)

**v0.1.0-beta.1** 发布时的游戏名是《寻羽》（Feather Trail）。这版的五个离线包都内置五张地图、六个场景、鸟类图鉴、野外录音与 AI 鸟赛。想和朋友联机，请打开[在线版](https://180.184.86.243:8443/)并点「真人组队」。

从当前源码构建的游戏使用新名称《旷野之翼》（Wings of the Wild）。Mac 和 Windows 版沿用旧版的本地存档目录。请先退出旧版，再启动新版。

**Mac 和 Windows** 使用键鼠，缩小窗口也会保留桌面操作。按 WASD 行走，按住鼠标右键或 F 举镜，用滚轮变焦，按左键或空格拍摄。**Android** 使用触控，横握手机，左手推摇杆，右手滑动取景，轻点「举镜」和快门。

## 选择下载文件

在同一版 Release 的 **Assets** 中，按设备选择一个文件即可。版本标签带 `v`，文件名中的版本号省略 `v`，例如 `feather-trail_0.1.0-beta.1_windows_x64.exe`。

| 设备 | 文件名后缀 | 使用方式 |
| --- | --- | --- |
| Windows x64 | `_windows_x64.exe` | 运行安装程序，选择安装位置。 |
| Mac（Apple 芯片） | `_macos_arm64.dmg` | 打开磁盘映像，把游戏拖进「应用程序」。 |
| Mac（Intel 处理器） | `_macos_x64.dmg` | 安装方式相同。可在「关于本机」中确认芯片或处理器型号。 |
| Android 8.0 及以上 | `_android_universal.apk` | 安装 APK，横握手机游玩。需要支持 WebGL 的系统 WebView 和 OpenGL ES 3.0。 |
| Web 离线版 | `_web_offline.zip` | 解压后，用支持 WebGL 的浏览器打开 `index.html`。无需安装应用或启动服务器。 |

macOS 构建使用临时签名，未经 Apple Developer ID 签名或公证。Windows 构建没有发行商签名。系统可能提示来源未验证或阻止运行。当前 Android 测试版使用临时测试签名。

同一版 Release 的 `SHA256SUMS.txt` 列出五个文件的校验值。核对下载的原文件时，macOS 可运行 `shasum -a 256 文件名`，Windows PowerShell 可运行 `Get-FileHash 文件名 -Algorithm SHA256`。Web 离线版请校验 ZIP。

**先备份，再换版本。** 在线版、Web 离线版、桌面端、Android 测试版和正式版各自保存进度。在「我的图鉴 → 备份与恢复」导出完整备份，再到新版本里选择「从本地文件恢复」。Android 测试签名可能随构建而变化，导致无法覆盖安装。请在卸载旧版前把备份保存到应用外。

## 在 GitHub 上打包

打开 [Build installers](https://github.com/light-witness-lab/feather-trail/actions/workflows/release.yml)，点击 **Run workflow**。手动构建以根目录 `package.json` 中的版本号为基础，也可以通过推送标签触发构建。

| 用途 | 触发方式 | 结果 |
| --- | --- | --- |
| 内部测试 | 选择分支，保留默认设置 | 仅生成构建产物 |
| 公开测试 | 选择 `main`，在 `beta` 填正整数，或推送 `vX.Y.Z-beta.N` 标签 | 预发布草稿。例如基础版本为 `0.1.0`、`beta` 为 `1` 时，标签为 `v0.1.0-beta.1` |
| 正式发版 | 推送 `vX.Y.Z` 标签 | 正式版草稿 |

若只改了桌面端，可在手动创建预发布草稿时将 `android_run` 设为同一基础版本此前成功的 `main` 手动构建编号，沿用已验签的 APK 和原测试签名。原构建的校验文件和 APK 必须仍在保留期内。流水线会逐一比对 APK 内置文件与本次构建的游戏资源。

Apple 芯片构建机长时间排队时，可在手动运行时勾选 `intel_fallback`。流水线会改用 Intel Mac 交叉构建 Apple 芯片版，分别核对两个 DMG 的架构和签名。此时启动测试在 Intel Mac 上执行，发布前仍建议在 Apple 芯片的 Mac 上验证游戏。

流水线核对素材、录音署名和游戏资源。三台桌面构建机分别测试游戏启动、录音、存档与导出。部分 Intel Mac 虚拟机缺少 WebGL，此时只测试地图选择界面与文件读写，并标出未验证 3D 渲染的警告。Android 构建机验证 APK 签名及内置文件。

在运行结果的 **Artifacts** 中下载五个 `package-*` 产物和 `checksums`，解压后核对校验值。这些产物和发布说明 `release-notes` 保留 14 天。用于构建的 `game-resources` 保留两天。发布流程会在全部检查通过后将四个安装包、一个 Web 离线 ZIP 和 `SHA256SUMS.txt` 附到同一份 [Release 草稿](https://github.com/light-witness-lab/feather-trail/releases)。确认签名状态、安装体验和素材许可后再公开发布。

同一标签已有 Release 时，重新构建会保留现有下载文件，新的产物可在构建记录中下载。

版本标签的 `X`、`Y`、`Z` 均为 0 到 999 的整数。测试版编号 `N` 取 1 到 999999。各段均不能带前导零。Android `versionCode` 为 `1 + X × 1000000 + Y × 1000 + Z`，同一基础版本的测试包共用该值。

### Android 签名

所有 APK 文件名均以 `_android_universal.apk` 结尾。签名状态可在 Release 说明和构建摘要中查看。

手动构建、测试版标签和未配置发布密钥的正式版标签均产出「旷野之翼测试版」，包名为 `lab.lightwitness.feathertrail.debug`。在仓库 Actions Secrets 中配置以下四项后，推送正式版标签 `vX.Y.Z` 时会生成正式签名包，包名为 `lab.lightwitness.feathertrail`。

| Secret | 内容 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | 发布密钥库文件的 Base64 编码 |
| `ANDROID_KEYSTORE_PASSWORD` | 密钥库密码 |
| `ANDROID_KEY_ALIAS` | 私钥别名 |
| `ANDROID_KEY_PASSWORD` | 私钥密码 |

请保留同一份发布密钥库的安全备份，避免后续版本无法覆盖升级。不要将密钥库、编码文本或密码提交到 Git。配置了密钥库但签名失败时，流程会停止。

## 在本地构建

使用 Node.js 24。若更新了鸟类素材或脚本清单，请先执行 `npm ci` 和 `npm run build` 更新 `web/files.js`。

### Web 离线版

打包需要 `python3` 命令和 Python 标准库。在仓库根目录运行 `npm run package:web` 即可在 `dist/` 中生成 ZIP。默认版本号来自 `package.json`。指定测试版本时，在 `APP_VERSION` 中填写不带 `v` 的版本号。

```sh
APP_VERSION=0.1.0-beta.1 npm run package:web
```

### 桌面版与 Android

桌面版采用 Electron，Android 使用系统 WebView。在仓库根目录运行以下命令，生成共享资源目录 `dist/game/`。

```sh
npm test
npm run build:app
```

在目标桌面系统上安装依赖并验证游戏。每台机器只需运行对应平台的一条打包命令。产物位于 `dist/desktop/`。

```sh
cd packaging/desktop
npm ci
npm run smoke
npm run dist -- --mac --arm64
npm run dist -- --mac --x64
npm run dist -- --win --x64
```

Android 使用 JDK 17、Gradle 8.9、Android SDK 35 和 Build Tools 35.0.0。在仓库根目录运行以下命令。输出位于 `packaging/android/app/build/outputs/apk/debug/`。

```sh
gradle --no-daemon -p packaging/android :app:assembleDebug
```

应用图标复用游戏里的金色飞鸟。更新标志后，在根目录安装开发依赖并执行 `node packaging/icons/build.mjs`。各安装包附带原创代码的 [MIT 许可](../LICENSE)、[素材来源](../SOURCES.md)和[录音清单](../art/recordings.json)。其中 99 段录音含非商业使用条款。
