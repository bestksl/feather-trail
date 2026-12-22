'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../scripts/web-update.js','utf8');
const activity=source.slice(source.indexOf('(function playerActivity'));
function client(navigator={}){
  let now=0,seq=0;
  const listeners=new Map(),timers=new Map(),storage=new Map(),sent=[];
  const target={
    addEventListener(k,f){listeners.set(k,f)},
    removeEventListener(k){listeners.delete(k)}
  };
  const window={...target,FieldAccount:{enabled:true,user:null}};
  const document={...target,hidden:false,documentElement:{hasAttribute:()=>false},getElementById:()=>null};
  const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  vm.runInNewContext(activity,{window,document,localStorage,navigator,location:{protocol:'https:'},ready:true,
    setTimeout:(call,ms)=>{timers.set(++seq,{call,at:now+ms});return seq},clearTimeout:i=>timers.delete(i),
    AbortController,crypto:require('node:crypto').webcrypto,performance:{now:()=>now},
    fetch:async(path,opts)=>{sent.push({path,opts});throw Error('offline')}});
  const tick=ms=>{
    const until=now+ms;
    for(;;){
      const pending=[...timers].filter(([,v])=>v.at<=until).sort((a,b)=>a[1].at-b[1].at);
      if(!pending.length)break;
      const [i,e]=pending[0];timers.delete(i);now=e.at;e.call();
    }
    now=until;
  };
  const touch=(isTrusted=true)=>listeners.get('pointerdown')?.({isTrusted});
  const hide=value=>{document.hidden=value;listeners.get('visibilitychange')?.()};
  return {window,sent,tick,touch,hide,storage,timers,listeners};
}
for(const props of [{webdriver:true},{globalPrivacyControl:true},{doNotTrack:'1'}]){
  const c=client(props);assert.equal(c.listeners.size,0);
}
const c=client();
assert.equal(c.timers.size+c.storage.size,0);
c.touch();c.tick(60000);assert.equal(c.sent.length,0);
c.window.XY_ENTERED=true;
c.touch(false);c.tick(10000);assert.equal(c.sent.length,0);
c.touch();c.hide(true);c.tick(5000);assert.equal(c.sent.length,0);
c.hide(false);c.touch();c.tick(1200);
assert.equal(c.sent.length,1);
const ping=c.sent[0];
assert.equal(ping.path,'/api/activity');
assert.equal(ping.opts.priority,'low');
assert.equal(ping.opts.headers['X-Activity-Mode'],'guest');
assert.match(ping.opts.headers['X-Guest-Key'],/^[0-9a-f]{32}$/);
assert.ok(!c.listeners.has('pointerdown'));
for(let i=0;i<10000;i++){c.tick(5);c.touch()}
assert.equal(c.sent.length,1);
c.tick(150000);assert.equal(c.sent.length,1);
c.window.FieldAccount.user={id:123};
c.touch();c.tick(2000);
assert.equal(c.sent[1].opts.headers['X-Activity-Mode'],'account');
assert.equal(c.sent[1].opts.headers['X-Guest-Key'],ping.opts.headers['X-Guest-Key']);
c.window.PlayerActivity.set(false);c.tick(100000);c.touch();c.tick(2000);
assert.equal(c.sent.length,2);assert.ok(!c.storage.has('xy:guestCounter'));
console.log('PASS no startup requests, 10k inputs within cooldown, idle/background, guest upgrade, opt out, automation');
