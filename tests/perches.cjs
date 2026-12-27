// Raycast the real landing surfaces, without creating WebGL or painting
// canvas textures. Run with node tests/perches.cjs from the project root.
const T=require('../web/three.js'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../web',name));
let mobile=false;
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const files=['patina','groundcover','fishing','green','woodland','trail','lowlands','laketrees','lakebench','lake','ridge','shushan','canopy','habitat','grove','gaussian'];
const raw=Buffer.concat(['grove','grove2','grove3'].map(n=>read('assets/'+n+'.gs')));
const {GROVE,TrailGS,Trail,Shushan,LakePark,Habitat}=vm.runInNewContext(
  files.map(name=>read(name+'.js')).join('\n')+'\n({GROVE,TrailGS,Trail,Shushan,LakePark,Habitat})',
  {document,atob,THREE:T,matchMedia:()=>({matches:mobile}),SceneQuality:{level:'high'},window:{XY_GS:raw,XUNYU_ASSETS:{},addEventListener(){}},performance});
const images=new Proxy({},{get:()=>({width:40,height:40})});
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.35);
function scan(site){
  const scene=new T.Scene();
  const land=site>=4?Shushan.create(scene,images,site===5,site===5?3:1):
    site===3?LakePark.create(scene,images):Habitat.create(scene,site,images);
  scene.updateMatrixWorld(true);
  const points=site>=4?[10,28,18,20,0].flatMap(id=>Shushan.spots(id)):Trail.perches(site);
  assert.equal(points.length,[16,16,219,103,50,50][site]);
  let max=0;
  for(const [x,y,z] of points){
    ray.ray.origin.set(x,y+.175,z);
    const [hit]=ray.intersectObjects(land.occluders,false);
    assert.ok(hit,'empty perch at '+[site,x,y,z]);
    const error=Math.abs(hit.point.y-y);
    assert.ok(error<.005,'landing gap of '+error+' m at '+[site,x,y,z]);
    max=Math.max(max,error);
  }
  console.log(site,mobile?'mobile':'desktop',points.length,'max error',(max*1000).toFixed(2),'mm');
  land.dispose?.();
}

// Read the decoded GPU upload to make sure the branch and the perch
// remain aligned on both sides of the talons, at all three detail levels.
function checkSplats(){
  const scene=new T.Scene(),renderer=TrailGS.attach(scene);
  const material=scene.children[0].material;
  const pos=new Float32Array(material.uniforms.ellipsoids.value.image.data.buffer);
  assert.ok(pos.length>=GROVE.count*8,'all three Gaussian detail levels must be decoded');
  const camera=new T.PerspectiveCamera(50,1,.046,165);
  camera.position.z=11;camera.updateMatrixWorld();
  for(const lens of [false,true,false]){
    renderer.tick(camera,1080,720,lens);
    assert.equal(material.depthWrite,lens);
  }
  const logs=GROVE.groups.filter(g=>g.label==='dead_tree_trunk');
  assert.equal(logs.length,18);
  for(let i=0;i<6;i++){
    const [x,y,z]=GROVE.perches[i];
    const axis=new T.Vector3(...GROVE.stems[i*10+9].slice(3,6))
      .sub(new T.Vector3(...GROVE.stems[i*10].slice(0,3)));
    axis.y=0;axis.normalize();
    const upper=[-Infinity,-Infinity,-Infinity];
    for(let level=0;level<3;level++){
      const {offset,count}=logs[6*level+i];
      for(let j=offset;j<offset+count;j++){
        const s=axis.x*(pos[8*j]-x)+axis.z*(pos[8*j+2]-z),cell=1+Math.round(s/.05);
        if(cell>=0&&cell<3)upper[cell]=Math.max(upper[cell],pos[8*j+1]-y);
      }
      // Preview discs are widened, so their sample centres can lie further
      // from the actual silhouette than in either gameplay quality mode.
      const tolerance=level===0?.024:.008;
      assert.ok(upper.every(v=>Math.abs(v)<tolerance),'branch '+i+' LOD '+level+' upper profile '+upper);
    }
  }
  renderer.dispose();
  console.log("GS depth toggles and six branch profiles at three detail levels passed");
}
checkSplats();
for(mobile of [false,true])for(const site of [0,1,2,3,4,5])scan(site);
