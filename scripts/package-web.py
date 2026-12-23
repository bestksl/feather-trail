"""Bundle the file:// entry point and its credits without npm dependencies."""
import json
import os
import re
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
default = json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
version = os.environ.get('APP_VERSION', default)
if not re.fullmatch(r'\d+\.\d+\.\d+(?:-beta\.[1-9]\d*)?', version, re.ASCII):
    raise SystemExit('Expected APP_VERSION like 0.1.0 or 0.1.0-beta.1')

output = root / 'dist' / f'feather-trail_{version}_web_offline.zip'
output.parent.mkdir(exist_ok=True)
instructions = f"""旷野之翼 · Wings of the Wild {version} · Web 离线版

解压后，用支持 WebGL 的浏览器打开 index.html。无需安装或联网。
可以独自拍鸟、拍虫，也可以和 AI 队友参加鸟赛。真人组队请使用在线版。

在首页选择观鸟地。首次进入默认使用高清，转动镜头卡顿时可在游戏设置中切换到流畅。
电脑用 WASD 走动，按住右键举镜，滚轮变焦，左键拍摄。手机横握，用左侧摇杆走动，点「举镜」取景。
点「器材」分别装备 A 长焦、B 微距。点「微距」和「长焦」或按 Z 一键切换。
首页点「微距拍虫」也能直接拍虫。点复眼对焦，绿框亮起后按快门。点「飞版」或按 T 等待起飞，按住快门或空格最多连拍三张。
存档保存在当前浏览器中。移动文件或更换浏览器前，请分别在「我的图鉴 → 备份与恢复」和「微距 → 相册 → 备份」导出观鸟和昆虫记录。

原创代码采用 MIT 许可，详见 LICENSE。第三方素材许可见 SOURCES.md。
录音署名及各自的许可见 art/recordings.json，部分录音仅限非商业使用。
项目主页 https://github.com/light-witness-lab/feather-trail
"""

with TemporaryDirectory(dir=str(output.parent)) as folder:
    page = Path(folder) / 'index.html'
    subprocess.run([os.environ.get('npm_node_execpath', 'node'), 'scripts/offline.mjs', str(page)],
                   cwd=str(root), check=True)
    html = page.read_bytes()
    if b'data-offline>' not in html or b'<script src=' in html or b'<link rel="stylesheet"' in html:
        raise SystemExit('The standalone page must be offline and self-contained')
    entries = {'index.html': html, 'README.txt': instructions.encode('utf-8')}
    for name in ('LICENSE', 'SOURCES.md', 'art/recordings.json'):
        entries[name] = (root / name).read_bytes()

    archive = Path(folder) / output.name
    with ZipFile(archive, 'w') as bundle:
        for name, data in entries.items():
            # Fixed dates, order and permissions keep host metadata out of releases.
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            bundle.writestr(entry, data, compress_type=ZIP_DEFLATED)
    with ZipFile(archive) as bundle:
        if bundle.testzip() is not None:
            raise SystemExit('The offline ZIP failed the integrity check')
    archive.replace(output)
print(f'Created dist/{output.name} ({output.stat().st_size} bytes)')
