// Bake three views into one angular texture per species. Run with
// node scripts/owl-plumage.cjs after changing the owl cross sections.
'use strict';
const sharp=require('sharp'), fs=require('node:fs'),vm=require('node:vm');
const {sin,cos,PI,abs,min,max,floor}=Math;
const {owlProfile}=vm.runInNewContext(fs.readFileSync('web/flight.js','utf8')+';BirdFlight',{THREE:require('../web/three.js')});
const ease=t=>(t=min(1,max(0,t)),t*t*(3-2*t));
async function bake(id){
  const {data:src,info}=await sharp('art/owl'+id+'.webp').removeAlpha().raw().toBuffer({resolveWithObject:true});
  if(info.width!==1536||info.height!==1024)throw Error('Owl plate must be 1536 × 1024');
  const w=1024,pixels=Buffer.alloc(w*w*3),tuft=id===27;
  const {skull,eyeY}=owlProfile(id);
  const face=tuft?1308:1310;
  const sample=(x,y,c)=>src[3*(1536*y+x)+c];
  function read(x,y,c){
    const i=floor(x),j=floor(y),u=x-i,v=y-j;
    return (1-v)*((1-u)*sample(i,j,c)+u*sample(i+1,j,c))+v*((1-u)*sample(i,j+1,c)+u*sample(i+1,j+1,c));
  }
  // The hooked bill has its own geometry. Continue the feathers under
  // it so the projection never leaves a second bill on the face in profile.
  function disc(x,y,c){
    if(y<24||y>109||abs(x)>23)return read(face+x,eyeY+y,c);
    const k=ease((y-24)/13)*ease((109-y)/15)*ease((23-abs(x))/6);
    const cheek=read(face+(x<0?-1:1)*(24+abs(x)*.28),eyeY+y,c);
    return read(face+x,eyeY+y,c)*(1-k)+cheek*k*.78;
  }
  // Body and ear tufts are projected directly. The last quadrant holds
  // the bill and feet, kept at source density for macro crops.
  for(let y=0;y<w;y++){
    src.copy(pixels,3*w*y,3*1536*y,3*(1536*y+512));
    if(y>=700&&y<996)src.copy(pixels,3*(w*y+512),3*(1536*(y-700)+1024),3*1536*(y-699));
  }
  for(const rear of [0,1])for(let j=0;j<340;j++){
    const y=max(skull[0][0]+1,min(skull.at(-1)[0]-1,j-146));
    const k=skull.findIndex(s=>s[0]>=y),a=skull[k-1],b=skull[k];
    const radius=a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0]);
    // Independent brow markings and catchlights on the left and right.
    // Across each temple sample just the strip behind the orbital rim,
    // never interpolating a UV coordinate across the eye or the bill.
    for(let i=0;i<512;i++){
      const h=(i-256)*PI/492+rear*PI,x=radius*sin(h),z=cos(h);
      const t=abs(Math.atan2(sin(h),z));
      const side=ease((t-0.96)/.48)*ease((2.45-t)/.66);
      const x0=rear?(tuft?272:280)+x*.92:face+x;
      const y0=eyeY+y;
      const x1=(tuft?752:745)+z*min(153,radius);
      const y1=y0+17*ease((-y-59)/44);
      for(let c=0;c<3;c++){
        const f=rear?read(x0,y0,c):disc(x,y,c),s=read(x1,y1,c);
        pixels[((j+rear*344)*w+512+i)*3+c]=Math.round((1-side)*f+side*s);
      }
    }
  }
  const out=await sharp(pixels,{raw:{width:w,height:w,channels:3}}).webp({quality:92,effort:5}).toFile('web/assets/owl'+id+'.webp');
  console.log(id,out.size);
}
Promise.all([27,28].map(bake)).catch(e=>{console.error(e);process.exitCode=1});
