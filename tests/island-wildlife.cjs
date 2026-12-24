// Run the simulation against the actual Chaohu shorelines and resting points.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const math=Object.create(Math);
let seed=1388;
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const source=['catalog','laoshanheight','laoshan','wildlife'].map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const {lake,sim}=vm.runInNewContext(source+'\n;({lake:Laoshan,sim:Wildlife})',
  {Math:math,THREE:{},Trail:{perches:()=>[]}});
const cam=(x,z,yaw=0)=>({x,z,y:lake.floor(x,z)+1.62,yaw,w:844,h:390,pitch:-.05,mm:62});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const wide=(p,v)=>{
  const dx=p.x-v.x,dz=p.z-v.z,c=Math.cos(v.yaw),s=Math.sin(v.yaw);
  return Math.abs(dx*c+dz*s)<(dx*s-dz*c)*1.2;
};
const frame=t=>sim.ids().map(id=>sim.sample(id,t));
function begin(low=false){
  sim.reset(6,low);
  sim.step(0,null,cam(-14.5,27,2.03));
  sim.populate(sim.residents[6]);
  assert.equal(sim.ids().length,14);
  for(const [i,id] of [6,15,26,29].entries()){
    const p=sim.sample(id,0);
    assert.deepEqual([p.x,p.y,p.z],[...lake.spots(id)[i]]);
  }
}
const stops=[[0,225],[-88,lake.coast(-88)+4.5],[88,lake.coast(88)+4.5],[0,264],
  [0,91],[0,-48],[lake.towerX-14,-420],[520,-340],[-320,-191]];
for(const [x,z] of [...stops.map(([x,z])=>[x,lake.worldZ(z)]),
  [-131,64],[-78.9,55],[lake.promenadeX(152),152],[-131,-84],[-131,-153],[...lake.courtView]]){
  for(let i=0;i<10;i++){
    begin(i%2===0);
    const viewer=cam(x,z);
    sim.step(.1,null,viewer);
    assert.ok(frame(.1).filter(p=>distance(p,viewer)<30).length>=2,'local flock at '+[x,z]);
  }
}
let flights=0,swims=0;
for(const zoom of [false,true]){
  begin();
  let prev=frame(0);
  for(let i=1;i<=8720;i++){
    const t=i/10,a=.012*(t-344);
    const v=i<=3440?cam(-14.5*Math.max(0,1-t/6),27-t*3267/344):cam(850*Math.sin(a),lake.islandZ+549*Math.cos(a),a);
    v.y=2.4;
    if(zoom)v.mm=600;
    sim.step(t,null,v);
    const next=frame(t);
    next.forEach((p,j)=>{
      const q=prev[j];
      if(p.mode==='swim'){
        swims++;
        assert.ok(!lake.board(p.x,p.z)&&lake.floor(p.x,p.z)<.06);
      }
      if(p.mode==='flight')flights++;
      // A repositioned local bird must be outside the view at both ends.
      // Manual aiming also protects offscreen perches until the lens lowers.
      // i===3441 is the harness camera cut from the ferry track to the island orbit.
      if(distance(p,q)>1&&i!==3441)assert.ok(!zoom&&!wide(q,v)&&!wide(p,v)&&q.mode==='rest');
    });
    prev=next;
  }
}
assert.ok(flights&&swims);
console.log('PASS both banks, island perches, zoom stability, local arrivals and water routes');
