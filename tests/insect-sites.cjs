'use strict';
// Build the real collision geometry without a GPU. Texture drawing and
// rendering of the Gaussian splats have no bearing on the walkable surface.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64})});
let mobile=false;
const TrailGS={active:false,attach:()=>({dispose(){}}),liftAt:()=>0};
const sources=['grove','green','woodland','ridge','shushan','laoshan','lakebench','laketrees',
  'lake','trail','habitat','insects','macrodata','insectsites'].map(name=>
    fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const {Trail,Shushan,Laoshan,Habitat,LakePark,Woodland,MacroField,InsectSites}=vm.runInNewContext(
  sources+'\n;({Trail,Shushan,Laoshan,Habitat,LakePark,Woodland,MacroField,InsectSites})',
  {THREE:T,TrailGS,document,atob,matchMedia:q=>({matches:mobile&&q.includes('coarse')})});

function check(place,season=1){
  const scene=new T.Scene();
  const land=TrailGS.active?Woodland.create(scene,images,{}):
    place<3?Habitat.create(scene,place,images):place===3?LakePark.create(scene,images):
    place<6?Shushan.create(scene,images,place===5,season):Laoshan.create(scene,images);
  scene.updateMatrixWorld(true);
  const sites=InsectSites.layout(place);
  assert.deepEqual(sites.map(p=>p.id),MacroField.routes[place]);
  const [spawnX,spawnZ]=place===6?[-.35,199.9]:[0,place>=4?16:place===3?13.9:11.6];
  const distance=p=>Math.hypot(p.x-spawnX,p.z-spawnZ);
  assert.equal(distance(sites[0]),Math.min(...sites.map(distance)));
  if(place===6)assert(distance(sites[0])<6.5); // Spawn is on the pier.
  else assert(distance(sites[0])>=1.8&&distance(sites[0])<=2.7&&sites[0].z<spawnZ);

  for(const p of sites){
    const {x,y,z,yaw}=p;
    const note='place '+place+' insect '+p.id+' at '+[x,y,z].join(',');
    for(const q of sites)if(p!==q){
      assert(Math.hypot(x-q.x,z-q.z)>(TrailGS.active?3:5.5),note+' spacing');
    }
    const board=place===6?Laoshan.board(x,z):place>=4?Shushan.board(x,z):Trail.board(x,z,place);
    assert(!board,note+' on decking');
    assert.equal(y,Trail.floor(x,z,place));
    // Check the same footprint as World.clear, including the approach from
    // the path. A clear point alone can be boxed in by other obstacles.
    for(let i=0;i<=10;i++){
      const u=x+Math.sin(yaw)*i*.12,v=z+Math.cos(yaw)*i*.12;
      assert(Trail.walkable(u,v,place),note+' off-trail');
      assert(land.obstacles.every(o=>Math.hypot(u-o.x,v-o.z)>o.r+.24),note+' blocked');
    }
    const eye=new T.Vector3(x+Math.sin(yaw)*.32,y+.48,z+Math.cos(yaw)*.32);
    const ray=new T.Vector3(x,y+.16,z).sub(eye);
    const cast=new T.Raycaster(eye,ray.clone().normalize(),0,ray.length());
    assert.equal(cast.intersectObjects(land.occluders,true).length,0,note+' sightline');
    if(!TrailGS.active){
      // Check the rendered terrain too. The island in particular has a
      // coarse mesh, so the analytic ground height can differ at the shore.
      cast.set(new T.Vector3(x,y+1,z),new T.Vector3(0,-1,0));cast.far=1.1;
      const ground=cast.intersectObjects(scene.children,true).find(hit=>hit.object.isMesh&&hit.object.material.depthWrite);
      assert(ground&&Math.abs(ground.point.y-y)<.012,note+' rendered surface');
    }
  }
  land.dispose?.();
}
for(mobile of [false,true]){
  TrailGS.active=true;
  check(0);
  TrailGS.active=false;
  for(let place=0;place<7;place++){
    if(place===4||place===5)for(let season=0;season<4;season++)check(place,season);
    else check(place);
  }
}
console.log('PASS 35 insect sites plus fallback forest, desktop and mobile: access, spacing, elevation and line of sight');
