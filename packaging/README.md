# 寻羽 · 离线安装包

[构建记录与测试包](https://github.com/light-witness-lab/feather-trail/actions/workflows/release.yml)　·　[已发布版本](https://github.com/light-witness-lab/feather-trail/releases)　·　[在线联机](https://180.184.86.243:8443/)

离线版内置五张地图、六个场景、鸟类图鉴、野外录音与 AI 鸟赛。Mac 和 Windows 使用 Electron，Android 使用系统 WebView，三端共用同一份游戏资源。真人房需要服务器，请从网页版进入。

**Mac 和 Windows** 使用键鼠，缩小窗口也会保留桌面操作。按 WASD 行走，按住鼠标右键或 F 举镜，用滚轮变焦，按左键或空格拍摄。**Android** 使用触控，横握手机，左手推摇杆，右手滑动取景，轻点「举镜」和快门。

## 选择安装包

| 设备 | 文件名后缀 | 安装方式 |
| --- | --- | --- |
| 搭载 Apple 芯片的 Mac | `mac-arm64.dmg` | 打开磁盘映像，把 Feather Trail 拖进「应用程序」。 |
| 搭载 Intel 处理器的 Mac | `mac-x64.dmg` | 在「关于本机」中确认处理器型号后选择。 |
| Windows x64 | `win-x64.exe` | 运行安装程序，选择安装位置。 |
| Android 8.0 及以上 | `android.apk` 或 `android-test.apk` | 需要支持 WebGL 的系统 WebView 和 OpenGL ES 3.0。横握手机游玩。 |

macOS 构建使用临时签名，未经 Apple Developer ID 签名或公证。Windows 构建没有发行商签名。系统可能提示来源未验证或阻止运行。请从本仓库下载并核对随包提供的 `SHA256SUMS.txt`。macOS 可使用 `shasum -a 256 文件名`，Windows PowerShell 可使用 `Get-FileHash 文件名 -Algorithm SHA256`。

**先备份，再换版本。** 网页版、桌面端、Android 测试版和正式版各自保存进度。在「我的图鉴 → 备份与恢复」导出完整备份，再到新版本里选择「从本地文件恢复」。Android 测试包由每次构建临时签名，可能无法覆盖安装。请在卸载旧版前把备份保存到应用外。

## 在 GitHub 上打包

1. 打开 [Build installers](https://github.com/light-witness-lab/feather-trail/actions/workflows/release.yml)，点击 **Run workflow**，选择分支后运行。手动构建使用根目录 `package.json` 的版本号，两个输入留空时只生成测试产物。
2. 游戏回归测试通过后，流水线核对素材大小、内容哈希和录音署名，生成一份共享资源。三台桌面构建机分别测试游戏启动、录音、存档与导出。部分 Intel Mac 虚拟机缺少 WebGL，此时只测试地图选择界面与文件读写，并标出未验证 3D 渲染的警告。Android 构建机验证 APK 签名及内置文件。
3. 在运行结果的 **Artifacts** 下载四个 `package-*` 压缩包和 `checksums`，解压后校验安装文件。产物保留 14 天。`game-resources` 仅用于构建，保留两天。
4. 准备公开测试时，在 `main` 分支运行并填入正整数 `beta`，例如 `1` 会为 0.1.0 创建 `0.1.0-beta.1` 预发布草稿。若只改了桌面端，可以在 `android_run` 填入此前成功的同版本手动构建编号，沿用原 APK 及其测试签名。原构建的校验文件、APK 与共享资源必须仍在保留期内。
5. 正式发版时，从审核过的提交推送形如 `v0.1.0` 的版本标签。两种流程均在全部检查通过后生成 [Release 草稿](https://github.com/light-witness-lab/feather-trail/releases)，附四个安装包和校验文件。确认签名状态、安装体验和素材许可后再公开发布。

正式版本标签格式为 `vX.Y.Z`，每段为 0 到 999 的整数，不能带前导零。标签决定正式版本号，Android versionCode 为 `1 + X × 1000000 + Y × 1000 + Z`。每次升级使用更大的版本号。

### Android 签名

手动构建固定产出「寻羽测试版」，包名为 `lab.lightwitness.feathertrail.debug`。标签构建在未配置密钥时也会生成带 `-test` 标识的测试包。正式签名包的包名为 `lab.lightwitness.feathertrail`。在仓库 Actions Secrets 中配置以下四项，即可在下一次标签构建时签名。

| Secret | 内容 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | 发布密钥库文件的 Base64 编码 |
| `ANDROID_KEYSTORE_PASSWORD` | 密钥库密码 |
| `ANDROID_KEY_ALIAS` | 私钥别名 |
| `ANDROID_KEY_PASSWORD` | 私钥密码 |

请保留同一份发布密钥库的安全备份，避免后续版本无法覆盖升级。不要将密钥库、编码文本或密码提交到 Git。配置了密钥库但签名失败时，流程会停止。

## 在本地构建

使用 Node.js 24。在仓库根目录运行以下命令，生成 `dist/game/`。若更新了鸟类素材或脚本清单，请先执行 `npm ci` 和 `npm run build` 更新 `web/files.js`。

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
