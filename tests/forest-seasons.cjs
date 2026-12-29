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
  park.create(scene,images,false,season);
  let crowns=0,far=0,tips=0;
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
    }else if(m.name==='远林'){
      far+=m.count;
      assert.equal(m.geometry.attributes.position.count,4);
    }
  }
  if(season!==3)assert.ok(tips>0,'no offset sprays registered on their parent tree');
  console.log({season,trees:roots.length,crowns,far,tips});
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
