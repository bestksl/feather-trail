// Run an ordinary, landed bird through each map's real fish orbits.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=['catalog','wildlife','fishing'].map(name=>fs.readFileSync(__dirname+'/../web/'+name+'.js','utf8')).join('\n');
const branches=()=>[[1,1,1],[4,1,5],[7,1,6],[9,1,8],[13,1,8],[12,1,2]];
const {Wildlife,Fishing}=vm.runInNewContext(source+'\n;({Wildlife,Fishing})',{
  THREE:require('../web/three.js'),Trail:{perches:branches},Shushan:{spots:branches},
  Math:Object.assign(Object.create(Math),{random:()=>.5})
});
function actor(id,at,phase){
  return {id,at,phase,landed:0,size:.98,face:1,look:10,span:1,stretch:0};
}
function impact(a){
  for(let t=2.5;t<6;t+=.08){
    const p=Wildlife.sample(a.id,t,a);
    if(p.spray)return t-p.spray.age+(p.spray.king?.028:.036);
  }
}
function verify(life){
  assert.ok(!life.fishers,'map must not spawn its own fishing models');
  Wildlife.reset(4,false,1,[],life);
  const {line,posts,shoals,wet}=life.feeding;
  for(const [id,points] of [[0,posts],[6,shoals]]){
    assert.ok(points.length,'no feeding ground for '+id);
    let caught=0;
    for(const at of points){
      const [x,y,z]=at;
      if(id===0)assert.ok(y>line,'submerged stake '+at);
      else assert.ok(wet(x,z)&&Math.abs(y-line)<.06,'dry shoal '+at);
      for(let phase=0;phase<10;phase++){
        const a=actor(id,at,phase),time=impact(a);
        if(!time)continue;
        const p=Wildlife.sample(id,time+.25,a);
        assert.ok(wet(p.spray.x,p.spray.z)&&p.spray.y===line,'strike outside water');
        assert.equal(p.mode,id===0?'flight':'rest');
        if(p.fish){caught++;break}
      }
    }
    assert.ok(caught,'no reachable prey for '+id);
  }
}
module.exports={verify,actor,impact,Wildlife,Fishing};
