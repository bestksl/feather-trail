// Rebuild the right-facing buzzard, swallow and swift flight atlas.
// Frame coordinates are absolute pixel positions in the output atlas.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const sharp = require('sharp');
process.chdir(path.join(__dirname, '..'));

const eyes = [
  [[321,253],[732,237],[1185,195]], // 大鵟
  [[317,634],[725,623],[1188,596]], // 家燕
  [[289,1034],[719,1020],[1188,996]], // 白腰雨燕
];

// Follow each connected silhouette from its eye. Leave the low-opacity
// feather edges intact and discard disconnected specks from nearby cells.
function measure(data,width,height,[x,y]) {
  const seen=new Uint8Array(width*height);
  const pixels=[y*width+x];
  seen[pixels[0]]=1;
  let x0=x,x1=x,y0=y,y1=y;
  for(let i=0;i<pixels.length;i++) {
    const p=pixels[i],px=p%width,py=Math.floor(p/width);
    x0=Math.min(x0,px);x1=Math.max(x1,px);
    y0=Math.min(y0,py);y1=Math.max(y1,py);
    for(let row=p-width;row<=p+width;row+=width) {
      for(let q=row-(px>0);q<=row+(px<width-1);q++) {
        if(seen[q]===0&&data[4*q+3]>=5) {
          seen[q]=1;pixels.push(q);
        }
      }
    }
  }
  assert(pixels.length>13000&&pixels.length<72000,'Unexpected silhouette at '+[x,y]);
  return {pixels,x,y,x0,x1,y0,y1};
}

async function sheet() {
  const {data,info}=await sharp('art/flight10.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width,height}=info;
  assert(width===1254&&height===1254,'Unexpected source image size');
  const rows=eyes
    .map(row=>row.map(eye=>measure(data,width,height,eye)));

  // Equal width and eye offset in each row keep the head still between
  // wingbeats, even when a raised wing extends above the tail.
  const pad=7;
  const layout=rows.map(row=>{
    const offset=pad+Math.max(...row.map(b=>b.x-b.x0));
    const w=offset+pad+1+Math.max(...row.map(b=>b.x1-b.x));
    const h=pad*2+1+Math.max(...row.map(b=>b.y1-b.y0));
    return {offset,w,h};
  });
  const W=3*Math.max(...layout.map(r=>r.w)),H=layout.reduce((n,r)=>n+r.h,0);
  const outputPixels=Buffer.alloc(W*H*4);
  let top=0;
  const frames=rows.map((row,r)=>{
    const {offset,w,h}=layout[r];
    const boxes=row.map(({pixels,x,y,y0,y1},c)=>{
      const left=c*w,dx=left+offset-x,dy=top+pad-y0;
      for(const p of pixels) {
        const col=p%width+dx,line=Math.floor(p/width)+dy;
        outputPixels.writeUInt32LE(data.readUInt32LE(p*4),4*(line*W+col));
      }
      return [left,top,w,y1-y0+2*pad+1,x+dx,y+dy];
    });
    top+=h;
    return boxes;
  });

  const output='web/assets/flight10.webp';
  const res=await sharp(outputPixels,{raw:{width:W,height:H,channels:4}})
    .webp({quality:80,alphaQuality:88,effort:6,smartSubsample:true}).toFile(output);
  const decoded=await sharp(output).ensureAlpha().raw().toBuffer();
  for(const row of frames) {
    assert.equal(new Set(row.map(([x,,w,,ex])=>(ex-x)/w)).size,1,'Head drifts between poses');
  }
  for(const [x,y,w,h,ex,ey] of frames.flat()) {
    const alpha=(u,v)=>decoded[4*(v*W+u)+3];
    assert(alpha(ex,ey)>220,'Missing eye');
    for(let u=x;u<x+w;u++)assert(!alpha(u,y)&&!alpha(u,y+h-1));
    for(let v=y;v<y+h;v++)assert(!alpha(x,v)&&!alpha(x+w-1,v));
  }
  console.log(output,W,H,res.size);
  return frames;
}

(async()=>{
  const frames=await sheet();
  fs.writeFileSync('art/flight10-frames.json','[\n  '+frames.map(r=>JSON.stringify(r)).join(',\n  ')+'\n]\n');
})();
