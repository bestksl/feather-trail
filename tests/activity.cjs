'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../scripts/web-update.js','utf8');
const activity=source.slice(source.indexOf('(function playerActivity'));
function client(navigator={},statuses=[]){
  let now=0,seq=0;
  const listeners=new Map(),timers=new Map(),storage=new Map(),sent=[];
  const target={
    addEventListener(k,f){listeners.set(k,f)},
    removeEventListener(k){listeners.delete(k)}
  };
  const window={...target,FieldAccount:{enabled:true,user:null}},journal={};
  const document={...target,hidden:false,documentElement:{hasAttribute:()=>false},getElementById:()=>null};
  const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  vm.runInNewContext(activity,{window,document,localStorage,navigator,journal,location:{protocol:'https:'},ready:true,
    setTimeout:(call,ms)=>{timers.set(++seq,{call,at:now+ms});return seq},clearTimeout:i=>timers.delete(i),
    AbortController,crypto:require('node:crypto').webcrypto,performance:{now:()=>now},
    fetch:async(path,opts)=>{sent.push({path,opts});if(statuses[0]===0){statuses.shift();throw Error('offline')}return {status:statuses.shift()??204}}});
  const tick=async ms=>{
    const until=now+ms;
    for(;;){
      const pending=[...timers].filter(([,v])=>v.at<=until).sort((a,b)=>a[1].at-b[1].at);
      if(!pending.length)break;
      const [i,e]=pending[0];timers.delete(i);now=e.at;e.call();await new Promise(setImmediate);
    }
    now=until;
  };
  const touch=(isTrusted=true)=>listeners.get('pointerdown')?.({isTrusted});
  const hide=value=>{document.hidden=value;listeners.get('visibilitychange')?.()};
  return {window,sent,tick,touch,hide,storage,timers,listeners,journal};
}
for(const props of [{webdriver:true},{globalPrivacyControl:true},{doNotTrack:'1'}]){
  const c=client(props);assert.equal(c.listeners.size,0);
}
(async()=>{
const c=client();
assert.equal(c.storage.size,0);
c.touch();await c.tick(60000);
assert.equal(c.sent.length,1);
assert.equal(c.sent[0].opts.headers['X-Activity-Mode'],'progress');
assert.equal(c.sent[0].opts.headers['X-Flow'],'1');
c.sent.length=0;
c.window.XY_ENTERED=true;
c.touch(false);await c.tick(10000);assert.equal(c.sent.length,0);
c.hide(true);c.touch();await c.tick(5000);assert.equal(c.sent.length,0);
c.hide(false);c.touch();await c.tick(1200);
assert.equal(c.sent.length,1);
const ping=c.sent[0];
assert.equal(ping.path,'/api/activity');
assert.equal(ping.opts.priority,'low');
assert.equal(ping.opts.headers['X-Activity-Mode'],'guest');
assert.match(ping.opts.headers['X-Guest-Key'],/^[0-9a-f]{32}$/);
assert.equal(ping.opts.headers['X-Guest-Birds'],'00'.repeat(128));
assert.ok(!c.listeners.has('pointerdown'));
for(let i=0;i<10000;i++){await c.tick(5);c.touch()}
assert.equal(c.sent.length,1);
await c.tick(150000);assert.equal(c.sent.length,1);
c.window.FieldAccount.user={id:123};
c.touch();await c.tick(2000);
assert.equal(c.sent[1].opts.headers['X-Activity-Mode'],'account');
assert.equal(c.sent[1].opts.headers['X-Guest-Key'],ping.opts.headers['X-Guest-Key']);
assert.ok(!('X-Guest-Birds' in c.sent[1].opts.headers));
c.window.PlayerActivity.set(false);await c.tick(100000);c.touch();await c.tick(2000);
assert.equal(c.sent.length,2);assert.ok(!c.storage.has('xy:guestCounter'));
const guest=client();
guest.window.XY_ENTERED=true;
guest.journal[0]={};guest.journal[419]={};
guest.window.PlayerActivity.journalChanged();
await guest.tick(5000);
assert.equal(guest.sent.length,1);
assert.equal(guest.sent[0].opts.headers['X-Guest-Birds'],undefined);
guest.sent.length=0;
guest.touch();await guest.tick(1200);
const original=Buffer.from(guest.sent[0].opts.headers['X-Guest-Birds'],'hex');
assert.equal(original[0],1);assert.equal(original[52],8);
guest.journal[11]={};
guest.window.PlayerActivity.journalChanged();
await guest.tick(59999);
assert.equal(guest.sent.length,1);
await guest.tick(1);
assert.equal(guest.sent.length,2);
assert.equal(guest.sent[1].opts.headers['X-Guest-Birds'].slice(0,4),'0108');
const local=client({},[0,503,204]);
local.window.FieldAccount={enabled:false,user:null,canLogin:true};
local.window.XY_ENTERED=true;
for(const name of ['home','choose','enter'])local.window.PlayerActivity.stage(name);
local.touch();await local.tick(1200);
assert.equal(local.sent[0].opts.headers['X-Activity-Mode'],'local');
assert.equal(local.sent[0].opts.headers['X-Flow'],'31');
local.window.PlayerActivity.stage('shot');
await local.tick(9999);assert.equal(local.sent.length,2);
await local.tick(1);assert.equal(local.sent.length,3);
assert.equal(local.sent[2].opts.headers['X-Flow'],'63');
assert.equal(new Set(local.sent.map(p=>p.opts.headers['X-Guest-Key'])).size,1);
await local.tick(180000);assert.equal(local.sent.length,3);
const down=client({},[503,503,503]);
down.window.XY_ENTERED=true;down.touch();
await down.tick(180000);assert.equal(down.sent.length,3);
const off=client({onLine:false});
off.window.XY_ENTERED=true;off.touch();
await off.tick(3000);assert.equal(off.sent.length,0);
off.window.PlayerActivity.set(false);
off.listeners.get('online')();await off.tick(3000);assert.equal(off.sent.length,0);
const exit=client();
exit.listeners.get('pagehide')();
assert.equal(exit.sent.length,1);assert.equal(exit.sent[0].opts.keepalive,true);
console.log('PASS batched stages, bounded retry, 10k inputs during cooldown, idle, guest upgrade, opt out, automation');
})().catch(error=>{console.error(error);process.exitCode=1});
