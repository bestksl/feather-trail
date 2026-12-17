// Stage the same self-contained game in Electron resources and Android assets.
// Include only runtime files referenced by the entry page and its asset index.
import {copyFileSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../',import.meta.url));
const web=join(root,'web'),out=join(root,'dist/game');
const read=name=>readFileSync(join(web,name),'utf8');
const index=read('index.html');
const manifest=JSON.parse(read('files.js').match(/window\.XY_FILES=(.*);/)[1]);
const clips=JSON.parse(readFileSync(join(root,'art/recordings.json'),'utf8'));
const audio=new Map(clips.map(clip=>['call'+clip.id+'.m4a',clip]));
const entry=[...index.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map(match=>match[1]);
assert.deepEqual(entry.filter(file=>file.endsWith('.js')&&!['files.js','start.js'].includes(file)),manifest.js,
  'Script list has changed. Run npm ci and npm run build.');
assert.match(index,/<html lang="zh-CN">/);
assert.match(read('live.js'),/hasAttribute\('data-offline'\)/);
const assets=readdirSync(join(web,'assets')).filter(f=>/\.(m4a|webp|gs)$/.test(f)).sort();
assert.deepEqual(assets,Object.keys(manifest.rev).sort(),'Asset list changed. Regenerate web/files.js.');
assert.equal(assets.filter(n=>n.endsWith('.m4a')).length,audio.size);
rmSync(out,{recursive:true,force:true});
mkdirSync(join(out,'assets'),{recursive:true});
mkdirSync(join(out,'credits/art'),{recursive:true});
for(const name of entry){
  assert.match(name,/^[\w-]+\.(js|css)$/);
  copyFileSync(join(web,name),join(out,name));
}
for(const name of assets){
  const data=readFileSync(join(web,'assets',name));
  const digest=createHash('sha256').update(data).digest('hex');
  assert.equal(data.length,manifest.sizes[name],name);
  assert.equal(digest.slice(0,12),manifest.rev[name],name);
  if(name.endsWith('.m4a')){
    const clip=audio.get(name);
    assert.ok(clip?.author&&clip.licenseUrl&&clip.url,'Missing credit for '+name);
    assert.equal(digest,clip.sha256,name);
  }
  writeFileSync(join(out,'assets',name),data);
}
for(const file of ['LICENSE','SOURCES.md','art/recordings.json']){
  copyFileSync(join(root,file),join(out,'credits',file));
}
writeFileSync(join(out,'index.html'),index.replace('<html lang="zh-CN">','<html lang="zh-CN" data-offline>'));
console.log('Staged '+entry.length+' scripts/styles and '+assets.length+' assets, including '+audio.size+' credited recordings.');
