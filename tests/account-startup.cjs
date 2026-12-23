// node --test tests/account-startup.cjs
// Use a fake clock and a transport that may ignore AbortSignal.
const {test}=require('node:test'),assert=require('node:assert/strict');
const source=require('node:fs').readFileSync(require.resolve('../web/account.js'),'utf8');
const early=require('node:fs').readFileSync(require.resolve('../web/session.js'),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
const signed=id=>({enabled:true,user:{id,albumKey:String(id).padStart(32,'0')}});
function start(prefetchAge){
  let now=30000;
  const calls=[],writes=[],timers=new Set(),deadlines=[],elements={
    loadStage:{textContent:'正在准备观鸟地'},loading:{hidden:false,classList:{toggle(k,on){elements.wait=on}}},
    continueGuest:{},retryAccount:{},sessionStatus:{},loginAccount:{},authForm:{reset(){}},accountError:{}
  };
  const document={
    documentElement:{dataset:{},hasAttribute:()=>false},getElementById:id=>elements[id],
    body:{append(d){elements[d.id]=d}},createElement:()=>({
      showModal(){this.open=true},close(){this.open=false},remove(){delete elements[this.id]}
    })
  };
  const ctx={
    window:{},document,location:{protocol:'http:',reload(){elements.reload=true}},
    Atlas:{first:Promise.resolve(7)},AbortController,Date:{now:()=>now},
    localStorage:{getItem:k=>k==='xy:signed'?'yes':null,setItem:(k,v)=>writes.push([k,v])},
    setTimeout(fn,ms){deadlines.push(ms);timers.add(fn);return fn},
    clearTimeout(fn){timers.delete(fn)},
    fetch(url,opts){
      assert.equal(url,'/api/me');assert.equal(opts.method,undefined);assert.equal(opts.priority,'high');
      return new Promise((resolve,reject)=>calls.push({
        signal:opts.signal,reject,
        respond(data,status=200){resolve({ok:status===200,status,headers:{get:()=>'application/json'},json:()=>data})}
      }));
    }
  };
  if(prefetchAge!==undefined){
    require('node:vm').runInNewContext(early,ctx);
    now+=prefetchAge;
  }
  require('node:vm').runInNewContext(source,ctx);
  assert(!('XY_SESSION' in ctx.window));
  const account=ctx.window.FieldAccount;
  let started=0;account.ready.then(()=>started++);
  return {calls,writes,timers,deadlines,account,elements,started:()=>started,suspend(){now+=13000},expire(){assert.equal(timers.size,1);[...timers][0]()}};
}
test('header request is used exactly once and forgotten',async()=>{
  const q=start(1200);assert.equal(q.calls.length,1);
  q.calls[0].respond(signed(1));await q.account.ready;
  assert.equal(q.account.user.id,1);assert.equal(q.calls.length,1);assert.equal(q.timers.size,0);
});
test('a suspended tab cannot open a stale early account before or during decoding',async()=>{
  for(const age of [13000,1000]){
    const q=start(age);if(age===1000)q.suspend();
    q.calls[0].respond(signed(1));await tick();
    assert(q.calls[0].signal.aborted);assert.equal(q.calls.length,2);assert.equal(q.started(),0);
    q.calls[1].respond(signed(2));await q.account.ready;
    assert.equal(q.account.user.id,2);assert.equal(q.timers.size,0);
  }
});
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
  assert.deepEqual(q.deadlines,[3500,12000]);
  assert.match(q.elements.sessionStatus.textContent,/超时/);
  assert.equal(q.calls.length,2);assert(q.elements.accountUnavailable.open);
  assert.equal(q.started(),0);assert.equal(q.timers.size,0);assert(q.elements.wait);
  q.elements.continueGuest.onclick();await q.account.ready;
  for(const c of q.calls)c.respond(signed(3));
  await tick();assert.equal(q.started(),1);assert(!q.account.user);assert(!q.elements.wait);
  assert.equal(q.account.key('journal'),'xy:journal');assert.deepEqual(q.writes,[]);
});
test('a player can opt out during the longer second attempt',async()=>{
  const q=start();q.expire();await tick();
  assert(q.elements.accountUnavailable.open);assert(q.elements.retryAccount.disabled);
  q.elements.continueGuest.onclick();await q.account.ready;
  assert(q.calls[1].signal.aborted);q.calls[1].respond(signed(4));await tick();
  assert.equal(q.started(),1);assert.equal(q.timers.size,0);
  assert(!q.account.user&&!q.account.enabled);assert.deepEqual(q.writes,[]);
});
test('temporary HTTP failures recover once, permanent failures never auto-retry',async()=>{
  for(const status of [408,500,502,503,504]){
    const q=start();q.calls[0].respond({},status);await tick();
    assert.equal(q.calls.length,2);q.calls[1].respond(signed(4));await q.account.ready;
    assert.equal(q.account.user.id,4);assert.equal(q.started(),1);assert(!q.elements.accountUnavailable);
  }
  for(const [status,payload] of [[401,{}],[403,{}],[404,{}],[429,{}],[200,null],[200,{enabled:false}],[200,{enabled:true}],[200,{enabled:true,user:{albumKey:'invalid'}}]]){
    const q=start();q.calls[0].respond(payload,status);await tick();
    assert.equal(q.calls.length,1);assert(q.elements.accountUnavailable.open);
    assert.equal(q.started(),0);q.elements.retryAccount.onclick();q.elements.retryAccount.onclick();
    assert(!q.elements.reload);assert.equal(q.calls.length,2);assert(q.elements.retryAccount.disabled);
    assert.deepEqual(q.writes,[]);q.calls[1].respond(signed(5));await q.account.ready;
    assert.equal(q.account.user.id,5);assert.equal(q.started(),1);assert(!q.elements.accountUnavailable);
  }
});

test('a missing speculative session is rechecked before asking for login',async()=>{
  for(const recovered of [true,false]){
    const q=start(130);
    const guest={enabled:true,user:null};
    q.calls[0].respond(guest);await tick();
    assert.equal(q.calls.length,2);assert.equal(q.started(),0);
    assert.deepEqual(q.writes,[]);
    q.calls[1].respond(recovered?signed(5):guest);await tick();
    if(!recovered){
      assert.equal(q.started(),0);assert(q.elements.accountUnavailable.open);
      q.elements.continueGuest.onclick();
    }
    await q.account.ready;
    assert.equal(q.account.user?.id,recovered?5:undefined);
  }
});
