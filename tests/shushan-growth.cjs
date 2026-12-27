// node tests/shushan-growth.cjs [optional other web directory to measure]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dir=process.argv[2]||path.join(__dirname,'../web'),T=require(path.resolve(dir,'three.js'));
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const src=['fishing','green','woodland','ridge','patina','kaifuhalls','kaifuforest','kaifu',...(process.argv[2]?[]:['shushangates','westpark']),'shushan']
  .map(name=>fs.readFileSync(path.join(dir,name+'.js'),'utf8')).join('\n');
const S=vm.runInNewContext(src+'\nShushan',{THREE:T,document,atob,matchMedia:()=>({matches:false})});
const scene=new T.Scene(),land=S.create(scene,images,false,1);
const round=n=>+n.toFixed(3);

// Read the terrain alone. The rendered mesh runs underneath the tower
// gallery and the artificial surfaces of the pier and temple.
const ground=scene.children.find(o=>o.geometry?.attributes.trailUV).geometry;
const p=ground.attributes.position,w=ground.parameters.widthSegments+1;
const xs=Array.from({length:w},(_,i)=>p.getX(i));
const zs=Array.from({length:p.count/w},(_,i)=>p.getZ(i*w));
function below(a,v){
  let lo=0,hi=a.length-1;
  while(hi-lo>1){
    const mid=(hi+lo)>>1;
    if(v<a[mid])hi=mid;else lo=mid;
  }
  return lo;
}
function elevation(x,z){
  const i=below(xs,x),j=below(zs,z),k=j*w+i;
  const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
  const a=p.getY(k),b=p.getY(k+1),c=p.getY(k+w),d=p.getY(k+w+1);
  return u+v<=1?a*(1-u-v)+b*u+c*v:d*(u+v-1)+b*(1-v)+c*(1-u);
}
const summit=elevation(-62,-9),half=summit/2;
function width(x){
  function edge(sign){
    let z=0,y=elevation(x,z);
    assert.ok(y>half);
    while(Math.abs(z)<S.limit){
      const next=elevation(x,z+sign*.25);
      if(next<half)return z+sign*.25*(y-half)/(y-next);
      z+=sign*.25;y=next;
    }
    throw Error('Missing half-height crossing');
  }
  const north=edge(-1),south=edge(1);
  return {north:round(north),south:round(south),width:round(south-north)};
}

// One square metre per pixel. Only count the connected component that
// includes the summit, so an isolated high hill cannot inflate the figure.
function area(level){
  const queue=[[-62,-9]],seen=new Set();
  let count=0,left=0,right=-Infinity,top=0,bottom=0;
  while(queue.length){
    const [x,z]=queue.pop(),key=x*1024+z;
    if(seen.has(key))continue;
    seen.add(key);
    if(x<S.westEdge||x>=S.bank(z)||Math.abs(z)>S.limit||S.lakeD(x,z)<1||elevation(x,z)<level)continue;
    count++;
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,z);bottom=Math.max(bottom,z);
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);
  }
  return {squareMetres:count,left,right,top,bottom};
}
function road(points){
  let run=0,length=0,up=0,down=0,maxGrade=0,blocked=0,off=0,surfaceGap=0;
  let y=S.floor(...points[0]);
  const start=y;
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[x1,z1]=points[i],l=Math.hypot(x1-x,z1-z);
    const n=Math.ceil(l/.12),ds=l/n;
    for(let j=1;j<=n;j++){
      const a=x+(x1-x)*j/n,b=z+(z1-z)*j/n,h=S.floor(a,b),dy=h-y;
      if(!S.walkable(a,b)||land.obstacles.some(o=>(o.x-a)**2+(o.z-b)**2<(o.r+.24)**2))blocked++;
      if(S.road(a,b)>.12)off++;
      surfaceGap=Math.max(surfaceGap,Math.abs(elevation(a,b)-h));
      run+=ds;length+=Math.hypot(ds,dy);
      up+=Math.max(0,dy);down+=Math.max(0,-dy);
      maxGrade=Math.max(maxGrade,Math.abs(dy/ds)*100);y=h;
    }
  }
  return {run:round(run),length:round(length),start:round(start),end:round(y),up:round(up),down:round(down),
    grade:round(100*(y-start)/run),maxGrade:round(maxGrade),surfaceGap:round(surfaceGap),blocked,off};
}
const top=S.route.findIndex(([x,z])=>x===-48&&z===0);
assert.ok(top>0);
const north=road(S.route.slice(0,top+1)),south=road([S.route[0],...S.route.slice(top).reverse()]);
const section62=width(-62),section85=width(-85),high=area(half),crest=area(summit*.75);
console.log(JSON.stringify({summit,half,section62,section85,high,crest,north,south},null,2));
if(!process.argv[2]){
  // Check actual relief in two cross sections and at map scale. The
  // thresholds are deliberately below the measured new dimensions to
  // allow for changes to individual road bends and small-scale features.
  assert.ok(Math.abs(summit-70)<.05&&Math.abs(elevation(-48,0)-summit)<.05,'summit terrain');
  assert.ok(section62.north<=-78&&section62.south>=62,'narrow main shoulder');
  assert.ok(section85.north<=-83&&section85.south>=66,'narrow west shoulder');
  assert.ok(high.squareMetres>=27500&&crest.squareMetres>=9000,'summit relief too small');
  assert.ok(north.run>=570&&south.run>=515,'summit approaches too short');
  assert.ok(Math.abs(S.roadMetres-north.run-south.run)<.01,'map road length disagrees with trace');
  for(const route of [north,south]){
    assert.ok(route.length>route.run&&Math.abs(route.start-.6)<.01&&Math.abs(route.end-summit)<.05);
    assert.ok(route.down<.01&&route.maxGrade<15,'steep section or reversal on carriageway');
    assert.equal(route.blocked,0,'obstacle on carriageway');
    assert.equal(route.off,0,'route left road surface');
    assert.ok(route.surfaceGap<.03,'walking surface separates from terrain');
  }
  console.log('PASS terrain relief, shoulder widths and both walkable summit roads');
}
land.dispose();
