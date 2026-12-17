// Generate hit-test data for resident birds and flight atlases, not photos.
// The byte stream alternates clear and solid pixels (alpha > 135).
'use strict';
function pack(alpha){
  let solid=false,count=0;
  const runs=[];
  for(const a of alpha){
    if((a>135)!==solid){runs.push(count);count=0;solid=!solid}
    if(count===255){runs.push(255,0);count=0}
    count++;
  }
  runs.push(count);
  return Buffer.from(runs).toString('base64');
}
module.exports=async function outlines(read){
  // Keep builds possible on machines without native image tools. The game
  // falls back to its canvas path if no precomputed outline is available.
  let sharp;
  try{sharp=require('sharp')}catch(e){
    if(e.code!=='MODULE_NOT_FOUND')throw e;
    console.warn('No sharp package. Generating AF masks in the browser.');return {};
  }
  const frames=JSON.parse(read('world.js').toString().match(/const frames=(\[[\s\S]*?\]);/)[1]);
  const encode=async img=>pack(await img.ensureAlpha().resize(96,96,{fit:'fill'}).extractChannel('alpha').raw().toBuffer());
  const masks={};
  for(let i=0;i<30;i++)masks[i]=[await encode(sharp(read('assets/'+i+'.webp')))];
  for(let i=0;i<frames.length;i+=3){
    const key='flight'+(i/3),atlas=sharp(read('assets/'+key+'.webp'));
    masks[key]=[];
    for(const [left,top,width,height] of frames.slice(i,i+3).flat()){
      masks[key].push(await encode(atlas.clone().extract({left,top,width,height})));
    }
  }
  return masks;
};
