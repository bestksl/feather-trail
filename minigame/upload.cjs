'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {requireTested}=require('./mobile.cjs');
const git=(...args)=>execFileSync('git',args,{cwd:path.resolve(__dirname,'..'),encoding:'utf8',timeout:20000}).trim();
const {WX_APPID,WX_UPLOAD_VERSION,WX_UPLOAD_DESC}=process.env;
const root=path.resolve(__dirname,'../dist/wechat');
const {appid,compileType}=require(path.join(root,'project.config.json'));
const {version}=require('./package.json');
if(compileType!=='game'||!/^wx[a-f0-9]{16}$/.test(appid)||appid!==WX_APPID||version!==WX_UPLOAD_VERSION||!WX_UPLOAD_DESC)throw Error('Unexpected project config');
const key=process.env.WX_UPLOAD_KEY||path.join(os.homedir(),'Downloads','private.'+appid+'.key');
if(!fs.lstatSync(key).isFile())throw Error('Missing local upload key');
for(const name of fs.readdirSync(root,{recursive:true})){
  const item=fs.lstatSync(path.join(root,name));
  if(item.isSymbolicLink()||(!item.isDirectory()&&!/\.(js|json|png|jpg|m4a|bin)$/.test(name)))throw Error('Unexpected upload file');
}
const ci=require(require.resolve('miniprogram-ci',{paths:[__dirname,path.resolve(__dirname,'../work/wechat-ci')]}));
requireTested();
function mainRevision(){
  // Both transports must return the upstream SHA. Never substitute a local tracking ref.
  if(git('remote','get-url','origin')==='https://github.com/light-witness-lab/feather-trail.git'){
    try{
      const hash=execFileSync('curl',['-qfsS','--max-time','12','-H','Cache-Control: no-cache',
        '-H','Accept: application/vnd.github.sha','https://api.github.com/repos/light-witness-lab/feather-trail/commits/main'],
        {encoding:'utf8',timeout:15000}).trim();
      if(/^[a-f0-9]{40}$/.test(hash))return hash;
    }catch{/* Try the git endpoint when anonymous API quota runs out. */}
  }
  return git('ls-remote','--exit-code','origin','refs/heads/main').split(/\s/)[0];
}
const upstream=mainRevision();
if(!/^[0-9a-f]{40}$/.test(upstream)||git('status','--porcelain','--','web')||git('diff','--name-only',upstream,'--','web'))throw Error('网页源码与 GitHub main 有差异，请同步后构建并测试');
console.log('Verified web baseline',upstream.slice(0,12));
requireTested();
const clean=text=>String(text).replace(/-----BEGIN[^]*?-----END[^]*?-----/g,'[hidden]').replace(/(token|signature|secret|privateKey|authorization)\s*[:=]\s*[^\s,&]*/ig,'[hidden]').replace(/[A-Za-z0-9+/=_-]{64,}/g,'[redacted]').slice(0,800);
(async()=>{
  const project=new ci.Project({appid,type:'miniGame',projectPath:root,privateKeyPath:key,ignores:['node_modules/**/*','project.private.config.json']});
  const seen=new Set();
  console.log('Starting WeChat miniGame upload',version);
  const result=await ci.upload({
    project,version,robot:1,
    desc:WX_UPLOAD_DESC,
    setting:{useProjectConfig:true},
    onProgressUpdate:t=>{
      const label=t?.message||t?._msg||'';
      if(label&&!seen.has(label)&&seen.size<15){seen.add(label);console.log('progress',clean(label).slice(0,110))}
    }
  });
  console.log('UPLOAD_OK',version,'robot 1',JSON.stringify(result?.subPackageInfo||[]).slice(0,1400));
  process.exit(0);
})().catch(e=>{console.error('UPLOAD_ERROR',clean(e?.code||''),clean(e?.message||e?.errMsg||e));process.exit(1)});
