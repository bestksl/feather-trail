// Run against the shipped Three.js without a browser, a GPU or a game session.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../web/three.js');
const source=fs.readFileSync(require.resolve('../web/biomodel.js'),'utf8');
const BioModel=vm.runInNewContext(source+'\nBioModel',{THREE:T});

function checkFans(hull,box){
  const fans=hull.children[0],matrix=new T.Matrix4(),point=new T.Vector3();
  assert.ok(fans.isInstancedMesh&&fans.count===4,'four fans must share one draw');
  // Measure the swept disc, independent of the current blade angle.
  const blade=fans.geometry.attributes.position,skin=hull.geometry.attributes.position;
  let radius=0;
  for(let i=0;i<blade.count;i++)radius=Math.max(radius,Math.hypot(blade.getX(i),blade.getZ(i)));
  const quadrants=new Set();
  for(let i=0;i<fans.count;i++){
    fans.getMatrixAt(i,matrix);
    const hub=new T.Vector3().setFromMatrixPosition(matrix);
    quadrants.add(Math.sign(hub.x)+','+Math.sign(hub.z));
    const r=radius*matrix.getMaxScaleOnAxis();
    assert.ok(r>.045&&r<.16,'rotors must remain compact');
    assert.ok(Math.min(Math.abs(hub.x),Math.abs(hub.z))>r,'overlapping rotor discs');
    const tip=hub.x<0?-box.min.x:box.max.x;
    assert.ok(tip>1.65*(Math.abs(hub.x)+r),'feathered wings must extend well beyond the fans');
    // The guard is part of the opaque airframe, just below the spinning blades.
    // Look for a close-fitting ring in every octant, not just a motor strut.
    const sectors=new Set();
    for(let j=0;j<skin.count;j++){
      point.fromBufferAttribute(skin,j).sub(hub);
      const ratio=Math.hypot(point.x,point.z)/r;
      if(Math.abs(point.y)<r*.5&&ratio>1&&ratio<1.26){
        sectors.add(Math.floor(Math.atan2(point.z,point.x)*4/Math.PI+8)%8);
      }
    }
    assert.equal(sectors.size,8,'missing or mis-scaled fan guard '+i);
  }
  assert.equal(quadrants.size,4,'one motor per quadrant');
}

function checkBowCamera(hull){
  // Check the fixed hull alone. A turning head must not carry the lens.
  const p=hull.geometry.attributes.position;
  const port=new T.Box3(),v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    // The feathered breast ends at -239 mm. Account for its slope.
    if(v.z-.23*(v.y-.08)<-.2395)port.expandByPoint(v);
  }
  const span=port.getSize(v);
  assert.ok(span.x>.018&&span.x<.032&&span.y>.018&&span.y<.032,'small round chest port');
  assert.ok(port.min.z>-.249&&port.min.y>.05&&port.max.y<.11,'flush and above water');
}

for(const kind of ['bird','duck']){
  const bird=kind==='bird',model=BioModel.create(kind),hull=model.children[0];
  const resources=new Set();
  let calls=0,triangles=0;
  // Count full geometry, including the wake even when it is hidden at rest.
  model.traverse(part=>{
    if(!part.isMesh)return;
    const {geometry:g,material:m}=part;
    assert.ok(!Array.isArray(m),'keep each batch single-material');
    resources.add(g);resources.add(m);
    if(m.map)resources.add(m.map);
    if(part.isInstancedMesh)resources.add(part);
    const passes=m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?2:1;
    const vertices=g.attributes.position.count;
    assert.ok(vertices>0);
    for(const [name,a] of Object.entries(g.attributes)){
      assert.equal(a.count,vertices,name);
      assert.ok(a.array.every(Number.isFinite),kind+' non-finite '+name);
    }
    if(g.index)assert.ok(g.index.array.every(n=>n<vertices),'bad vertex index');
    const count=g.index?.count??vertices;
    assert.equal(count%3,0);
    triangles+=passes*(part.isInstancedMesh?part.count:1)*count/3;
    calls+=passes;
  });
  assert.ok(calls<=(bird?2:3),kind+' draws '+calls);
  assert.ok(triangles<=(bird?15500:9800),kind+' triangles '+triangles);

  // The water trail is not part of the vehicle footprint.
  const box=new T.Box3().setFromObject(hull,true),size=box.getSize(new T.Vector3());
  assert.ok(size.x>(bird?1.5:.18)&&size.x<(bird?2.3:.4),kind+' width');
  assert.ok(size.z>.4&&size.z<1.1&&size.y>.18&&size.y<.55,kind+' dimensions');
  if(bird)checkFans(hull,box);
  else checkBowCamera(hull);
  for(const [t,speed,turn,still] of [[0,0,0,true],[.8,0,0,false],[3,bird?12:3.25,-1,false]]){
    BioModel.update(model,t,speed,turn,still);
    model.updateMatrixWorld(true);
    model.traverse(p=>assert.ok(p.matrixWorld.elements.every(Number.isFinite)));
    if(bird)assert.ok(hull.children[0].instanceMatrix.array.every(Number.isFinite));
    else{
      box.setFromObject(hull,true);
      assert.ok(box.min.y<-.01&&box.max.y>.15,'duck must straddle the waterline');
    }
  }
  // Three.js sends one dispose event per resource, including shared materials.
  const releases=new Map();
  for(const r of resources)r.addEventListener('dispose',()=>releases.set(r,(releases.get(r)||0)+1));
  BioModel.dispose(model);
  assert.equal(model.children.length,0);
  for(const r of resources)assert.equal(releases.get(r),1,kind+' '+r.type+' disposal');
  console.log('PASS',kind,{calls,triangles,resources:resources.size});
}
