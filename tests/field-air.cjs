// Exercise the actual Three buffers without a DOM, GPU or an audio device.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('../web/three.js');
const draw=new Proxy({},{get:()=>()=>draw});
const document={createElement:()=>({getContext:()=>draw})};
const src=['groundcover','fieldair'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const FieldAir=vm.runInNewContext(src+';FieldAir',{document});
let queries=0;
const trees=(_x,_z,_u,_v,add)=>{
  const oak={x:0,z:0,r:.39,bark:[0,2.7,0,.34]};
  add(oak);add(oak);
};
function create(opts={},fish){
  const scene=new T.Scene(),cam={x:0,y:1.62,z:0,mm:62},levels=[];
  const air=FieldAir.create({T,scene,walkable:()=>true,nearby:trees,
    floorAt:(x,z)=>{queries++;return .055*x+.02*z},surface:()=>'grass',...opts});
  const [verge,light,drift]=scene.children;
  const tick=(t,capture=false,slow=false)=>air.tick(cam,t,capture,{breeze:(...args)=>levels.push(args)},slow,fish);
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
  return {tick,stir:air.stir,close,cam,levels,pieces,verge,light,drift,get woodland(){return air.woodland}};
}
{
  let scans=0;
  const nearby=(x,z,u,v,add)=>{
    scans++;
    for(const dx of [-2,2])add({x:dx,z:0,r:.2,isTree:true});
  };
  const path=create({night:true,nearby});
  assert.equal(path.woodland,1,'moonbeams use the same woods as sunlight');
  path.cam.x=8-.001;path.tick(1);
  const before=path.woodland;
  assert.ok(before>0&&before<1,'soft forest edge');
  path.cam.x=8+.001;path.tick(2);
  assert.ok(Math.abs(before-path.woodland)<.002,'no jump across cells');
  const n=scans;
  for(let i=1;i<20;i++){path.cam.x=8+i*.09;path.tick(2+i*.01)}
  assert.equal(scans,n,'reuse the tree index while moving within a cell');
  path.cam.x=32;path.tick(3);assert.equal(path.woodland,0);
  path.close();
  const posts=(x,z,u,v,add)=>{for(const dx of [-2,2])add({x:dx,z:0,r:.18,top:7})};
  for(const [opts,value] of [[{},0],[{nearby:posts},0],[{nearby:posts,treeTops:true},1],[{low:true,nearby},0]]){
    const trial=create(opts);assert.equal(trial.woodland,value);trial.close();
  }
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
{
  const open=create({bank:()=>3}),shaded=create({bank:()=>3,shadedGround:true});
  const a=open.light.geometry.attributes.cover,b=shaded.light.geometry.attributes.cover;
  let lit=0;
  for(let i=0;i<a.count;i++){
    if(a.getX(i)<=0)continue;
    lit++;
    assert.ok(b.getX(i)<=a.getX(i)*.25);
    assert.equal(b.getY(i),a.getY(i),'shore light should remain independent');
  }
  assert.ok(lit>0);open.close();shaded.close();
}
for(const mode of [{night:true},{low:true},{reduced:true},{season:3}]){
  const {verge,light,drift,pieces,tick,close}=create(mode);
  assert.equal(drift,undefined,'inactive airborne detail must not allocate an atlas');
  tick(7);
  assert.ok(!pieces().some(p=>p[3]===8));
  if(mode.reduced)assert.equal(verge.material.uniforms.seconds.value,0);
  if(mode.season===3)assert.ok(pieces().every(p=>p[3]<4));
  if(mode.low||mode.night)assert.ok(!light);
  close();
}
{
  const {drift,verge,tick,cam,close}=create({season:0,meadow:true,bank:(x,z)=>Math.abs(z)+1});
  assert.equal(drift.material.uniforms.seconds,verge.material.uniforms.seconds);
  assert.ok(!drift.material.depthWrite&&drift.material.depthTest);
  const g=drift.geometry,a=g.attributes.origin;
  const snapshot=()=>Array.from({length:g.instanceCount},(_,i)=>[a.getX(i),a.getY(i),a.getZ(i),a.getW(i)]);
  const initial=snapshot(),v=a.version,q=queries;
  const bodies=initial.filter(p=>Math.floor(p[3])===2);
  assert.ok(bodies.length>0&&initial.some(p=>Math.floor(p[3])===1));
  for(const [x,y,z,w] of bodies){
    assert.ok(Math.abs(z)<4,'dragonfly outside bank');
    for(let i=1;i<=4;i++)assert.ok(initial.some(p=>p[0]===x&&p[1]===y&&p[2]===z&&p[3]===w+i));
  }
  for(let i=0;i<240;i++)tick(i/120);
  assert.equal(a.version,v);assert.equal(queries,q);
  tick(2,true);assert.equal(drift.visible,false);
  tick(2);assert.equal(drift.visible,true);
  cam.mm=560;tick(2.5);assert.equal(drift.visible,false);
  cam.mm=62;tick(3,false,true);assert.equal(drift.visible,false);
  cam.x=8;tick(4);
  assert.deepEqual(snapshot().filter(p=>Math.hypot(p[0]-4,p[2])<6).sort(),
    initial.filter(p=>Math.hypot(p[0]-4,p[2])<6).sort(),'overlap must stay planted');
  cam.x=0;tick(5);assert.deepEqual(snapshot(),initial);
  close();
}
{
  const open=create({meadow:true,nearby:null});
  assert.ok(open.pieces().some(p=>p[3]>=4&&p[3]<8));
  const g=open.drift.geometry;
  assert.ok(g.instanceCount>0&&g.instanceCount<=g.attributes.origin.count);
  for(let i=0;i<g.instanceCount;i++)assert.equal(Math.floor(g.attributes.origin.getW(i)),0);
  open.close();
}
{
  // Ground-feeding birds keep a cropped lane. Planting cannot shift or
  // rescan possible feeding sites when the viewer just turns or zooms.
  const plain=create({meadow:true,nearby:null});
  let scans=0;
  const feeding=[[0,0],[5,3]];
  feeding[Symbol.iterator]=function(){scans++;return Array.prototype.values.call(this)};
  const plot=create({meadow:true,nearby:null,feeding});
  assert.deepEqual(plot.pieces(),plain.pieces(),'clipping grass must preserve placement');
  const {shape,anchor}=plot.verge.geometry.attributes,uncut=plain.verge.geometry.attributes.shape;
  let close=0,margin=0,far=0;
  plot.pieces().forEach(([x,,z],i)=>{
    const d=Math.min(Math.hypot(x,z),Math.hypot(x-5,z-3));
    if(d<1.6){close++;assert.ok(shape.getY(i)<=.131)}
    else if(d>3.3){far++;assert.equal(shape.getY(i),uncut.getY(i))}
    else if(shape.getY(i)<uncut.getY(i))margin++;
  });
  assert.ok(close&&margin&&far&&scans>0&&scans<=19*19);
  const reads=scans,v=anchor.version;
  for(let j=1;j<=15;j++){plot.cam.mm=62+j*12;plot.tick(j/30)}
  assert.equal(scans,reads);assert.equal(anchor.version,v);
  plain.close();plot.close();
}
{
  // A smooth grassy hillside may be too steep for projected light. A
  // stair with the same slope at the four corners must stay completely bare.
  const hillside=create({meadow:true,floorAt:(x,z)=>.29*x-.14*z});
  const blades=hillside.pieces();
  assert.ok(blades.length>500&&blades.every(([x,y,z,k])=>
    k>=4&&k<8&&Math.abs(y-(.29*x-.14*z-.031))<.001));
  assert.equal(hillside.light.visible,false);
  hillside.close();
  const stairs=create({meadow:true,floorAt:x=>x<23?.3*x:Math.floor(x/2)*.6});
  assert.ok(stairs.pieces().length>0);
  stairs.cam.x=76;stairs.tick(2);
  assert.equal(stairs.pieces().length,0,'recycled meadow cells retained roots on steps');
  stairs.close();
}
{
  // A stone forecourt is wider than the road centreline. Even its edges
  // must stay clear of grass, while litter and dapple may still reach it.
  const trial=create({floorAt:(x,z,contact)=>{
    if(contact)contact.paved=x<4;
    return 0;
  }});
  const grass=trial.pieces().filter(p=>p[3]>=4&&p[3]<8);
  assert.ok(grass.length&&grass.every(p=>p[0]>4));
  assert.ok(trial.pieces().some(p=>p[0]<4&&p[3]<4));
  trial.close();
}
{
  // No light discontinuity across any exposed edge, including interior holes.
  const {cam,tick,light,close}=create({walkable:(x,z)=>Math.hypot(x-2,z-1)>2.4});
  const {attributes:{cover},index,drawRange}=light.geometry;
  for(const x of [0,2,4,-4]){
    cam.x=x;tick(1,true);
    const neighbours=new Uint8Array(225);
    for(let k=0;k<drawRange.count;k+=6)
      for(const v of [k,k+1,k+2,k+5])neighbours[index.getX(v)]++;
    assert.ok(neighbours.some((n,i)=>n===4&&cover.getX(i)>0));
    for(let i=0;i<225;i++)if(neighbours[i]<4)
      assert.equal(cover.getX(i)+cover.getY(i),0,'exposed light edge must fade to zero');
    assert.equal(cover.getX(225),-1,'reserved ripple vertices stay intact');
  }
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
{
  const {cam,tick,close,verge,stir}=create();
  const {downwash,tread}=verge.material.uniforms;
  tick(4);
  const count=queries,version=verge.geometry.attributes.anchor.version;
  stir(40,undefined,1);stir(0,8,1,4,true);
  assert.equal(queries,count);assert.ok(tread.value.w<0&&downwash.value.w<0);
  stir(2,undefined,1);stir(2.1,undefined,1,4.36);
  assert.equal(queries,count+1,'one contact per stride');
  assert.deepEqual(tread.value.toArray(),[2,.13,1,4]);
  stir(2,0,1,4,true);stir(4,0,2,4.1,true);
  assert.deepEqual(downwash.value.toArray(),[2,0,1,4]);
  tick(5,false,true);stir(2,undefined,1);
  cam.mm=500;tick(6);stir(1,0,0,6,true);
  assert.equal(queries,count+1);assert.equal(downwash.value.w,4);
  tick(0);assert.ok(downwash.value.w<0&&tread.value.w<0);
  assert.equal(version,verge.geometry.attributes.anchor.version);
  close();
}
{
  // A real school transform should add at most two triangles in the
  // existing draw. A capture at the same time cannot move the centre.
  const fish=new T.InstancedMesh(new T.BufferGeometry(),new T.MeshBasicMaterial(),80);
  const move=(k,x)=>fish.setMatrixAt(k,new T.Matrix4().makeTranslation(x,.018,3));
  for(let k=0;k<80;k++)move(k,40);
  move(27,5);fish.instanceMatrix.needsUpdate=true;
  const {cam,tick,close,light}=create({bank:x=>4-x},fish);
  const g=light.geometry,base=g.drawRange.count,v=g.index.version;
  const ring=light.material.uniforms.ripple.value;
  assert.equal(ring.w,-1,'bounded scan cannot reach fish #27 on first tick');
  tick(2,true);assert.equal(ring.w,-1);
  tick(2);assert.ok(Math.abs(ring.y-.030)<.0001);
  assert.equal(g.drawRange.count,base+6);assert.equal(ring.x,5);
  move(27,11);tick(2.4,true);
  assert.equal(ring.x,5);assert.ok(ring.w>0&&ring.w<1);
  tick(2.4,false,true);assert.ok(!light.visible);
  cam.mm=300;tick(2.5);assert.equal(g.drawRange.count,base);
  cam.mm=62;tick(4);assert.equal(g.drawRange.count,base);
  assert.equal(g.index.version,v,'no GPU mesh upload for a ring');
  tick(0);assert.equal(ring.w,-1);
  close();
  move(1,5);move(27,40);
  for(const opt of [{bank:()=>2},{surface:()=>'wood'},{bank:x=>4.65-x},{reduced:true}]){
    const trial=create({bank:()=>-1,...opt},fish);
    trial.tick(3);
    assert.equal(trial.light.material.uniforms.ripple.value.w,-1);
    trial.close();
  }
  fish.dispose();fish.geometry.dispose();fish.material.dispose();
}
console.log('Field air: graded paths, steps, banks, night, quality, clock, bounded streaming and disposal OK');
