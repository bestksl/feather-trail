'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const [R,B,A]=new Function(['rescuebook','patrolbook','patrolart'].map(f=>
  fs.readFileSync(path.join(__dirname,'../web',f+'.js'),'utf8')).join('\n')+'\nreturn [RescueBook,PatrolBook,PatrolArt]')();
const story=R.initial(),at=1780000000000;
let s=B.read(null),checks=0;
assert.equal(B.list.length,12);
assert.equal(new Set(B.medals.map(m=>m.id)).size,18);
assert.equal(new Set(B.medals.map(m=>m.icon)).size,18);
for(const m of B.medals)assert.doesNotMatch(A.pin(m),/undefined/);
const submit=(e,ok=true)=>{
  const old=JSON.stringify(s),next=B.advance(s,{ticket:s.revision,id:s.active,...e},story,at+checks++);
  assert.equal(JSON.stringify(s),old,'immutable progress');
  if(!ok)return assert.equal(next,null,'deny '+JSON.stringify(e));
  assert.ok(next,'accept '+JSON.stringify(e));
  assert.equal(next.revision,s.revision+1);
  s=B.read(JSON.stringify(next));assert.deepEqual(s,next);
};
const take=id=>submit({id,type:'select'});
const wear=(id,ok)=>submit({id,type:'wear'},ok);
const invalid=changes=>assert.equal(B.read(JSON.stringify({...s,...changes})),null);
assert.deepEqual(B.initial(),s);
assert.equal(B.read('not json'),null);
for(const bad of [{revision:-1},{version:2},{rows:null},{active:42},{pin:'bad'},{rows:{__test:[]}},
    {rows:{bank:{n:1}}},{rows:{quiet:{n:1}}},{rows:{green:{n:12,done:at}}}])invalid(bad);
for(const id of ['bank','egret','warden'])wear(id,false);
take('bank');
submit({type:'solve',stage:0,index:2,site:8},false);
submit({type:'solve',stage:0,index:0,site:8,ticket:0},false);
submit({type:'solve',stage:0,index:0,site:8});
submit({type:'select',id:'bank'},false);
wear('bank');wear(null);
take('pane');
for(let stage=0;stage<3;stage++){
  const act={type:'solve',stage,index:2,site:8};
  submit(act);submit(act,false);
  if(!stage){take('line');submit(act,false);take('pane')}
}
take('line');
submit({type:'solve',site:7,index:5,stage:0},false);
submit({type:'solve',site:7,index:0,stage:0});
take(null);take('line');
submit({type:'solve',site:7,index:0,stage:1},false);
submit({type:'solve',site:7,index:5,stage:1});
take('path');submit({type:'solve',site:2,index:1,stage:0});
assert.equal(B.count(s),4);
take('trio');
const photo=(bird,place,capture,more={},ok)=>submit({type:'photo',bird,place,capture,...more},ok);
photo(1,4,'1',{caseBird:true},false);
photo(-1,4,'2',{},false);photo(420,4,'3',{},false);
photo(1,4,'1');photo(1,4,'2',{},false);photo(2,4,'1',{},false);photo(2,8,'2',{},false);
photo(2,4,'2');take('flight');
photo(7,1,'5',{flying:true});photo(0,1,'6',{flying:true},false);photo(1,1,'7');
take('trio');photo(419,4,'3');
const invalidPics=picks=>invalid({rows:{trio:{picks,n:picks.length}}});
invalidPics([{slot:'1',bird:1,capture:'<bad>',place:8}]);
invalidPics(s.rows.trio.picks.slice(0,1).concat(s.rows.trio.picks[0]));
take('divide');photo(3,8,'9',{water:false},false);photo(2,4,'10',{water:true},false);
photo(7,4,'11',{water:false});photo(6,8,'12',{water:true});
take('web');submit({type:'macro',capture:'test',place:0,insect:3},false);
submit({type:'macro',capture:'micro-145~1',place:3,insect:2});
photo(22,7,'13');
take('quiet');
submit({type:'wait',site:8,seconds:8},false);
submit({type:'wait',site:3,seconds:7.99},false);
submit({type:'wait',site:3,seconds:8});
for(const [id,total] of [['slow',150],['green',300]]){
  take(id);
  for(const metres of [0,-1,2.3,26,Infinity])submit({type:'move',metres},false);
  for(let i=0;i<total;i+=25)submit({type:'move',metres:25});
  assert.equal(s.rows[id].n,total);
}
take('ferry');
submit({type:'land',site:6,from:0,to:0},false);
submit({type:'land',site:8,from:1,to:0},false);
submit({type:'land',site:6,from:1,to:0});
assert.equal(B.count(s),12);assert.equal(B.earned(s,story).size,12);wear('warden',false);
R.cases.forEach((_,chapter)=>story.records.push({chapter,when:at+chapter}));
assert.equal(B.earned(s,story).size,16);wear('egret');wear('letters',false);
R.jobs.forEach((_,job)=>story.stamps.push({job,when:at+1000+job}));
assert.equal(B.earned(s,story).size,18);
assert.equal(B.earned(s,story).get('warden'),at+1003);
wear('warden');assert.equal(s.pin,'warden');
assert.ok(JSON.stringify(s).length<2048);
console.log('PASS',checks,'assignment and equipment transitions, 12 assignments / 18 pins, retroactive awards, resume and evidence checks');
