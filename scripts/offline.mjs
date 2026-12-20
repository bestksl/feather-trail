// Build a file://-safe standalone page without external dependencies.
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const read=f=>readFileSync(new URL('../web/'+f,import.meta.url),'utf8');
const assets={};
for (const path of readdirSync(new URL('../web/assets/',import.meta.url)).sort()){
  if(path.endsWith('.m4a')){
    assets[path.slice(0,-4)]='data:audio/mp4;base64,'+readFileSync(new URL('../web/assets/'+path,import.meta.url)).toString('base64');
    continue;
  }
  if(!path.endsWith('.webp')||/^flight\d+\.webp$/.test(path))continue;
  assets[path.slice(0,-5)]='data:image/webp;base64,'+readFileSync(new URL('../web/assets/'+path,import.meta.url)).toString('base64');
}
const data=Buffer.concat(['grove','grove2','grove3'].map(key=>
  readFileSync(new URL('../web/assets/'+key+'.gs',import.meta.url)))).toString('base64');
const doc=read('index.html')
  .replace('<html lang="zh-CN">','<html lang="zh-CN" data-offline>')
  .replace(/<script src="start\.js"><\/script>/g,'')
  .replace('<span id="loadStage">正在加载高斯林景</span>', '<span id="loadStage">正在准备林荫步道</span>')
  .replace('<strong id="loadPercent">0%</strong>', '')
  .replace(/<div class="loadBytes">.*<\/div>/,'')
  .replace(/<link rel="stylesheet" href="(kit|finder|account|driving|ferry|macro|macroalbum|touch|entrygates)\.css">/g,(_,file)=>'<style>'+read(file+'.css')+'</style>')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style><script>window.XUNYU_ASSETS='+JSON.stringify(assets)+';window.XY_GS="'+data+'";</script>')
  .replace(/<script src="(\w+.js)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>');
writeFileSync(process.argv[2] || fileURLToPath(new URL('../旷野之翼.html',import.meta.url)),doc);
