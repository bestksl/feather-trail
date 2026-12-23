// Bake one silhouette per species for both resting AF and flying geometry.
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
module.exports=async function outlines(read,assets){
  // Keep builds possible on machines without native image tools. The game
  // falls back to its canvas path if no precomputed outline is available.
  let sharp;
  try{sharp=require('sharp')}catch(e){
    if(e.code!=='MODULE_NOT_FOUND')throw e;
    console.warn('No sharp package. Generating AF masks in the browser.');return {};
  }
  const encode=async img=>pack(await img.ensureAlpha().resize(96,96,{fit:'fill'}).extractChannel('alpha').raw().toBuffer());
  const masks={};
  for(const file of assets){
    if(!/^(?:plume)?\d+\.webp$/.test(file))continue;
    masks[file.slice(0,-5)]=await encode(sharp(read('assets/'+file)));
  }
  return masks;
};
