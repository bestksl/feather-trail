// Build three RGBA flight atlases. Each row is anchored at the eye in all
// three poses, so changing the wing frame leaves the subject steady in AF.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const sharp = require('sharp');
process.chdir(path.join(__dirname, '..'));

// Original artwork coordinates, right-facing in every pose.
const eyes = [
  [[319,190],[708,185],[1143,180]], // 戴胜
  [[328,591],[752,583],[1163,589]], // 远东山雀
  [[337,999],[744,992],[1181,1004]], // 大斑啄木鸟
  [[356,198],[747,198],[1179,198]], // 红耳鹎
  [[358,589],[750,590],[1185,590]], // 白头鹎
  [[347,1000],[738,1000],[1168,1002]], // 红嘴相思鸟
  [[322,235],[724,234],[1151,226]], // 苍鹭
  [[331,647],[741,647],[1157,639]], // 黑翅长脚鹬
  [[316,1060],[725,1060],[1144,1056]], // 白琵鹭
];

// Walk the connected alpha silhouette from the eye. A few pixels around
// it retain the naturally translucent feather and wing edges.
function measure(data, width, height, [x, y]) {
  const seen = new Uint8Array(width*height);
  const queue = [y*width+x];
  seen[queue[0]] = 1;
  let x0=x, x1=x, y0=y, y1=y;
  for (let i=0; i<queue.length; i++) {
    const p=queue[i], px=p%width, py=Math.floor(p/width);
    x0=Math.min(x0,px); x1=Math.max(x1,px);
    y0=Math.min(y0,py); y1=Math.max(y1,py);
    for (const n of [p-width,p+width,p-1,p+1]) {
      if (!seen[n] && data[4*n+3]>8) { seen[n]=1; queue.push(n); }
    }
  }
  assert(queue.length>20000 && queue.length<60000, 'Unexpected bird silhouette');
  return {x,y,x0:x0-3,y0:y0-3,x1:x1+3,y1:y1+3};
}

async function sheet(index) {
  const {data,info} = await sharp('art/flight'+index+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width,height} = info;
  const rows = eyes.slice((index-3)*3,(index-2)*3)
    .map(row=>row.map(eye=>measure(data,width,height,eye)));
  const layout = rows.map(row=>{
    const offset = 4 + Math.max(...row.map(b=>b.x-b.x0));
    const w = offset+5+Math.max(...row.map(b=>b.x1-b.x));
    const h = 9+Math.max(...row.map(b=>b.y1-b.y0));
    return {offset,w,h};
  });
  const W=3*Math.max(...layout.map(r=>r.w)), H=layout.reduce((n,r)=>n+r.h,0);
  const pixels=Buffer.alloc(W*H*4);
  let top=0;
  const frames=rows.map((row,r)=>{
    const {offset,w,h}=layout[r];
    const boxes=row.map(({x,y,x0,y0,x1,y1},c)=>{
      const left=c*w, dx=left+offset-x, dy=top+4-y0;
      for (let j=y0;j<=y1;j++) {
        data.copy(pixels,4*((j+dy)*W+x0+dx),4*(j*width+x0),4*(j*width+x1+1));
      }
      return [left,top,w,y1-y0+9,x+dx,y+dy];
    });
    top+=h;
    return boxes;
  });
  const output='web/assets/flight'+index+'.webp';
  const res=await sharp(pixels,{raw:{width:W,height:H,channels:4}})
    .webp({quality:80,alphaQuality:88,effort:6}).toFile(output);
  const decoded=await sharp(output).ensureAlpha().raw().toBuffer();
  for (const [x,y,w,h,ex,ey] of frames.flat()) {
    const alpha=(u,v)=>decoded[4*(v*W+u)+3];
    assert(alpha(ex,ey)>220,'Missing eye');
    for (let u=x;u<x+w;u++) assert(!alpha(u,y)&&!alpha(u,y+h-1));
    for (let v=y;v<y+h;v++) assert(!alpha(x,v)&&!alpha(x+w-1,v));
  }
  console.log(output,W,H,res.size);
  return frames;
}

(async()=>{
  const frames=(await Promise.all([3,4,5].map(sheet))).flat();
  fs.writeFileSync('art/flight-frames.json','[\n  '+frames.map(r=>JSON.stringify(r)).join(',\n  ')+'\n]\n');
})();
