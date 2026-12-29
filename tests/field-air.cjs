// Exercise the actual Three buffers without a DOM, GPU or an audio device.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('../web/three.js');
const draw=new Proxy({},{get:()=>()=>{}});
const document={createElement:()=>({getContext:()=>draw})};
const src=['groundcover','fieldair'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const FieldAir=vm.runInNewContext(src+';FieldAir',{document});
let queries=0;
const trees=(_x,_z,_u,_v,add)=>{
  const oak={x:0,z:0,r:.39,bark:[0,2.7,0,.34]};
  add(oak);add(oak);
};
function create(opts={}){
  const scene=new T.Scene(),cam={x:0,y:1.62,z:0,mm:62},levels=[];
  const air=FieldAir.create({T,scene,walkable:()=>true,nearby:trees,
    floorAt:(x,z)=>{queries++;return .055*x+.02*z},surface:()=>'grass',...opts});
  const [verge,light]=scene.children;
  const tick=(t,capture=false,slow=false)=>air.tick(cam,t,capture,{breeze:(...args)=>levels.push(args)},slow);
  tick(0);
  const pieces=()=>{
    const g=verge.geometry,a=g.attributes.anchor;
    assert.ok(g.instanceCount<=a.count);
    return Array.from({length:g.instanceCount},(_,i)=>[a.getX(i),a.getY(i),a.getZ(i),a.getW(i)]);
  };
  function close(){
    let calls=0;
    for(const m of scene.children){
      for(const obj of [m.geometry,m.material,m.material.uniforms.atlas?.value||m.material.uniforms.mask.value])
        obj.addEventListener('dispose',()=>calls++);
    }
    const n=scene.children.length;air.dispose();
    assert.equal(scene.children.length,0);assert.equal(calls,3*n);
  }
  return {tick,close,cam,levels,pieces,verge,light};
}
{
  const {cam,tick,close,verge,light,levels,pieces}=create();
  const initial=pieces(),count=queries,version=verge.geometry.attributes.anchor.version;
  assert.ok(initial.some(a=>a[3]===8)&&initial.some(a=>a[3]>=4&&a[3]<8));
  assert.ok(light.geometry.drawRange.count>500,'smooth slopes receive sun');
  for(let i=0;i<120;i++)tick(i/120);
  assert.equal(queries,count);assert.equal(version,verge.geometry.attributes.anchor.version);
  assert.equal(levels.length,5);assert.equal(levels[0][0],FieldAir.gust(0,0,0));
  tick(2,true);assert.equal(levels.length,5);
  tick(2);tick(2);tick(0);assert.equal(levels.length,7);
  cam.x+=2;tick(.25);
  assert.ok(queries-count<90,'reuse the rest of the grid');
  cam.x+=500;tick(.5);assert.equal(pieces().length,0);assert.ok(!light.visible);
  cam.x=0;tick(.75);assert.deepEqual(pieces(),initial);
  tick(1,false,true);assert.ok(!light.visible);
  tick(1.1);assert.ok(light.visible);
  cam.mm=500;tick(1.2);assert.equal(verge.material.uniforms.motion.value,0);
  close();
}
for(const mode of [{night:true},{low:true},{reduced:true},{season:3}]){
  const {verge,light,pieces,tick,close}=create(mode);
  tick(7);
  assert.ok(!pieces().some(p=>p[3]===8));
  if(mode.reduced)assert.equal(verge.material.uniforms.seconds.value,0);
  if(mode.season===3)assert.ok(pieces().every(p=>p[3]<4));
  if(mode.low||mode.night)assert.ok(!light);
  close();
}
for(const kind of ['wood','gravel']){
  const {pieces,levels,close}=create({surface:()=>kind,bank:()=>.45});
  assert.ok(pieces().every(p=>p[3]<4||p[3]===8),'no grass on '+kind);
  assert.ok(levels[0][2]>.8);
  close();
}
{
  // A deck over open water can catch reflected light. Water cannot grow turf.
  const {light,pieces,close}=create({nearby:null,bank:()=>-3,surface:x=>x<0?'wood':'grass'});
  assert.ok(light.visible);assert.equal(pieces().length,0);
  const g=light.geometry;
  for(const i of g.index.array.slice(0,g.drawRange.count))assert.ok(g.attributes.position.getX(i)<0);
  close();
}
for(const opts of [{walkable:()=>false},{floorAt:()=>NaN},{nearby:null},{bank:()=>-4},
                    {floorAt:x=>Math.floor(x/2)*.14}]){
  const {pieces,light,close}=create(opts);
  assert.ok(!light.visible);assert.equal(pieces().length,0);close();
}
console.log('Field air: graded paths, steps, banks, night, quality, clock, bounded streaming and disposal OK');
