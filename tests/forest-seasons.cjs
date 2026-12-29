// node tests/forest-seasons.cjs
// Compare actual instance positions, independently of rendering and texture loading.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={getElementById:()=>({}),createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const code=['catalog','wildlife','flight','world','trail','fishing','green','groundcover','woodland','ridge',
  'patina','kaifuhalls','kaifuforest','kaifu','shushangates','westpark','dashuheight','monkeypark','foothills',
  'foothills5','dashu','dashu5data','dashu5','dashuscene','dashu5gates','dashu5polish','forestlod','dashu5scene',
  'shushan','parkroute'].map(n=>fs.readFileSync(require.resolve('../web/'+n+'.js'),'utf8')).join('\n');
function sample(season){
  let seed=2085;
  const math=Object.create(Math);
  math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const park=vm.runInNewContext(code+'\nShushan',{window:{},THREE,Math:math,URLSearchParams,
    location:{search:'?map=shushan'},atob,document,matchMedia:q=>({matches:q.includes('coarse')})});
  assert.ok(park.v5);
  const scene=new THREE.Scene(),roots=[];
  const land=park.create(scene,images,false,season);
  let crowns=0,far=0,tips=0,rim=0,visible=0,ponds=0,added=0,chords=0;
  for(const m of scene.children){
    if(m.name==='乔木'){
      const data=m.instanceMatrix.array;
      for(let i=0;i<m.count;i++)roots.push(data[i*16+12]+','+data[i*16+14]);
    }else if(m.name==='林冠'){
      crowns+=m.count;
      assert.equal(m.geometry.attributes.position.count,9);
      const anchor=m.geometry.attributes.trunkXZ;
      assert.equal(anchor.count,m.count);
      const data=m.instanceMatrix.array;
      for(let i=0;i<m.count;i++){
        const dx=data[i*16+12]-anchor.getX(i),dz=data[i*16+14]-anchor.getY(i);
        if(dx*dx+dz*dz>1)tips++;
      }
    }else if(m.name==='水岸'){
      const {x,y,z}=m.position,verts=m.geometry.attributes.position;
      const lake=park.lakes.find(l=>l.x===x&&l.z===z);
      assert.ok(lake,'water mesh without a surveyed basin');
      ponds++;
      // The last ring must reach land. A submerged outer edge used to
      // expose the sunken bed. A raised lip must also leave the inlet open.
      const count=lake.radial.length*4;
      for(let j=1;j<=count;j++){
        const dx=verts.getX(j),dz=-verts.getY(j),d=Math.hypot(dx,dz);
        // A collapsed vertex is (0,0), so atan2 would lose the survey bearing.
        const angle=-2*Math.PI*(j-1)/count;
        const radius=lake.edge(angle);
        if(radius<.01){assert.ok(d<.02,'filled a missing sector');continue}
        assert.ok(d>=radius-.001&&d<=radius+9.001,'unexpected water extent');
        const h=land.terrainAt(x+dx,z+dz);
        assert.ok(h>=y-.03,'exposed lake edge '+[x,z,j,y-h]);
        const k=.92*radius/d;
        if(land.terrainAt(x+k*dx,z+k*dz)<y+.02)visible++;
        rim++;
      }
      // Check the actual boundary, including halfway across each segment.
      // Testing only the survey rays missed cuts through the submerged bed.
      const edge=new Map(),index=m.geometry.index.array;
      for(let i=0;i<index.length;i+=3){
        for(let n=0;n<3;n++){
          const a=index[i+n],b=index[i+(n+1)%3];
          if(!a||!b)continue;
          const key=Math.min(a,b)*verts.count+Math.max(a,b);
          if(edge.has(key))edge.delete(key);
          else edge.set(key,[a,b]);
        }
      }
      assert.ok(edge.size>=lake.radial.filter(r=>r>0).length,'missing shoreline');
      for(const [i,j] of edge.values()){
        const a=verts.getX(i),b=verts.getY(i),u=verts.getX(j)-a,v=verts.getY(j)-b;
        const steps=Math.max(season===1?40:8,Math.ceil(Math.hypot(u,v)/.12));
        for(let n=1;n<steps;n++){
          const h=land.terrainAt(x+a+u*n/steps,z-b-v*n/steps);
          chords++;
          assert.ok(h>=y-.01,'exposed bank between rays '+[x,z,i,j,y-h]);
        }
      }
      for(let i=count+1;i<verts.count;i++){
        const u=x+verts.getX(i),v=z-verts.getY(i);
        assert.ok(park.trail(u,v,true)>=.35&&land.terrainAt(u,v)>y,'shore cut into path');
      }
      added+=verts.count-count-1;
    }else if(m.name==='远林'){
      far+=m.count;
      assert.equal(m.geometry.attributes.position.count,4);
    }
  }
  if(season!==3)assert.ok(tips>0,'no offset sprays registered on their parent tree');
  assert.equal(ponds,park.lakes.length);
  assert.ok(rim>10000&&visible>rim*.98,'bank filled an inlet');
  assert.ok(added<rim*.05,'excessive bank geometry');
  console.log({season,trees:roots.length,crowns,far,tips,ponds,rim,visible,added,chords});
  land.dispose();
  return {roots:roots.sort(),crowns,far};
}
const summer=sample(1);
assert.ok(summer.roots.length>30000&&summer.far>0);
for(const season of [0,2,3]){
  const other=sample(season);
  assert.equal(other.roots.length,summer.roots.length);
  const changed=other.roots.findIndex((root,i)=>root!==summer.roots[i]);
  assert.equal(changed,-1,'trunk moved in season '+season+' at '+summer.roots[changed]);
  assert.equal(other.far,summer.far);
  if(season===3)assert.ok(other.crowns<summer.crowns,'winter keeps every leaf');
  else assert.equal(other.crowns,summer.crowns);
}
console.log('PASS fixed forest positions and seasonal foliage');
