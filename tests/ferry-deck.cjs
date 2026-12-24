// Replay all eight timetables with jitter, plus an unassisted deck walk.
// Only the test VM exposes the timetable; the player never has route controls.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const THREE=require('../web/three.js');
const el={style:{},append(){},setAttribute(){},querySelector(){return el}};
const document={createElement:()=>el,getElementById:()=>el};
const env=vm.createContext({THREE,document,atob,Math,matchMedia:()=>({matches:false})});
const src=name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8');
vm.runInContext(src('laoshanheight')+'\n'+src('laoshan')+'\n'+src('chaohuboat'),env);
const ChaohuBoat=vm.runInContext('ChaohuBoat',env);
const routes=vm.runInContext(src('ferry').replace('return {visit,create','return {routes,visit,create')+'\nFerry.routes',env);
for(const [port,services] of routes.entries())for(const [fast,paths] of services.entries())for(const [i,r] of paths.entries()){
  const v={resume:1,time:0,distance:0},seconds=fast?60:180;
  for(let n=0;!v.done;n++){
    const before=v.distance,dt=[.003,.023,.112,.007,.044][n%5];
    r.advance(v,dt);
    assert(v.distance>=before&&v.distance<=r.length);
    assert(v.speed>=0&&v.speed<=r.ship.speed+.001);
    if(v.astern)assert(!port&&!fast&&v.speed<=2.701&&v.distance<=48);
    if(v.dwell)assert.equal(v.distance,48);
    assert.equal(!!v.done,v.time>=seconds-1e-8);
    assert(n<10000);
  }
  assert.equal(v.time,seconds);
  assert.equal(v.distance,r.length);
  console.log('PASS schedule',port,fast,i,seconds);
}
for(const sign of [-1,1]){
  const d={x:0,z:-routes[0][0][0].ship.seat,level:2};
  function walk(x,z,level){
    let n=0;
    while(Math.hypot(d.x-x,d.z-z)>.06){
      const heading=Math.atan2(x-d.x,d.z-z);
      ChaohuBoat.walkDeck(d,0,1,heading,.033,false);
      if(++n>500)throw Error('deck blocked '+JSON.stringify({d,x,z}));
    }
    if(level)assert.equal(d.level,level);
  }
  walk(sign*3.04,-12,2);walk(sign*3.04,9,2);
  walk(sign*2.3,9.05,2);walk(sign*2.3,12.27,2);
  walk(0,12,2);walk(0,5);assert(d.level>1&&d.level<2);
  for(let i=0;i<30;i++)ChaohuBoat.walkDeck(d,sign,0,0,.05,false);
  assert(Math.abs(d.x)<.85,'stair rail');
  walk(0,5);walk(0,0,1);walk(0,-13.6,1);
  walk(0,-2.7,1);walk(sign*3.06,-2.7,1);
  walk(sign*3.06,8.65,1);walk(sign*1.74,8.65,1);
  walk(sign*1.74,10,1);walk(0,10,1);walk(0,14.6,1);
  walk(0,10,1);walk(sign*1.8,10,1);walk(sign*1.8,2.23,1);
  walk(0,2.23,1);walk(0,9.45,2);walk(-sign*3.1,9,2);
  walk(-sign*3.1,-2.7,2);walk(0,-2.7,2);walk(0,-9.17,2);
  walk(-sign*1.44,-9.17,2);walk(-sign*1.44,-12,2);walk(0,-12,2);
  for(let i=0;i<45;i++)ChaohuBoat.walkDeck(d,0,1,0,.08,false);
  assert(d.z>=-12.49,'bow rail');
  console.log('PASS both decks, cabin, stairs, stern and bow',sign);
}
