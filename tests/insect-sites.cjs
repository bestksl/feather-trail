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
const expanded=process.argv.includes('--expanded');
const sources=['patina','groundcover','fishing','grove','green','woodland','ridge',...(expanded?['kaifuhalls','kaifuforest','kaifu','shushangates','westpark','dashuheight','monkeypark','foothills','dashu','dashuscene']:[]),'shushan','laoshanheight','laoshan','lakebench','laketrees',
  'lake','trail','lowlands','heng','habitat','insects','macrodata','insectsites','macroscene'].map(name=>
    fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const {Heng,Trail,Shushan,Laoshan,Habitat,LakePark,Woodland,MacroField,InsectSites,MacroStage}=vm.runInNewContext(
  sources+'\n;({Heng,Trail,Shushan,Laoshan,Habitat,LakePark,Woodland,MacroField,InsectSites,MacroStage})',
  {THREE:T,TrailGS,document,atob,matchMedia:q=>({matches:mobile&&q.includes('coarse')})});

function check(place,season=1){
  const scene=new T.Scene();
  const land=TrailGS.active?Woodland.create(scene,images,{}):
    place<3?Habitat.create(scene,place,images):place===3?LakePark.create(scene,images):
    place<6?Shushan.create(scene,images,place===5,season):place===7?Heng.create(scene,images):Laoshan.create(scene,images);
  scene.updateMatrixWorld(true);
  const sites=InsectSites.layout(place);
  const ids=MacroField.routes[place];
  assert.equal(new Set(ids).size,10);
  assert.deepEqual(sites.map(p=>p.id),ids);
  const [spawnX,spawnZ]=expanded?[Shushan.stations[22].x,Shushan.stations[22].z]:place===7?[Heng.plan.spawn.x,Heng.plan.spawn.z]:place===6?[-14.5,27]:[0,place>=4?16:place===3?13.9:11.6];
  const distance=p=>Math.hypot(p.x-spawnX,p.z-spawnZ);
  assert.equal(distance(sites[0]),Math.min(...sites.map(distance)));
  if(place===6)assert(Math.hypot(sites[0].x+78,sites[0].z-27)<6.5); // Land end of the gangway.
  else assert(distance(sites[0])>=1.8&&distance(sites[0])<=3.15&&(place===7||expanded?sites[0].z>spawnZ:sites[0].z<spawnZ));

  for(const p of sites){
    const {x,y,z,yaw}=p;
    const note='place '+place+' insect '+p.id+' at '+[x,y,z].join(',');
    for(const q of sites)if(p!==q){
      // Fit opposite verges in the 2.96 m scan while leaving room for a 1.2 m approach.
      assert(Math.hypot(x-q.x,z-q.z)>(TrailGS.active?1.72:5.5),note+' spacing');
    }
    const board=place===7?Math.abs(z+48)<1.8:place===6?Laoshan.board(x,z):place>=4?Shushan.board(x,z):Trail.board(x,z,place);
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
    const ray=new T.Vector3(x,y+p.height,z).sub(eye);
    const cast=new T.Raycaster(eye,ray.clone().normalize(),0,ray.length());
    assert.equal(cast.intersectObjects(land.occluders,true).length,0,note+' sightline');
    if(TrailGS.active){
      // Cut-out ferns don't stop bird AF, but even a single frond can fill
      // a macro frame. Check the central sight line and both margins using
      // the actual instanced geometry, for both mobile and desktop foliage.
      const ferns=scene.children.filter(o=>o.isInstancedMesh&&o.material.alphaTest);
      assert.ok(ferns.length);
      const item=MacroField.species[p.id],tilt=MacroStage.elevation(p.id);
      const height=p.height+item.size*.00018;
      const focus=new T.Vector3(x,y+height,z);
      const distance=.18*(1+item.size/(36*.344))+.15;
      for(const angle of [yaw,yaw-.07,yaw+.07]){
        const axis=new T.Vector3(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt));
        const view=new T.Raycaster(focus,axis,0,distance);
        assert.equal(view.intersectObjects(ferns,true).length,0,note+' obscured by ferns');
      }
    }else{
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
  if(expanded){check(4);check(5,3);continue}
  TrailGS.active=true;
  check(0);
  TrailGS.active=false;
  for(let place=0;place<8;place++){
    if(place===4||place===5)for(let season=0;season<4;season++)check(place,season);
    else check(place);
  }
}
console.log(expanded?'PASS Dashu insects, day and night, desktop and mobile':'PASS 80 insect sites plus fallback forest, desktop and mobile: access, spacing, elevation and line of sight');
