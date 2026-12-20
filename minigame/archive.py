"""Make a local Developer Tools handoff from an already-tested build."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
project = root / 'dist' / 'wechat'
output = root / 'dist' / 'feather-trail_wechat_dev.zip'
config = json.loads((project / 'project.config.json').read_text(encoding='utf-8'))
if config.get('compileType') != 'game' or config.get('projectname') != 'feather-trail':
    raise SystemExit('Unexpected project. Build the minigame first.')

# Include only generated entry points and assets. Omit IDE history and private settings.
data = (project / 'data.js').read_text(encoding='utf-8').strip()
assets = json.loads(data.split('module.exports=', 1)[1].rstrip(';'))['files']
groups = json.loads((project / 'game.json').read_text(encoding='utf-8'))['subpackages']
paths = {'game.js', 'game.json', 'project.config.json', 'field.js', 'data.js',
         'three.js', 'assets.js', 'base64.js', 'room.js', 'storage.js', 'cloud.js', 'cloudsave.js'}
paths.update(group['root']+'game.js' for group in groups)
paths.update(assets.values())
temp = output.with_suffix('.zip.tmp')
with ZipFile(temp, 'w', compression=ZIP_DEFLATED) as archive:
    for name in sorted(paths):
        file = (project / name).resolve()
        if project not in file.parents or file.suffix not in {'.js', '.json', '.png', '.jpg', '.m4a', '.bin'}:
            raise ValueError(name)
        archive.write(file, 'wechat/' + name)
    for name in ('LICENSE', 'SOURCES.md', 'minigame/README.md'):
        archive.write(root / name, name)
with ZipFile(temp) as archive:
    error = archive.testzip()
    if error:
        raise ValueError(error)
temp.replace(output)
print(output.name, output.stat().st_size, 'bytes')
