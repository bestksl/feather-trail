// Exercise guide IDs, not a representative body mesh. No GPU or random spawns.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['catalog','wildlife'].map(k=>fs.readFileSync(__dirname+'/../web/'+k+'.js','utf8')).join('\n');
const {W,C}=vm.runInNewContext(source+'\n;({W:Wildlife,C:Catalog})');
const styles=new Set(),cues=new Set(),waves=new Map(),clocks=new Set();
function wing(id){
  const a={id,phase:1.5},tr={duration:6,rate:W.routePace(id),glide:true};
  const pose=t=>W.stroke(a,tr,t/6,W.flightModel(id),.1,.34);
  const samples=[];
  for(let i=0;i<=90;i++){
    const t=i/15,p=pose(t);
    assert.ok([p.shoulder,p.tip,p.pull,p.bank,p.pitch,p.sweep,p.fan].every(Number.isFinite));
    assert.ok(Math.abs(p.bank)<.73&&p.pull<=1&&p.tuck<=1&&p.glide<=1);
    if(i===0||i===90)assert.equal(p.tuck,0);
    if(i%10===0)assert.deepEqual(pose(t),p);
    samples.push(p.shoulder,p.tip,p.bank,p.sweep,p.tuck);
  }
  return samples.map(x=>x.toFixed(3)).join('/');
}
for(let id=0;id<C.length;id++){
  const m=W.signature(id);
  assert.ok(m&&m.cue.length>6&&m.period>1&&m.period<9,id+' missing behaviour');
  styles.add(m.flight);cues.add(m.cue);
  assert.ok(W.frequency(id)>0&&W.frequency(id)<12);
  assert.equal(W.signature(id),m,'per-exposure allocation');
  const trace=wing(id);
  if(!waves.has(m.flight))waves.set(m.flight,trace);
  clocks.add(trace);
}
assert.equal(C.length,420);assert.ok(cues.size>=140);
assert.equal(styles.size,17);assert.equal(new Set(waves.values()).size,17);
assert.equal(clocks.size,C.length,'wing clock collapsed to shared silhouettes');
assert.ok(W.frequency(395)>W.frequency(5),'ribbon tail used as body mass');
const soil=()=>0;
function seat(id,phase=.65,extra={}){
  return {id,at:Object.assign([0,.013,-8],extra),face:1,size:1,phase,landed:0,due:90,stretch:.015,look:55,span:1};
}
const shows={
  6:'抬足扰水',70:'仰喙隐蔽',116:'侧挑翻石',108:'起伏摆尾',383:'浅扫滤食',
  53:'摆喙滤食',56:'啄取嫩叶',51:'浅水取食',418:'展翅晾羽',139:'刨食',390:'刨食',404:'刨食'
};
for(const [key,label] of Object.entries(shows)){
  const id=Number(key),kind=W.behavior(id).key;
  const a=seat(id,.65,kind==='game'?{layer:'ground',soil}:kind==='dry'?{}:{shore:'water'});
  let seen=0,negative=0,positive=0;
  for(let i=0;i<=540;i++){
    const t=i/30,p=W.sample(id,t,a);
    if(p.action?.stage!==label)continue;
    assert.deepEqual(W.sample(id,t,a),p);
    seen++;
    if(id===53||id===383){
      const x=p.water?.sweep??p.reach.side;
      if(x>.28)positive++;
      if(x<-.28)negative++;
    }
    if(id===418)assert.ok(Number.isFinite(p.action.sunning));
    if(kind==='game')assert.equal(p.footwork.feet.filter(f=>f.rake).length,1);
  }
  assert.ok(seen>3,id+' '+label);
  if(id===53||id===383)assert.ok(negative&&positive,'never reversed the sweep '+id);
}
for(const id of [44,45,60,62,374,375]){
  const a=seat(id);
  a.trip={from:a.at,to:[4,.013,-8],duration:6,start:0,type:'swim',bend:0};
  const sequence=new Set();
  for(let i=0;i<150;i++)sequence.add(W.sample(id,i/25,a).action?.stage);
  assert.ok(sequence.has('潜水')&&sequence.has('浮出换气'));
  assert.equal(sequence.has('低头窥鱼'),W.signature(id).kind==='pursuit');
}
console.log('PASS',C.length,'species,',cues.size,'field marks,',styles.size,'wing styles,',clocks.size,'flight traces, feeding, dive and dry poses');
