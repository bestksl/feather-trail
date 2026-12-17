// Regenerate the resting bird textures from the six original transparent sheets.
// Run with node scripts/specimens.cjs [--preview] from the fieldkit directory.
const fs=require('node:fs/promises');
const sharp=require('sharp');

// Source coordinates: eye centre, perch contact (or water line), faces right.
const anchors=[
  [305,129,382,611,false], [1310,158,1206,627,true], [1669,119,1743,630,false],
  [499,182,400,650,true], [829,205,913,619,false], [1889,72,1811,421,true],
  [216,47,353,654,false], [1308,250,1049,534,true], [1624,231,1809,536,false],
  [542,154,445,674,true], [1346,172,1197,668,true], [1983,69,1940,580,true],
  [614,174,486,657,true], [1317,152,1190,656,true], [2013,207,1900,668,true],
  [439,61,308,777,true], [1051,63,901,774,true], [1733,61,1529,770,true]
];

function split(data,w,h){
  // The bounding boxes overlap where beaks extend above a neighbouring tail.
  // Label dense connected regions first, then follow finer translucent barbs.
  const labels=new Int32Array(w*h), queue=new Int32Array(w*h);
  const groups=[];
  function flood(from,to,threshold,label){
    while(from<to){
      const p=queue[from++], x=p%w;
      for(let row=p-w;row<=p+w;row+=w){
        for(let q=row-(x>0);q<=row+(x<w-1);q++){
          if(labels[q]===0 && data[q*4+3]>=threshold){
            labels[q]=label||labels[p];queue[to++]=q;
          }
        }
      }
    }
    return to;
  }
  for(let i=0;i<labels.length;i++){
    if(labels[i]||data[i*4+3]<96)continue;
    const label=groups.length+1;
    labels[i]=label;queue[0]=i;
    const count=flood(0,1,96,label);
    groups.push({label,count,seed:i%w,x:w,y:h,r:0,b:0});
  }
  groups.sort((a,b)=>b.count-a.count);
  if(groups[2]?.count<20000 || groups[3]?.count>1000)throw Error('Check separate silhouettes '+JSON.stringify(groups.slice(0,5)));
  const birds=groups.slice(0,3).sort((a,b)=>a.seed-b.seed);
  const byLabel=new Map(birds.map(b=>[b.label,b]));
  let end=0;
  for(let i=0;i<labels.length;i++){
    if(byLabel.has(labels[i]))queue[end++]=i;
    else labels[i]=0;
  }
  flood(0,end,2,0);
  for(let i=0;i<labels.length;i++){
    if(!labels[i])continue;
    const b=byLabel.get(labels[i]),x=i%w,y=Math.floor(i/w);
    b.x=Math.min(b.x,x);b.y=Math.min(b.y,y);
    b.r=Math.max(b.r,x);b.b=Math.max(b.b,y);
  }
  return birds.map(b=>{
    const left=b.x-2,top=b.y-2,width=b.r-b.x+5,height=b.b-b.y+5;
    const rgba=Buffer.alloc(width*height*4);
    for(let y=b.y;y<=b.b;y++)for(let x=b.x;x<=b.r;x++){
      const p=y*w+x;
      if(labels[p]===b.label)rgba.writeUInt32LE(data.readUInt32LE(p*4),((y-top)*width+x-left)*4);
    }
    return {left,top,width,height,rgba};
  });
}

async function main(){
  let frames=[],bytes=0;
  const preview=process.argv.includes('--preview');
  if(preview)await fs.mkdir('work',{recursive:true});
  for(let i=0;i<6;i++){
    const {data,info}=await sharp('art/rest'+i+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
    for(const {left,top,width,height,rgba} of split(data,info.width,info.height)){
      const id=frames.length,[ex,ey,fx,fy,right]=anchors[id];
      const norm=(x,y)=>[+((x-left)/width).toFixed(4),+((y-top)/height).toFixed(4)];
      const eye=norm(ex,ey),foot=norm(fx,fy);
      if([...eye,...foot].some(x=>!(x>0 && x<1)))throw Error('Anchor outside silhouette '+id);
      frames.push({eye,foot,right,width,height});
      const file='web/assets/'+id+'.webp';
      const {size}=await sharp(rgba,{raw:{width,height,channels:4}})
        .webp({quality:78,alphaQuality:78,effort:5,smartSubsample:true}).toFile(file);
      if(id<3)bytes+=size;
      console.log(id,width,height,left,top,eye,foot,size);
      if(preview){
        const svg=Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><g stroke="#00ff8b" stroke-width="2" fill="none"><circle cx="${ex-left}" cy="${ey-top}" r="19"/><circle cx="${fx-left}" cy="${fy-top}" r="9"/><path d="M0 ${fy-top}h${width}"/></g></svg>`);
        await sharp(file).flatten({background:'#304442'}).composite([{input:svg}]).jpeg({quality:90}).toFile('work/rest-check'+id+'.jpg');
      }
    }
  }
  await fs.writeFile('art/rest-frames.json','[\n  '+frames.map(frame=>JSON.stringify(frame)).join(',\n  ')+'\n]\n');
  console.log('Initial 3 textures',bytes,'bytes');
}
main().catch(e=>{console.error(e);process.exitCode=1});
