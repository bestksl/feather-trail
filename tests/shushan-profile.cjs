// node tests/shushan-profile.cjs [archived-web-directory]
// Supplying a comparison build reports the same measurements without new limits.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),T=require('../web/three.js');
const dir=process.argv[2]||'web';
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const code=['fishing','green','woodland','trail','ridge','patina','shushan','catalog','wildlife']
  .map(f=>fs.readFileSync(dir+'/'+f+'.js','utf8')).join('\n');
const {Shushan:S,Wildlife:W}=vm.runInNewContext(code+';({Shushan,Wildlife})',
  {THREE:T,document,atob,matchMedia:()=>({matches:false}),LiveRoom:{self:null}});
const field=S.create(new T.Scene(),images,false,1),h=S.floor;
const summit=S.route.findIndex(([x,z])=>x===-48&&z===0);
assert.ok(summit>0);
const round=x=>+x.toFixed(3);

// Distances are horizontal. Interpolate the upper endpoint of every window
// rather than rounding the window to a whole number of route samples.
function grade(pts,w){
  let max=0,start=0,j=1;
  for(let i=0;i<pts.length;i++){
    const target=pts[i][0]+w;
    while(j<pts.length&&pts[j][0]<target)j++;
    if(j===pts.length)break;
    const [d1,h1]=pts[j-1],[d2,h2]=pts[j];
    const slope=(h1+(h2-h1)*(target-d1)/(d2-d1)-pts[i][1])/w;
    if(Math.abs(slope)>Math.abs(max)){max=slope;start=i}
  }
  const [chainage,y,x,z]=pts[start];
  return {percent:round(max*100),chainage:round(chainage),x:round(x),z:round(z),y:round(y)};
}
function profile(line){
  const pts=[];
  let run=0,up=0,down=0,cross=0;
  function sample(x,z){
    const y=h(x,z),dy=y-(pts.at(-1)?.[1]??y);
    up+=Math.max(0,dy);down+=Math.max(0,-dy);
    pts.push([run,y,x,z]);
  }
  for(let j=1;j<line.length;j++){
    const [x,z]=line[j-1],[u,v]=line[j],len=Math.hypot(u-x,v-z),n=Math.ceil(len/.15);
    const l=(v-z)/len*1.5,k=(x-u)/len*1.5;
    for(let i=0;i<n;i++){
      const a=x+(u-x)*i/n,b=z+(v-z)*i/n;
      sample(a,b);
      cross=Math.max(cross,Math.abs(h(a+l,b+k)-h(a-l,b-k)));
      run+=len/n;
    }
  }
  sample(...line.at(-1));
  return {metres:round(run),start:pts[0][1],end:pts.at(-1)[1],up:round(up),down:round(down),
    cross:round(cross),one:grade(pts,1),ten:grade(pts,10),thirty:grade(pts,30)};
}
const north=profile(S.route.slice(0,summit+1)),south=profile([S.route[0],...S.route.slice(summit).reverse()]);
let foot=0,high=0,waist=0,clear=0;
for(let x=-210;x<5;x++)for(let z=-135;z<135;z++){
  const y=h(x,z);
  if(y>=8)foot++;
  if(y>28)high++;
  // Use the same relative belt as the 56 m summit (18 to 38 m).
  if(y>=S.peak*18/56&&y<=S.peak*38/56){
    waist++;
    if(Math.hypot(h(x+.5,z)-h(x-.5,z),h(x,z+.5)-h(x,z-.5))<.35&&
       !field.obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+.24)**2)&&S.walkable(x,z))clear++;
  }
}
const tower={base:S.tower.base,rise:S.tower.rise,arc:S.tower.mid*S.tower.turn};
console.log(JSON.stringify({north,south,tower,foot,high,waist,clear},null,2));
if(!process.argv[2]){
  assert.ok(foot>=46000&&high>=22000&&clear>=11000);
  for(const path of [north,south]){
    assert.ok(path.metres>515&&path.cross<.04&&path.down<.01);
    assert.ok(Math.abs(path.start-.6)<.01&&path.end===70);
    for(const key of ['one','ten','thirty'])assert.ok(Math.abs(path[key].percent)<15);
  }
  assert.equal(tower.base,70);
  const R=field.roost,swimmers=R.members.filter(a=>a.pond);
  assert.equal(swimmers.length,4);
  for(const stop of [2,7]){
    for(const id of [57,60]){
      const a=swimmers.find(b=>b.stop===stop&&b.id===id);
      assert.ok(a&&W.duck(id));
      let length=0,last;
      for(let j=0;j<=1800;j++){
        const pos=R.sample(a,j/10),{x,y,z}=pos;
        assert.ok(h(x,z)<-.24&&!S.pierAt(x,z)&&Math.abs(y+.24)<=.0141);
        assert.equal(pos.mode,'swim');
        if(last){
          const d=Math.hypot(x-last.x,z-last.z);
          assert.ok(d>0&&d<.1);
          length+=d;
        }
        last=pos;
      }
      assert.ok(length>25);
      const [x,,z]=a.refuge;
      assert.ok(h(x,z)<-.24&&!S.pierAt(x,z));
    }
  }
  // Replay the normal alarm from the dry edge. Walk away as soon as the
  // first flight begins and verify that the pair returns without a reset.
  const duck=swimmers.find(a=>a.stop===2&&a.id===57);
  const visitor={x:S.bank(10)-.61,z:10,flushRadius:3.4,velocityX:3.05,y:1.62};
  assert.ok(S.walkable(visitor.x,visitor.z));
  let flight,landed,returned;
  for(let j=0;j<1200;j++){
    const t=j/10;
    R.step(t,flight==null?visitor:{x:0,z:16,y:2.22});
    if(duck.trip&&flight==null)flight=t;
    if(duck.away&&!duck.trip)landed??=t;
    if(landed!=null&&!duck.away&&!duck.trip){returned=t;break}
  }
  assert.ok(flight<80&&landed>flight&&returned-landed<15);
  assert.equal(R.sample(duck,returned).mode,'swim');
  console.log('PASS four water circuits, refuge and return after',round(returned-flight),'s');
}
field.dispose();
