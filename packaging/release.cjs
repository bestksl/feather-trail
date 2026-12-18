// Git tags include "v". App versions and download names do not.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function resolveVersion({GITHUB_REF_TYPE, GITHUB_REF_NAME, GITHUB_REF, BETA, ANDROID_RUN}, fallback) {
  if (BETA) {
    assert.equal(GITHUB_REF, 'refs/heads/main', 'Draft previews are built from main');
    assert.match(BETA, /^[1-9]\d{0,5}$/);
  }
  if (ANDROID_RUN) {
    assert.ok(BETA, 'Only preview builds may reuse a test APK');
    assert.match(ANDROID_RUN, /^\d+$/);
  }
  const tag = GITHUB_REF_TYPE === 'tag' ? GITHUB_REF_NAME : 'v' + fallback + (BETA ? '-beta.' + BETA : '');
  assert.match(tag, /^v(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})(?:-beta\.[1-9]\d{0,5})?$/);
  const version = tag.slice(1);
  const base = version.split('-')[0];
  const code = 1 + base.split('.').reduce((acc, n) => acc * 1000 + Number(n), 0);
  return {version, code, prerelease: base !== version};
}

function downloads(version) {
  const prefix = 'feather-trail_' + version + '_';
  return {
    windows: prefix + 'windows_x64.exe',
    apple: prefix + 'macos_arm64.dmg',
    intel: prefix + 'macos_x64.dmg',
    android: prefix + 'android_universal.apk',
    web: prefix + 'web_offline.zip'
  };
}

function releaseNotes({APP_VERSION, GITHUB_REPOSITORY, GITHUB_RUN_ID, APK_VARIANT}) {
  const files = downloads(APP_VERSION);
  const repo = 'https://github.com/' + GITHUB_REPOSITORY;
  const tag = 'v' + APP_VERSION;
  const source = repo + '/blob/' + tag;
  const url = repo + '/releases/download/' + tag + '/';
  const signature = APK_VARIANT === 'Release' ? '正式签名' : '临时测试签名';
  return `**[在线游玩](https://180.184.86.243:8443/)** · [试玩 3D 高斯泼溅步道](https://180.184.86.243:8443/?map=woods) · [操作指南](${source}/docs/guide.md)

《旷野之翼》（Wings of the Wild）是一款以合肥为背景的第一人称 3D 生态摄影游戏。在大蜀山循声找鸟，换上微距镜头拍下昆虫的复眼，或乘船去姥山岛，把湖光山色收入镜中。

## 离线下载 · ${tag}

五个版本均可单人探索、与 AI 队友参加鸟赛。和朋友联机请用[在线版](https://180.184.86.243:8443/)，同一房间最多 8 人。

| 平台 | 下载 | 使用方式 |
| --- | --- | --- |
| Windows x64 | [EXE 安装程序](${url}${files.windows}) | 键盘和鼠标 |
| Mac · Apple 芯片 | [ARM64 DMG](${url}${files.apple}) | 键盘和鼠标 |
| Mac · Intel | [x64 DMG](${url}${files.intel}) | 键盘和鼠标 |
| Android 8.0 及以上 | [通用 APK](${url}${files.android}) | 横屏触控，${signature} |
| Web 离线版 | [ZIP 压缩包](${url}${files.web}) | 解压后用支持 WebGL 的浏览器打开 \`index.html\` |

**电脑**　用 WASD 行走，按住右键或 F 举镜，滚轮变焦，左键或空格拍摄。

**手机**　用左侧摇杆走动，右手滑动转向。点「举镜」进入取景器，等对焦框变绿后点快门。

## 游戏内实拍

| 大蜀山 · 200 mm 环境照 | 同一机位 · 600 mm 特写 |
| --- | --- |
| ![林间的仙八色鸫](${source}/docs/screenshots/pitta-200mm.jpg?raw=true) | ![仙八色鸫的眼纹和翼斑](${source}/docs/screenshots/pitta-600mm.jpg?raw=true) |

[浏览更多游戏截图](${source}/docs/screenshots/README.md)

## 安装与存档

- macOS 版使用临时签名，未经 Apple 公证。Windows 版没有发行商签名，系统可能提示来源未验证。
- Android 版使用${signature}。测试包可能无法覆盖安装。更换版本、移动离线页面或卸载前，先在「我的图鉴 → 备份与恢复」导出完整备份。
- 原创代码采用 MIT 许可。部分录音仅限非商业使用，详见[素材来源与许可](${source}/SOURCES.md)和[录音清单](${source}/art/recordings.json)。

[下载 SHA-256 校验清单](${url}SHA256SUMS.txt) · [安装与校验方法](${source}/packaging/README.md) · [构建记录](${repo}/actions/runs/${GITHUB_RUN_ID})
`;
}

module.exports = {resolveVersion, downloads, releaseNotes};
if (require.main === module) {
  if (process.argv[2] === 'version') {
    const info = resolveVersion(process.env, require('../package.json').version);
    for (const [key, value] of Object.entries(info)) fs.appendFileSync(process.env.GITHUB_OUTPUT, key + '=' + value + '\n');
  } else if (process.argv[2] === 'verify') {
    const files = Object.values(downloads(process.env.APP_VERSION)).sort();
    assert.deepEqual(fs.readdirSync('out').sort(), files);
    for (const name of files) {
      const file = fs.lstatSync(path.join('out', name));
      assert.ok(file.isFile() && file.size > 0, name);
    }
    fs.writeFileSync('notes.md', releaseNotes(process.env));
  } else throw Error('Expected version or verify');
}
