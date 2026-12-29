// Test the rendered claws, stiff tail and actual bill on the full and
// compact mesh. Use independent Three.js raycasts for the scanned trunks.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('../web/three.js'),sharp=require('sharp'),window={addEventListener(){}};
const src=n=>fs.readFileSync('web/'+n+'.js','utf8');
const code=['files','catalog','wildlife','flight','world','green','grove','gaussian','woodland'].map(src).join('\n')
  .replace('  let flightCenter,attention;', '  let flightCenter,attention;window.probe={images,masksFor,masks,eyes};');
const {F,W,world,Woodland,TrailGS}=vm.runInNewContext(code+
  '\n;({F:BirdFlight,W:Wildlife,world:World,Woodland,TrailGS})',
  {THREE:T,window,atob,SceneQuality:{},document:{getElementById:()=>({})},matchMedia:()=>({matches:false})});
const {images,masksFor,masks,eyes}=window.probe,cam={w:844,h:390};
const camera=new T.PerspectiveCamera(38,2,.01,180);
const species=world.birds.filter(b=>W.behavior(b.id).key==='bark');
const center=(rig,start,n,length)=>{
  const a=new T.Vector3(),b=new T.Vector3(),p=rig.geometry.attributes.position;
  for(let i=0;i<n;i++)a.add(b.fromBufferAttribute(p,start+i));
  return a.multiplyScalar(length/n).applyQuaternion(rig.q).add(rig.origin);
};
function actor(id,profile,angle){
  const [x,y,z,r]=profile;
  const at=Object.assign([x+r*Math.cos(angle),y,z+r*Math.sin(angle)],{trunk:[x,z],bole:r,profile});
  return {id,phase:.753,landed:0,face:1,size:1,look:30,span:1,stretch:.01,at};
}
function distance(v,profile){
  const [x,y,z,r,sx=0,sz=0,taper=0,n=0,rotation=0]=profile;
  const h=v.y-y,u=v.x-x-h*sx,w=v.z-z-h*sz;
  if(!n)return Math.hypot(u,w)-r-taper*h;
  let side=-Infinity;
  for(let j=0;j<n;j++){
    const a=(2*j+1)*Math.PI/n+rotation;
    side=Math.max(side,u*Math.sin(a)+w*Math.cos(a));
  }
  return side-(r+taper*h)*Math.cos(Math.PI/n);
}
(async()=>{
  let grips=0,strikes=0,frames=0,maxGap=0,scans=0,maxScanGap=0;
  const profiles=[[0,1.8,-4,.19],[0,1.8,-4,.128,0,0,-.015,6,.49],[0,1.8,-4,.25,.08,-.04,-.025,7]];
  const periods=new Set();
  for(const bird of species){
    const {id,length}=bird;
    images[id]=await sharp('web/assets/'+id+'.webp').metadata();await masksFor(id,images[id]);
    for(const compact of [true,false]){
      const rig=F.climber(bird,images[id],masks[id],eyes[id],compact);
      const attr=rig.geometry.attributes.position,n=compact?7:14;
      assert.ok(attr.count<=(compact?410:1300),'budget '+id+' '+attr.count);
      assert.equal(attr.count,rig.geometry.attributes.uv.count);
      assert.ok(rig.geometry.index.array.every(k=>k<attr.count));
      for(const profile of profiles){
        const a=actor(id,profile,.45);
        camera.position.set(-.71,1.89,-3);camera.lookAt(...a.at);camera.updateMatrixWorld();
        let fixed,free=0,peak=0,release=0;
        for(let i=0;i<540;i++){
          const t=i/60,p=W.sample(id,t,a),g=p.climb;
          const f=rig.pose(p,camera,cam,1100,length);
          assert.ok(f.visible&&f.eye.every(Number.isFinite),'projection '+[id,i]);
          frames++;
          if(g.reach>.7){
            const lift=distance(center(rig,rig.feetStart+6*rig.knot,rig.knot,length),profile);
            release=Math.max(release,lift/length);
          }
          if(g.reach){fixed=null;continue;}
          if(!fixed)fixed=attr.array.slice(3*rig.feetStart);
          for(let leg=0;leg<2;leg++){
            const start=3*rig.knot*(3+19*leg),end=start+3*16*rig.knot;
            assert.deepEqual(attr.array.subarray(3*rig.feetStart+start,3*rig.feetStart+end),fixed.subarray(start,end),'toe moved during volley');
          }
          if(i%15===0){
            const tail=center(rig,rig.neck-n,n,length);
            assert.ok(Math.abs(distance(tail,profile))<.002,'tail not braced');
            const toes=rig.knot;
            for(let leg=0;leg<2;leg++)for(let toe=0;toe<4;toe++){
              const start=rig.feetStart+toes*(19*leg+6+toe*4);
              const v=center(rig,start,toes,length);
              const error=Math.abs(distance(v,profile));
              maxGap=Math.max(maxGap,error);grips++;
              assert.ok(error<.00001,'grip '+[id,leg,toe,i,error]);
              assert.equal(v.y>rig.origin.y+(leg?.042:-.042)*length,toe<2);
            }
          }
          if(g.strike>.97){
            const gap=distance(rig.bill,profile);
            assert.ok(Math.abs(gap)<.002,'missed strike '+[id,i,gap]);
            const tip=center(rig,rig.feetStart-n,n,length);
            assert.ok(tip.distanceTo(rig.bill)<.000005,'bill marker disagrees with geometry');
            strikes++;peak++;
            if(!compact&&profile===profiles[0]&&peak===1)periods.add(i);
          }
          if(g.strike===0&&distance(rig.bill,profile)>.008)free++;
          if(i%44===0){
            const vertices=attr.array.slice();
            rig.pose(W.sample(id,t+.079,a),camera,cam,1100,length);
            const same=rig.pose(W.sample(id,t,a),camera,cam,1100,length);
            assert.deepEqual(f.eye,same.eye);assert.deepEqual(attr.array,vertices);
          }
        }
        assert.ok(free>40&&peak>0&&release>.024,'missing strike, recoil or lift '+[id,free,peak,release]);
      }
      rig.geometry.dispose();
    }
  }
  assert.equal(species.length,5);assert.ok(periods.size>=3);
  TrailGS.attach=()=>({dispose(){}});
  const scene=new T.Scene(),data=new Proxy({},{get:()=>({width:20,height:20})});
  const field=Woodland.create(scene,data,cam);
  scene.updateMatrixWorld();
  for(const {id} of species){
    const b=world.birds[id],rig=F.climber(b,images[id],masks[id],eyes[id],false);
    const ray=new T.Raycaster(),normal=new T.Vector3(),origin=new T.Vector3();
    for(let i=0;i<8;i++){
      const profile=field.obstacles[i].bark;
      const [x,y,z]=profile;
      const angle=Math.atan2(11.6-z,-x)+(x>0?-.98:.98);
      const a=actor(id,profile,angle);
      for(const face of [-1,1])for(const t of [0,3.43,3.95,4.45]){
        a.face=face;
        const p=W.sample(id,t,a);
        camera.position.set(p.x,p.y,p.z+1.4);camera.lookAt(p.x,p.y,p.z);camera.updateMatrixWorld();
        rig.pose(p,camera,cam,1000,b.length);
        normal.set(1,0,0).applyQuaternion(rig.q);
        for(const toe of [0,1,2,3,4,5,6,7]){
          const v=center(rig,rig.feetStart+rig.knot*(6+(toe>=4?19:0)+(toe%4)*4),rig.knot,b.length);
          origin.copy(v).addScaledVector(normal,-.05);
          ray.set(origin,normal);ray.far=.12;
          const hit=ray.intersectObject(field.occluders[i],false)[0];
          assert.ok(hit,'toe missed scanned stem '+[i,t,toe]);
          maxScanGap=Math.max(maxScanGap,Math.abs(hit.distance-.05));scans++;
        }
      }
    }
    rig.geometry.dispose();
  }
  field.dispose();
  assert.ok(maxScanGap<.00001,'scanned stem gap '+maxScanGap);
  console.log('PASS',{frames,grips,strikes,maxGap,scans,maxScanGap});
})().catch(e=>{console.error(e);process.exitCode=1});
