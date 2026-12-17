// Standalone high-resolution replacements for resting birds 18 and 19.
// Run after scripts/specimens30.cjs if the historical atlas is rebuilt.
// Source PNGs were made via the built-in imagegen tool. Prompts are retained
// here with the source pixel anchors so the assets can be independently audited.
/* 18
Edit the reference bird image into the cutout of an exceptionally lifelike wild adult Fairy Pitta, Pitta nympha (仙八色鸫). The attached drawing is a strict guide ONLY to posture, proportions and pose. Replace all illustrated surfaces with literal natural wildlife photography. A single bird in true RIGHT-FACING side profile, wings closed naturally, fully visible from short tail on the left through dark bill on the right. Maintain the compact upright silhouette with medium-long bare pale pinkish scaled legs and two complete correctly formed feet, slender separately articulated toes in natural weight-bearing contact with the same invisible near-horizontal perch, one hind toe on each foot. Preserve the high head, darting alert gaze, and eye near 69% of bird width, 10% of bird height. Keep whole claws and tips of all toes.
Authentic East Asian Fairy Pitta. Warm chestnut-brown crown with hint of dark median stripe, buff cream eyebrow extending back, broad velvet black mask through the eye, lustrous dark brown eye with one small natural reflected window of canopy light, sturdy black closed bill, cream throat, subtle warm buff breast, deep green mantle, naturally iridescent turquoise-blue patch tapering over the folded green wing, red confined to lower belly and vent. True fine layers of irregular overlapping contour feathers, delicate barbs and wisps, a few stray filaments, quiet feather lift, subtle duller wear along primaries, no repeated feather pattern. Like the tack-sharp in-focus subject from a high-end 600mm f/5.6 wildlife photograph at bird eye height under soft filtered daylight, diffuse highlight on crown from upper left, soft shadows under wing and throat, fine texture without artificial contrast. No painted edges, no illustration, no 3D render or plastic, no cartoon, no white halo, no sticker outline. Entire isolated bird in portrait frame, fills image with about 4% clear safety margin on all sides. Genuine transparent alpha for game compositing, absolutely nothing else. No perch, no branch, no ground, no visible surface or cast shadow, no scenery or bokeh, no text or frame. Preserve natural fine semi-transparent feather edges.

19
Edit the attached illustrated bird into a cutout of a real, living adult Silver-throated Bushtit (Aegithalos glaucogularis, 银喉长尾山雀) of eastern China. Use the input only as the fixed guide for its right-facing side pose, scale, length of tail, and anchor placement. Replace every illustrated surface with fine photoreal wild bird detail. One tiny round-bodied bird with wings naturally folded, tail extending diagonally down-left very long and straight, full tail tip included. Keep eye near 87% of bird width and 15% of bird height, two small dark feet meeting a common invisible horizontal perch around 74% of bird width and 72% of bird height. Two anatomically accurate legs with their natural overlap, fine scaly toes closed as though gripping a twig, one hind toe each. All toes intact. No visible branch.
Correct species markings: a tiny closed black bill, small live dark eye with a subtle natural catchlight, soft ivory crown stripe enclosed by strong black lateral crown stripes arching above eye into black nape, pale cheeks with soft silver-grey throat, subtle buff-and-rose wash along flanks and scapulars, black folded wings with distinct fine white-edged inner flight feathers, slender graduated black tail with clean white outer edges. True naturally fluffed fine contour feathers and wispy down, slight irregularity to feathers, compact rounded breast. High-end 600mm telephoto nature photograph in diffuse outdoor canopy light coming softly from upper left. Warm natural midtones, subdued realistic plumage, crisp focus on eye and feather layers, softly modelled shaded belly. Avoid any stylization, hand-painted texture, harsh clarity, uniformly repetitive feathers, cartoon or plastic. Cut out the entire bird at high resolution, roughly square, with only about 4% clear margin around it, true transparent background retaining delicate translucent feather edges. Nothing else. No second bird, no foliage, no surface, no contact shadow, no branch or rock, no scenic background, no text, no graphic outline, no white halo.
*/
const sharp=require('sharp');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const path=require('node:path');
process.chdir(path.join(__dirname,'..'));

// Eye centre and contact patch between the toes, in unscaled source pixels.
// Supply transparent room on the bill side for texture filtering at the edge.
const sources=[
  {id:18,w:1123,h:1400,eye:[790,152],foot:[531,1348],right:18},
  {id:19,w:1339,h:1174,eye:[1184,189],foot:[1006,848],right:0}
];
async function prepare({id,w,h,eye,foot,right}){
  const image=sharp('art/hero-'+id+'.png');
  const meta=await image.metadata();
  assert(meta.hasAlpha&&meta.width===w&&meta.height===h,'Recheck source and anchors '+id);
  const data=await image.raw().toBuffer();
  // Drop isolated nearly invisible matte noise before alpha-weighted scaling.
  // Preserve the fractional coverage of all actual feather filaments.
  for(let i=3;i<data.length;i+=4)if(data[i]<16)data[i]=0;
  const raw={width:w,height:h,channels:4};
  const padded=right?await sharp(data,{raw}).extend({
    right,background:{r:0,g:0,b:0,alpha:0}
  }).raw().toBuffer():data;
  const bytes=await sharp(padded,{raw:{...raw,width:w+right}})
    .resize({width:1350,height:1350,fit:'inside',withoutEnlargement:true})
    .webp({quality:91,alphaQuality:96,effort:6,smartSubsample:true}).toBuffer();
  const result=await sharp(bytes).raw().toBuffer({resolveWithObject:true});
  const {width,height,channels}=result.info;
  assert(width>=1100&&Math.max(width,height)<=1350&&channels===4);
  const alpha=(x,y)=>result.data[4*(width*y+x)+3];
  for(let x=0;x<width;x++)assert(!alpha(x,0)&&!alpha(x,height-1));
  for(let y=0;y<height;y++)assert(!alpha(0,y)&&!alpha(width-1,y));
  function normalized([x,y]){
    const u=x/(w+right),v=y/h;
    assert(alpha(Math.round(u*width),Math.round(v*height))>=220,'Transparent anchor '+id);
    return [+u.toFixed(4),+v.toFixed(4)];
  }
  const coords={eye:normalized(eye),foot:normalized(foot)};
  console.log(id,width,height,bytes.length,coords);
  return {id,bytes,coords};
}
async function main(){
  const built=await Promise.all(sources.map(prepare));
  const result={};
  for(const {id,bytes,coords} of built){
    result[id]=coords;
    await fs.writeFile('web/assets/'+id+'.webp',bytes);
  }
  await fs.writeFile('art/hero-birds.json',JSON.stringify(result,null,2)+'\n');
}
main().catch(err=>{console.error(err);process.exitCode=1});
