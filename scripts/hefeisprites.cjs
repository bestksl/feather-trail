// node scripts/hefeisprites.cjs           rebuild all 30 sprites and anchors
// node scripts/hefeisprites.cjs --check   validate delivered WebP files
// node scripts/hefeisprites.cjs --preview 330 > sheet.jpg (or 340, 350)
// Keep the ten-bird sheets independent of the original 300-bird rebuild.
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const sharp = require('sharp');
process.chdir(require('node:path').join(__dirname,'..'));

// Field plate pixels [eyeX,eyeY,footX,footY,facesRight]. The swimming
// waterbirds at 330 and 331 use a fixed waterline in lieu of feet.
const plates = {
  330:[[302,165],
       [706,159],
       [1122,37,1050,359],
       [1515,111,1427,356],
       [1884,94,1851,344],
       [289,476,245,742],
       [670,474,632,741],
       [1082,482,1042,734],
       [1498,460,1375,747],
       [1872,436,1784,757]],
  340:[[338,54,269,349],
       [721,137,663,353],
       [1094,126,1030,352],
       [1566,80,1498,345],
       [1901,120,1855,353],
       [326,450,260,728],
       [704,482,583,739],
       [1118,475,1048,726],
       [1520,485,1445,716],
       [1921,513,1848,721]],
  350:[[376,39,287,368],
       [773,50,695,364],
       [1147,63,1073,352],
       [1554,91,1473,351],
       [1914,114,1855,348],
       [342,490,279,739],
       [733,486,664,739],
       [1108,492,1039,741],
       [1493,469,1425,753],
       [1905,484,1833,751]]
};
const output='art/hefei-anchors.json';
// Grow all connected components from the eyes simultaneously to preserve
// long bills and tails, including those extending into neighboring cells.
function extract({data,info:{width:w,height:h}}, marks, ids) {
  const owner=new Uint8Array(w*h), queue=new Uint32Array(w*h);
  const alpha=p=>data[p*4+3];
  const birds=marks.map(([x,y])=>({x,y,l:x,r:x,t:y,b:y,n:0}));
  let end=0;
  for (const [i,{x,y}] of birds.entries()) {
    const p=y*w+x;
    assert(alpha(p)>185,`Eye ${ids[i]} is transparent at ${x},${y}`);
    owner[p]=i+1;
    queue[end++]=p;
  }
  for (const limit of [88,20,6]) {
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
  let skipped=0;
  for (let p=0; p<owner.length; p++) {
    if (!owner[p]) {
      if(alpha(p)>80) skipped++;
      continue;
    }
    const a=birds[owner[p]-1], x=p%w, y=Math.floor(p/w);
    a.l=Math.min(a.l,x); a.r=Math.max(a.r,x);
    a.t=Math.min(a.t,y); a.b=Math.max(a.b,y);
    a.n++;
  }
  if(skipped>35)console.warn('Plate',ids[0],'detached pixels:',skipped);
  return birds.map(({l,r,t,b,n},i)=>{
    assert(n>w*h/700 && n<w*h/marks.length,'Unexpected silhouette size '+ids[i]);
    const width=r-l+5, height=b-t+5, rgba=Buffer.alloc(width*height*4);
    for (let y=t; y<=b; y++) for (let x=l; x<=r; x++) {
      const p=y*w+x;
      if (owner[p]===i+1) rgba.writeUInt32LE(data.readUInt32LE(p*4),((y-t+2)*width+x-l+2)*4);
    }
    return {left:l-2,top:t-2,width,height,rgba};
  });
}

async function validate(frames) {
  const species=JSON.parse(await fs.readFile('art/hefei.json','utf8'));
  assert.equal(species.length,30);
  assert.deepEqual(Object.keys(frames).map(Number),species.map(b=>b.id));
  const hashes=new Set();
  let bytes=0;
  for(const [id,{width,height,eye,foot,right}] of Object.entries(frames)) {
    assert([...eye,...foot].every(v=>v>0 && v<1),'Bad anchor '+id);
    assert(eye[1]<foot[1] && typeof right==='boolean','Bad pose '+id);
    const buf=await fs.readFile('web/assets/'+id+'.webp');
    bytes+=buf.length;
    const hash=createHash('sha256').update(buf).digest('hex');
    assert(!hashes.has(hash),'Duplicate sprite '+id);
    hashes.add(hash);
    const {data,info}=await sharp(buf).raw().toBuffer({resolveWithObject:true});
    assert(info.width===width && info.height===height && info.channels===4,'Bad dimensions or alpha '+id);
    const alpha=(x,y)=>data[(y*width+x)*4+3];
    assert(alpha(Math.round(eye[0]*width),Math.round(eye[1]*height))>190,'Missing eye '+id);
    for(let x=0;x<width;x++)assert(!alpha(x,0)&&!alpha(x,height-1),'Clipped row '+id);
    for(let y=0;y<height;y++)assert(!alpha(0,y)&&!alpha(width-1,y),'Clipped column '+id);
    // The contact point is between the feet, so test a horizontal band.
    const fx=Math.round(foot[0]*width), fy=Math.round(foot[1]*height);
    const dx=Math.round(.15*width);
    let count=0;
    for(let y=Math.max(0,fy-4);y<=Math.min(height-1,fy+4);y++)
      for(let x=Math.max(0,fx-dx);x<=Math.min(width-1,fx+dx);x++)
        if(alpha(x,y)>=80)count++;
    assert(count>0,'No foot or waterline contact '+id);
  }
  console.log(hashes.size,'unique sprites verified,',bytes,'bytes');
}


async function main() {
  const args=process.argv.slice(2);
  if(args[0]==='--check')return validate(JSON.parse(await fs.readFile(output,'utf8')));
  const preview=args[0]==='--preview';
  if(args.length && !preview)throw Error('Expected --preview <plate> or --check');
  const frames={};
  for(const first of preview ? [+args[1]] : [330,340,350]) {
    const marks=plates[first]?.slice(), overlays=[];
    assert.equal(marks?.length,10,'Missing plate landmarks '+first);
    const sheet=await sharp('art/field'+first+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const keys=marks.map((_,i)=>first+i);
    const parts=extract(sheet,marks,keys);
    if(first===330){
      // Dedicated grey and white Ryukyu Minivet. Coordinates below refer
      // to the 480 px reference used for this single-bird replacement.
      const corrected=await sharp('art/field334.png').ensureAlpha().resize(480).raw().toBuffer({resolveWithObject:true});
      marks[4]=[397,50,314,289];
      parts[4]=extract(corrected,[marks[4]],[334])[0];
    }
    const cell=Math.max(...parts.map(b=>Math.max(b.width,b.height)))+8;
    for(const [i,id] of keys.entries()) {
      const {left,top,width,height,rgba}=parts[i];
      const [ex,ey,fx,fy,right=true]=marks[i];
      const norm=(x,y)=>[+((x-left)/width).toFixed(4),+((y-top)/height).toFixed(4)];
      const eye=norm(ex,ey), foot=id<332 ? [.5,.94] : norm(fx,fy);
      assert([...eye,...foot].every(v=>v>0 && v<1),'Bad anchor '+id);
      frames[id]={eye,foot,right,width,height};
      const result=await sharp(rgba,{raw:{width,height,channels:4}})
        .webp({quality:88,alphaQuality:88,effort:6,smartSubsample:true}).toBuffer();
      if(!preview){await fs.writeFile('web/assets/'+id+'.webp',result);continue}
      const [x,y]=[ex-left,ey-top];
      const line=foot[1]*height;
      const guide=Buffer.from('<svg width="'+width+'" height="'+height+'" xmlns="http://www.w3.org/2000/svg"><g stroke="#05ffad" stroke-width="1.1" fill="none"><circle cx="'+x+'" cy="'+y+'" r="7"/><circle cx="'+foot[0]*width+'" cy="'+line+'" r="5"/><path d="M0 '+line+'h'+width+'"/></g></svg>');
      const input=await sharp(result).composite([{input:guide}]).png().toBuffer();
      overlays.push({input,top:Math.floor(i/5)*cell+Math.floor((cell-height)/2),left:i%5*cell+Math.floor((cell-width)/2)});
    }
    if(preview)process.stdout.write(await sharp({create:{width:5*cell,height:2*cell,channels:3,background:'#667b79'}})
      .composite(overlays).jpeg({quality:92}).toBuffer());
  }
  if(preview)return;
  await validate(frames);
  const rows=Object.entries(frames).map(([id,x])=>'  "'+id+'":'+JSON.stringify(x));
  await fs.writeFile(output,'{\n'+rows.join(',\n')+'\n}\n');
}
main().catch(e=>{console.error(e);process.exitCode=1});
