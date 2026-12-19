'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const sync=require('./sync.cjs');
const pathOK=path.resolve(__dirname,'../dist/wechat-tested.json');
function snapshot(){
  return {...sync.verify(),tests:sync.digest(__dirname,['mobile.cjs','test'])};
}
function requireTested(){
  if(!fs.existsSync(pathOK))throw Error('未完成手机回归，请运行 npm --prefix minigame run test:mobile');
  sync.assertSame(JSON.parse(fs.readFileSync(pathOK,'utf8')),snapshot());
}
if(require.main===module){
  const initial=snapshot();
  fs.rmSync(pathOK,{force:true});
  const node=(...args)=>execFileSync(process.execPath,args,{cwd:__dirname,stdio:'inherit'});
  node('--test',...fs.readdirSync(path.join(__dirname,'test')).filter(f=>f.endsWith('.test.cjs')).sort().map(f=>'test/'+f));
  for(const mode of ['maps','parity','play','controls','recovery','ambience']){
    console.log('Mobile regression / '+mode);
    node('../tests/isolated.cjs','test/play.cjs','--'+mode);
  }
  sync.assertSame(initial,snapshot());
  fs.writeFileSync(pathOK,JSON.stringify(initial,null,2)+'\n');
}
module.exports={requireTested};
