// node --test tests/account-startup.cjs
// Use a fake clock and a transport that may ignore AbortSignal.
const {test}=require('node:test'),assert=require('node:assert/strict');
const source=require('node:fs').readFileSync(require.resolve('../web/account.js'),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
const signed=id=>({enabled:true,user:{id,albumKey:String(id).padStart(32,'0')}});
function start(){
  const calls=[],writes=[],timers=new Set(),elements={
    loadStage:{textContent:'正在准备观鸟地'},loading:{hidden:false,classList:{toggle(k,on){elements.wait=on}}},
    continueGuest:{},retryAccount:{},loginAccount:{},authForm:{}
  };
  const document={
    documentElement:{hasAttribute:()=>false},getElementById:id=>elements[id],
    body:{append(d){elements[d.id]=d}},createElement:()=>({
      showModal(){this.open=true},close(){this.open=false},remove(){delete elements[this.id]}
    })
  };
  const ctx={
    window:{},document,location:{protocol:'http:',reload(){elements.reload=true}},
    Atlas:{first:Promise.resolve(7)},AbortController,
    localStorage:{getItem:k=>k==='xy:signed'?'yes':null,setItem:(k,v)=>writes.push([k,v])},
    setTimeout(fn,ms){assert.equal(ms,3500);timers.add(fn);return fn},
    clearTimeout(fn){timers.delete(fn)},
    fetch(url,opts){
      assert.equal(url,'/api/me');assert.equal(opts.method,undefined);
      return new Promise((resolve,reject)=>calls.push({
        signal:opts.signal,reject,
        respond(data,status=200){resolve({ok:status===200,status,headers:{get:()=>'application/json'},json:()=>data})}
      }));
    }
  };
  require('node:vm').runInNewContext(source,ctx);
  const account=ctx.window.FieldAccount;
  let started=0;account.ready.then(()=>started++);
  return {calls,writes,timers,account,elements,started:()=>started,expire(){assert.equal(timers.size,1);[...timers][0]()}};
}
test('a delayed first body never replaces the account accepted on retry',async()=>{
  const q=start();let done;
  q.calls[0].respond(new Promise(r=>done=r));await tick();q.expire();await tick();
  assert(q.calls[0].signal.aborted);assert.equal(q.calls.length,2);
  assert.equal(q.started(),0);assert.match(q.elements.loadStage.textContent,/重试/);
  q.calls[1].respond(signed(2));await q.account.ready;
  done(signed(1));await tick();
  assert.equal(q.started(),1);assert.equal(q.account.user.id,2);
  assert.equal(q.account.key('journal'),'xy:player:'+signed(2).user.albumKey+':journal');
  assert.deepEqual(q.writes,[['xy:signed','yes']]);assert.equal(q.timers.size,0);assert(!q.elements.wait);
});
test('two timeouts wait for explicit guest choice and late responses cannot write',async()=>{
  const q=start();q.expire();await tick();q.expire();await tick();
  assert.equal(q.calls.length,2);assert(q.elements.accountUnavailable.open);
  assert.equal(q.started(),0);assert.equal(q.timers.size,0);assert(q.elements.wait);
  q.elements.continueGuest.onclick();await q.account.ready;
  for(const c of q.calls)c.respond(signed(3));
  await tick();assert.equal(q.started(),1);assert(!q.account.user);assert(!q.elements.wait);
  assert.equal(q.account.key('journal'),'xy:journal');assert.deepEqual(q.writes,[]);
});
test('temporary HTTP failures recover once, permanent failures never auto-retry',async()=>{
  for(const status of [408,500,502,503,504]){
    const q=start();q.calls[0].respond({},status);await tick();
    assert.equal(q.calls.length,2);q.calls[1].respond(signed(4));await q.account.ready;
    assert.equal(q.account.user.id,4);assert.equal(q.started(),1);assert(!q.elements.accountUnavailable);
  }
  for(const [status,payload] of [[401,{}],[403,{}],[404,{}],[429,{}],[200,null],[200,{enabled:false}],[200,{enabled:true,user:{albumKey:'invalid'}}]]){
    const q=start();q.calls[0].respond(payload,status);await tick();
    assert.equal(q.calls.length,1);assert(q.elements.accountUnavailable.open);
    assert.equal(q.started(),0);q.elements.retryAccount.onclick();assert(q.elements.reload);
    assert.deepEqual(q.writes,[]);
  }
});
