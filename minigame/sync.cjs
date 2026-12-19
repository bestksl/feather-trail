'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const web=path.resolve(__dirname,'../web'),dist=path.resolve(__dirname,'../dist/wechat');
const receipt=dist+'-sync.json';
const read=name=>fs.readFileSync(name,'utf8');
const hash=data=>createHash('sha256').update(data).digest('hex');
function digest(dir,roots=['.'],ignore=[]){
  const records=[];
  function walk(name){
    if(ignore.includes(name))return;
    const file=path.join(dir,name),stat=fs.lstatSync(file);
    if(stat.isDirectory()){
      for(const part of fs.readdirSync(file).sort())walk(path.posix.join(name,part));
    }else if(stat.isFile())records.push([name,hash(fs.readFileSync(file))]);
    else throw Error('不支持的文件 '+name);
  }
  roots.forEach(walk);
  return hash(JSON.stringify(records));
}
function hooks(html){
  const list=(tag,attr)=>Array.from(html.matchAll(new RegExp('<'+tag+'\\b[^>]*?\\s'+attr+'\\s*=\\s*["\']([^"\']+)["\']','gi')),m=>m[1].split(/[?#]/)[0]);
  return {scripts:list('script','src'),buttons:list('button','id').sort()};
}
function changes(expected,current){
  return [...new Set([...Object.keys(expected),...Object.keys(current)])]
    .filter(k=>JSON.stringify(expected[k])!==JSON.stringify(current[k]));
}
function checkContract(){
  const spec=JSON.parse(read(path.join(__dirname,'web-contract.json')));
  const current=hooks(read(path.join(web,'index.html')));
  const flags=changes({scripts:spec.scripts,buttons:spec.buttons},current);
  // Modules projected in part or translated to Canvas need explicit review
  // even if the page still exposes exactly the same controls.
  for(const [file,expected] of Object.entries(spec.review)){
    if(hash(fs.readFileSync(path.join(web,file)))!==expected)flags.push(file);
  }
  if(flags.length)throw Error('请先核对网页接口及微信适配，再更新 web-contract.json / '+flags.join(', '));
}
function inspect(){
  checkContract();
  return {
    version:JSON.parse(read(path.join(__dirname,'package.json'))).version,
    web:digest(web),
    adapter:digest(__dirname,['build.cjs','package.json','src','sync.cjs','web-contract.json','finder.cjs'])
  };
}
function snapshot(){
  return {...inspect(),bundle:digest(dist,['.'],['project.private.config.json'])};
}
function assertSame(a,b){
  const different=changes(a,b);
  if(different.length)throw Error('源码或微信包已变化，需重新构建并测试 / '+different.join(', '));
}
function record(start){
  const now=snapshot();
  const {bundle,...end}=now;
  assertSame(start,end);
  fs.writeFileSync(receipt,JSON.stringify(now,null,2)+'\n');
}
function verify(){
  if(!fs.existsSync(receipt))throw Error('缺少构建记录，请先构建小游戏');
  const now=snapshot();
  assertSame(JSON.parse(read(receipt)),now);
  console.log('微信包检查通过',now.version,'web',now.web.slice(0,12),'bundle',now.bundle.slice(0,12));
  return now;
}
module.exports={inspect,record,verify,hooks,digest,hash,assertSame};
if(require.main===module)verify();
