// Bake once, never read pixels in the render loop. Units in the scene are metres.
// body-length-cm.json contains representative adult bill-to-tail lengths for
// play, not field measurements of individual birds. Reference checks:
// https://www.allaboutbirds.org/guide/eurasian_tree_sparrow/id
// https://avifauna.hkbws.org.hk/species/0390/046500 (Chinese blackbird)
// https://avifauna.hkbws.org.hk/species/0170/023500 (little egret)
// https://avifauna.hkbws.org.hk/species/0170/023100 (grey heron)
const sharp=require('sharp'),assert=require('node:assert/strict');
const cm=require('../art/body-length-cm.json');
const originals=[...require('../art/rest-frames.json'),...require('../art/rest30-frames.json')];
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

// Trace the side view from bill to eye to tail. A long diagonal tail must
// not count as an equally long horizontal image. Use a strip, not a lone
// alpha outlier. Measure height separately for upright, folded-neck birds.
async function plateMm(key,anchor,length,id){
  const {data,info:{width,height}}=await sharp('web/assets/'+key+'.webp')
    .ensureAlpha().extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
  const {eye:[u,v],right}=anchor;
  const top=new Int32Array(width).fill(height),bottom=new Int32Array(width).fill(-1);
  let left=width,last=0,lo=height,hi=0;
  for(let y=0;y<height;y++)for(let i=0;i<width;i++){
    if(data[y*width+i]<136)continue;
    const x=right?i:width-1-i;
    if(y<top[x])top[x]=y;
    bottom[x]=y;
    left=Math.min(left,x);last=Math.max(last,x);
    lo=Math.min(lo,y);hi=Math.max(hi,y);
  }
  assert(last-left>width*.55&&hi>lo,'empty plate '+key);
  const ex=(right?u:1-u)*width,ey=v*height;
  const edge=(start,direction)=>{
    let sum=0,n=0;
    for(let j=0;j<Math.ceil(width*.045);j++){
      const x=start+direction*j;
      if(bottom[x]>=0){sum+=(top[x]+bottom[x])/2;n++}
    }
    return sum/n;
  };
  const tail=Math.hypot(ex-left,edge(left,1)-ey);
  const bill=Math.hypot(last-ex,clamp(edge(last,-1)-ey,-.1*width,.1*width));
  const box=last-left+1,h=hi-lo+1;
  let axis=clamp(tail+bill,box,box*1.65);
  // Tucked necks and tall legs can produce very different outlines in
  // alternate plumages. Keep standing height consistent across plates.
  if([6,15,17,24,29,64,67,68,75,76,77,78,339,360,361,362,364,403].includes(id))
    axis=clamp(h/.92,box*1.08,box*1.72);
  else if([27,28,155,156,157,158,159,370,371,372,373,402].includes(id))
    axis=Math.max(h/.96,box);
  const mm=Math.round(10*length*width/axis);
  assert(mm>=50&&mm<=2000,'unexpected width '+key);
  return mm;
}
module.exports=async function bake(rows){
  assert.equal(Object.keys(cm).length,rows.length);
  for(const [id,bird] of rows.entries()){
    const length=cm[bird.latin];
    assert(length>=8&&length<=190,'missing body length for '+bird.latin);
    // Keep the old gameplay tuning separate from metres. Changing the
    // silhouette should not randomise perch times or speed up wingbeats.
    if(bird.length)bird.motionScale=bird.length;
    bird.length=length/100;
    bird.plateMm=await plateMm(id,originals[id]||bird,length,id);
    for(const form of bird.forms||[]){
      // Short tail streamers in the juvenile magpie and winter jacana.
      const formCm=({plume463:46,plume431:30})[form.key]??length;
      form.length=formCm/100;
      form.plateMm=await plateMm(form.key,form,formCm,id);
    }
  }
};
