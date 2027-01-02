'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
function read(name,object){
  const src=fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8');
  return new Function(src+'\nreturn '+object)();
}
const B=read('rescuebook','RescueBook'),{tide}=read('rescuefood','RescueFood');
const at=1_798_000_000_000;
let tested=0;
function walk(camera){
  let s=B.read(null);
  function reject(kind,data={},rev=s.revision){
    assert.equal(B.advance(s,{kind,...data,revision:rev},at),null,kind+' rejected at '+s.phase);
    tested++;
  }
  function send(kind,data={}){
    const prev=s,old=JSON.stringify(s);
    s=B.advance(s,{kind,...data,revision:s.revision},at);
    assert.ok(s,kind+' at '+prev.phase);
    assert.equal(JSON.stringify(prev),old,'no mutation');
    assert.deepEqual(B.read(JSON.stringify(s)),s,'resume at '+s.phase);
    assert.equal(s.revision,prev.revision+1);
    reject(kind,data,prev.revision);
    tested++;
  }
  for(let i=0;i<4;i++){
    assert.equal(s.chapter,i);
    assert.equal(s.phase,'offer');
    const c=B.list(s),proof={bird:c.bird,method:camera?'camera':'watch',capture:camera?String(at+i):null};
    reject('pause');reject('departed');reject('next');
    send('accept');
    reject('observe',{...proof,bird:c.bird+1});
    reject('observe',{...proof,method:'album'});
    reject('observe',{...proof,capture:'<b>bad</b>'});
    send('pause');reject('pause');reject('observe',proof);
    send('resume');reject('resume');send('observe',proof);
    reject('observe',proof);
    reject('answer',{choice:1-c.correct});send('answer',{choice:c.correct});
    if(i===3){
      assert.equal(s.phase,'clean','healthy visitor needs no feeding');
      reject('diet',{choice:0});reject('departed');send('recycle');
    }else{
      reject('diet',{choice:1-c.meal});send('diet',{choice:c.meal});
      reject('trace',{id:23});
      reject('collect',{item:'bread',patch:0});reject('clear');reject('deliver');
      const fields=[
        [['fish',0],['shrimp',1]],[['larva',0],['larva',3]],[['berry',2],['worm',1]]
      ][i];
      if(i===1){
        reject('collect',{item:'larva',patch:0});
        const sample={kind:'collect',revision:s.revision,item:'larva',patch:0,from:'nursery'};
        reject('collect',{...sample,season:1});
        reject('collect',{...sample,season:3,from:'field'});
        const winter=B.advance(s,{...sample,season:3},at);
        assert.equal(winter.trace,'nursery');
        assert.ok(B.nursery(winter,0),'keep the same box after switching season');
        assert.deepEqual(B.read(JSON.stringify(winter)),winter);
        assert.equal(B.advance(winter,{...sample,revision:winter.revision,patch:3},at).phase,'deliver');
        send('trace',{id:camera?22:3});reject('trace',{id:3});
      }else reject('trace',{id:3});
      for(const [item,patch] of fields){
        reject('deliver');reject('collect',{item,patch:String(patch)});
        reject('collect',{item,patch:patch+5});
        send('collect',{item,patch});
        send('pause');reject('deliver');send('resume');
        reject('collect',{item,patch});
      }
      assert.equal(s.phase,'deliver');assert.deepEqual(B.remaining(s),[]);
      send('deliver');assert.deepEqual(s.bag,[]);
      reject('departed');send('clear');reject('recycle');send('departed');
    }
    assert.equal(s.phase,'done');
    assert.equal(s.records.length,i+1);
    assert.deepEqual(s.records[i],{chapter:i,proof:proof.method,capture:proof.capture,when:at});
    reject('pause');reject('departed');reject('recycle');
    if(i<3){reject('take',{job:1});send('next');assert.equal(s.capture,null)}
  }
  assert.ok(B.complete(s));reject('next');reject('take',{job:4});
  reject('stamp',{proof:{type:'macro'},place:4});
  send('take',{job:3});send('withdraw');reject('withdraw');
  send('take',{job:2});
  const samples=[
    {type:'bird',bird:4,flying:true},{type:'bird',bird:6,waterside:true,capture:String(at)},
    {type:'macro',micro:'micro-'+at+'~2',insect:3},{type:'bird',bird:22}
  ];
  for(const [job,proof] of samples.entries()){
    send('take',{job});reject('take',{job});
    reject('stamp',{place:4,proof:{type:'bird',bird:4}});
    reject('stamp',{place:4,proof:{...proof,capture:'<script>'}});
    reject('stamp',{place:4,proof:{...proof,micro:'file:///x',insect:3}});
    reject('stamp',{place:4,proof:{...proof,micro:'micro-123',insect:48}});
    reject('stamp',{place:11,proof});send('stamp',{place:4,proof});
    reject('stamp',{place:4,proof});reject('take',{job});
    if(job===2)assert.equal(s.stamps.at(-1).micro,proof.micro);
    if(job===1)assert.deepEqual([s.stamps.at(-1).capture,s.stamps.at(-1).bird],[String(at),6]);
    assert.equal(s.stamps.length,job+1);assert.equal(s.job,null);
  }
  assert.equal(s.records.length,4);
  return s;
}
const initial=B.initial();
for(const raw of ['', 'null','false','{', '[]', '1', '{"version":2}'])assert.equal(B.read(raw),null);
for(const corrupt of [
  {phase:'release'}, {revision:-1}, {trace:3},{chapter:7},{paused:true},{job:1},{bag:['fish']},
  {bag:'fish'},{records:[null]},{stamps:[null]},{capture:'123'},{phase:'toString'}
])assert.equal(B.valid({...initial,...corrupt}),false,String(Object.keys(corrupt)));
assert.deepEqual(B.cases.map(c=>c.menu),[['fish','shrimp'],['larva','larva'],['worm','berry'],[]]);
assert.equal(B.cases[0].tag,B.cases[3].tag);
assert.deepEqual(B.cases.map(c=>c.method),['fish','leaf','litter','cleanup']);
for(const [age,expected] of [[0,'wait'],[1699,'wait'],[1700,'strike'],[3449,'strike'],[3450,'escaped']])
  assert.equal(tide(age,1700,1750),expected);
walk(false);walk(true);
console.log('PASS rescue: four chapters with camera and observation, job board, '+tested+' transitions / rejections, stale events, partial bags, timestamps and bite windows.');
