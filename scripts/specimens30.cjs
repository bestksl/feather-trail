// Run node scripts/specimens30.cjs [--preview] after adding the source PNGs.
// This builds only species 18–29, leaving existing numbered artwork untouched.
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const sharp = require('sharp');
process.chdir(require('node:path').join(__dirname,'..'));

// Source pixels: eye center x/y, foot contact x/y. All birds face right.
const anchors = [
  [476,76,348,687], [1301,155,1203,517], [2024,93,1937,638],
  [574,130,441,623], [1315,123,1186,626], [2035,139,1964,557],
  [406,53,281,804], [1111,178,853,784], [1691,82,1566,787],
  [439,177,370,703], [1147,150,1046,701], [1825,114,1652,723]
];

// Seed each alpha region from the visible eye. Assign translucent edge pixels
// only after resolving the three bodies, in case a tail crosses a cell edge.
function extract({data,info:{width:w,height:h}}, eyes) {
  const owner=new Uint8Array(w*h), queue=new Uint32Array(w*h);
  const alpha=p=>data[p*4+3];
  const birds=eyes.map(([x,y])=>({x,y,l:x,r:x,t:y,b:y,n:0}));
  let end=0;
  for (const [i,{x,y}] of birds.entries()) {
    const p=y*w+x;
    assert(alpha(p)>220,'Eye anchor is transparent');
    owner[p]=i+1;
    queue[end++]=p;
  }
  for (const limit of [64,3]) {
    for (let k=0; k<end; k++) {
      const p=queue[k], x=p%w;
      for (let row=p-w; row<=p+w; row+=w) {
        for (let q=row-(x>0); q<=row+(x<w-1); q++) {
          if (owner[q]===0 && alpha(q)>=limit) {
            owner[q]=owner[p];
            queue[end++]=q;
          }
        }
      }
    }
  }
  for (let p=0; p<owner.length; p++) {
    if (!owner[p]) continue;
    const a=birds[owner[p]-1], x=p%w, y=Math.floor(p/w);
    a.l=Math.min(a.l,x); a.r=Math.max(a.r,x);
    a.t=Math.min(a.t,y); a.b=Math.max(a.b,y);
    a.n++;
  }
  return birds.map(({l,r,t,b,n},i)=>{
    assert(n>20000 && n<w*h*.4,'Unexpected silhouette size');
    const width=r-l+5, height=b-t+5, rgba=Buffer.alloc(width*height*4);
    for (let y=t; y<=b; y++) for (let x=l; x<=r; x++) {
      const p=y*w+x;
      if (owner[p]===i+1) rgba.writeUInt32LE(data.readUInt32LE(p*4),((y-t+2)*width+x-l+2)*4);
    }
    return {left:l-2,top:t-2,width,height,rgba};
  });
}

async function main() {
  const frames=[], preview=process.argv.includes('--preview');
  if (preview) await fs.mkdir('work',{recursive:true});
  assert.equal(anchors.length,12);
  for (let i=6; i<=9; i++) {
    const sheet=await sharp('art/rest'+i+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const parts=extract(sheet,anchors.slice(3*i-18,3*i-15));
    for (const {left,top,width,height,rgba} of parts) {
      const id=18+frames.length, [ex,ey,fx,fy]=anchors[id-18];
      const norm=(x,y)=>[+((x-left)/width).toFixed(4),+((y-top)/height).toFixed(4)];
      const eye=norm(ex,ey), foot=norm(fx,fy);
      assert([...eye,...foot].every(v=>v>0 && v<1),'Bad anchor '+id);
      frames.push({eye,foot,right:true,width,height});
      const file='web/assets/'+id+'.webp';
      const {size}=await sharp(rgba,{raw:{width,height,channels:4}})
        .webp({quality:81,alphaQuality:85,effort:6,smartSubsample:true}).toFile(file);
      const pixels=await sharp(file).ensureAlpha().raw().toBuffer();
      const alpha=(x,y)=>pixels[(y*width+x)*4+3];
      assert(alpha(ex-left,ey-top)>220,'Missing eye '+id);
      for (let x=0; x<width; x++) assert(!alpha(x,0) && !alpha(x,height-1));
      for (let y=0; y<height; y++) assert(!alpha(0,y) && !alpha(width-1,y));
      console.log(id,width,height,eye,foot,size);
      if (preview) {
        const guide=Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><g stroke="#35ffba" stroke-width="2" fill="none"><circle cx="${ex-left}" cy="${ey-top}" r="16"/><circle cx="${fx-left}" cy="${fy-top}" r="9"/><path d="M0 ${fy-top}h${width}"/></g></svg>`);
        await sharp(file).flatten({background:'#445857'}).composite([{input:guide}]).jpeg({quality:90}).toFile('work/rest-check'+id+'.jpg');
      }
    }
  }
  await fs.writeFile('art/rest30-frames.json','[\n  '+frames.map(f=>JSON.stringify(f)).join(',\n  ')+'\n]\n');
}
main().catch(e=>{console.error(e);process.exitCode=1});
