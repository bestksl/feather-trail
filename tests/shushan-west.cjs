// Measured side-trail grades, clear viewpoints and tree contact with the
// actual rendered triangles. No network or WebGL context required.
const T=require('../web/three.js'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64})});
const sources=['fishing','green','woodland','ridge','patina','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const S=vm.runInNewContext(sources+';Shushan',{THREE:T,document,atob,matchMedia:()=>({matches:false})});
const scene=new T.Scene(),land=S.create(scene,images,false,1);
const ridge=Array.from({length:855},(_,i)=>[-48-i/2,S.ridgePath(-48-i/2)]);
for(const path of [...S.mapTrails,ridge]){
  let peak=0,length=0;
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[a,b]=path[i],d=Math.hypot(a-x,b-z),n=Math.ceil(d/.10);
    length+=d;
    let prev=S.floor(x,z);
    for(let k=1;k<=n;k++){
      const h=S.floor(x+(a-x)*k/n,z+(b-z)*k/n);
      peak=Math.max(peak,Math.abs(h-prev)*n/d);
      prev=h;
    }
  }
  console.log('Trail',length.toFixed(1),'m, steepest sample',(peak*100).toFixed(1)+'%');
  assert.ok(peak<.28,'abrupt side trail transition');
}
scene.updateMatrixWorld(true);
for(const stop of [12,16,18]){
  const {x,z}=S.stations[stop],y=S.floor(x,z);
  // The crossing must be open at both knee and chest heights. Decorative
  // rails and benches used to go straight through the walking line.
  for(const h of [.48,.91]){
    const ray=new T.Raycaster(new T.Vector3(x-3.25,y+h,z),new T.Vector3(1,0,0),0,6.5);
    assert.ok(!ray.intersectObjects(land.occluders,false).length,'blocked station '+stop);
  }
}
// Find the containing terrain cell and raycast its actual indexed triangles.
const g=scene.children.find(o=>o.geometry?.attributes.shade).geometry;
const {widthSegments:w,heightSegments:h}=g.parameters,p=g.attributes.position;
const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),hit=new T.Vector3();
const vertices=Array.from({length:3},()=>new T.Vector3());
function surface(v){
  let i=0,j=0;
  while(i<w-1&&p.getX(i+1)<v.x)i++;
  while(j<h-1&&p.getZ((j+1)*(w+1))<v.z)j++;
  ray.origin.set(v.x,150,v.z);
  for(const offset of [0,3]){
    vertices.forEach((q,k)=>q.fromBufferAttribute(p,g.index.getX((j*w+i)*6+offset+k)));
    if(ray.intersectTriangle(...vertices,false,hit))return hit.y;
  }
  throw Error('no terrain at '+v.toArray());
}
const trees=land.obstacles.filter(o=>'bark' in o);
const roots=new Set(trees);
const mat=new T.Matrix4(),v=new T.Vector3();
for(const mesh of land.occluders){
  if(!mesh.isInstancedMesh||mesh.geometry.type!=='CylinderGeometry')continue;
  const a=mesh.geometry.attributes.position;
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,mat);
    v.set(0,-.5,0).applyMatrix4(mat);
    // Reject the downward-sloping lateral roots and the wider root flare.
    if(mat.elements[5]<=0)continue;
    const r=Math.hypot(...mat.elements.slice(0,3));
    const tree=trees.find(o=>Math.abs(o.x-v.x)<.006&&Math.abs(o.z-v.z)<.006&&Math.abs(o.r-1.14*r)<.001);
    if(!tree)continue;
    for(let k=0;k<a.count;k++)if(a.getY(k)<0){
      v.fromBufferAttribute(a,k).applyMatrix4(mat);
      assert.ok(v.y<=surface(v)+.001,'open trunk end '+v.toArray());
    }
    roots.delete(tree);
  }
}
assert.ok(trees.length>1000&&!roots.size,'too few tested trees');
console.log('PASS open lookout decks and buried trunk ends',trees.length-roots.size,'of',trees.length);
