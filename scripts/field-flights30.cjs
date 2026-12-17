// Rebuild four right-facing flight atlases for species 18–29.
// Frame coordinates are absolute pixel positions in the output atlas.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const sharp = require('sharp');
process.chdir(path.join(__dirname, '..'));

const eyes = [
  [[315,218],[703,182],[1137,178]], // 仙八色鸫
  [[337,623],[736,608],[1166,608]], // 银喉长尾山雀
  [[334,1047],[736,1015],[1157,1012]], // 灰翅鸫
  [[337,209],[729,160],[1168,174]], // 黑枕黄鹂
  [[335,615],[724,569],[1163,577]], // 乌鸫
  [[345,1019],[737,1001],[1177,1006]], // 灰喜鹊
  [[339,245],[751,244],[1165,245]], // 东方白鹳
  [[319,658],[742,660],[1155,659]], // 反嘴鹬
  [[349,1066],[764,1066],[1182,1067]], // 普通鸬鹚
  [[321,221],[716,196],[1144,193]], // 领角鸮
  [[316,632],[719,604],[1145,604]], // 斑头鸺鹠
  [[326,1066],[722,1026],[1146,1024]], // 夜鹭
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
  assert(pixels.length>20000&&pixels.length<72000,'Unexpected silhouette at '+[x,y]);
  return {pixels,x,y,x0,x1,y0,y1};
}

async function sheet(index) {
  const {data,info}=await sharp('art/flight'+index+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width,height}=info;
  const rows=eyes.slice((index-6)*3,(index-5)*3)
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

  const output='web/assets/flight'+index+'.webp';
  const res=await sharp(outputPixels,{raw:{width:W,height:H,channels:4}})
    .webp({quality:80,alphaQuality:88,effort:6,smartSubsample:true}).toFile(output);
  const decoded=await sharp(output).ensureAlpha().raw().toBuffer();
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
  const frames=(await Promise.all([6,7,8,9].map(sheet))).flat();
  fs.writeFileSync('art/flight30-frames.json','[\n  '+frames.map(r=>JSON.stringify(r)).join(',\n  ')+'\n]\n');
})();
