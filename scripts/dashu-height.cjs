// Run from the repo root with the two original Terrarium PNGs in north-to-south order.
// node scripts/dashu-height.cjs 3330.png 3331.png
// No download or additional terrain dependency is needed for a normal build.
const fs=require('node:fs');
const {PNG}=require('../node_modules/playwright-core/lib/utilsBundle.js');
const tiles=process.argv.slice(2);
if(tiles.length!==2)throw Error('Expected 13/6762/3330.png and 13/6762/3331.png');
const data=Buffer.concat(tiles.map(filename=>{
  const tile=PNG.sync.read(fs.readFileSync(filename));
  if(tile.width!==256||tile.height!==256)throw Error('Unexpected terrain dimensions');
  return tile.data;
}));
const h=(x,z)=>data[(x+(z+256)*256)*4]*256+data[(x+(z+256)*256)*4+1]-32768;
// World origin aligned to highest sample (72,-2). Slight horizontal exaggeration for the steep eastern face.
let g=[]
for(let i=0;i<=50;i++){
 let row=[]
 for(let j=0;j<=60;j++){
  const x=j*40-1280,z=i*40-1000;
  let a=0,n=0;
  for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){
    const w=Math.exp(-(dx*dx+dz*dz)/10)
    a+=w*h(Math.max(0,72+Math.round((x+48)/18)+dx),-2+Math.round(z/17)+dz);n+=w
  }
  let y=14+Math.max(0,a/n-49)*.86;
  const pad=(d,r,s,t)=>{let f=Math.min(1,Math.max(0,(d-r)/s));y=t+(y-t)*f*f*(3-2*f)}
  pad(x+890,0,230,16);pad(750-x,0,260,14);pad(900-Math.abs(z),0,180,16)
  pad(Math.hypot(x+48,z),45,135,202);
  pad(Math.hypot(x-145,z+832),45,120,16);
  pad(Math.hypot(x+205,z-830),45,110,16);
  pad(Math.hypot(x-370,z-690),135,165,20);
  pad(Math.hypot(x+395,z-710),125,200,16);
  row.push(y)
 }
 g.push(row)
}
for(let k=0;k<36;k++)for(let i=0;i<=50;i++)for(let j=0;j<=60;j++){
 for(const [u,v] of [[1,0],[0,1],[1,1],[-1,1]]){
  if(g[i+u]?.[j+v]===undefined)continue;
  const d=g[i+u][j+v]-g[i][j],t=Math.sign(d)*Math.max(0,Math.abs(d)-14.1*Math.hypot(u,v))*.5;
  g[i][j]+=t;g[i+u][j+v]-=t
 }
}
fs.writeFileSync('web/dashuheight.js','// Tilezen Terrain Tiles, Terrarium z13, x6762, y3330–3331. Adapted 40 m game grid. See SOURCES.md.\nconst DashuHeight=[\n'+g.map(a=>JSON.stringify(a.map(Math.round))).join(',\n')+'\n];\n')
