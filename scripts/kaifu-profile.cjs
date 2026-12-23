// Compare the expanded park with the original terrain samples.
// node scripts/kaifu-profile.cjs 3330.png 3331.png > kaifu.csv
// Use the same north/south tiles as dashu-height.cjs. No runtime fetches.
'use strict';
const {PNG}=require('../node_modules/playwright-core/lib/utilsBundle.js');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const files=process.argv.slice(2);
if(files.length!==2)throw Error('Expected 13/6762/3330.png and 13/6762/3331.png');
const pixels=Buffer.concat(files.map(file=>{
  const tile=PNG.sync.read(fs.readFileSync(file));
  if(tile.width!==256||tile.height!==256)throw Error('Unexpected terrain dimensions');
  return tile.data;
}));
function height(i,j){
  const offset=((j+256)*256+i)*4;
  return pixels[offset]*256+pixels[offset+1]+pixels[offset+2]/256-32768;
}
function sample(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const a=(1-u)*height(i,j)+u*height(i+1,j);
  const b=(1-u)*height(i,j+1)+u*height(i+1,j+1);
  return a+(b-a)*v;
}
// OSM way 437580065, projected to pixel centres. The high point in
// dashu-height.cjs is pixel (72,-2) relative to the southern tile.
const lat=31.83587*Math.PI/180,lon=117.17888,world=256*2**13;
const x=(lon/360+.5)*world-6762*256-.5;
const y=(.5-Math.asinh(Math.tan(lat))/(2*Math.PI))*world-3331*256-.5;
const scale=Math.cos(lat)*40075016.686/world;
const length=Math.hypot(72-x,-2-y),dx=(72-x)/length,dy=(-2-y)/length;
const source=['fishing','green','woodland','ridge','kaifuhalls','kaifuforest','kaifu',
  'shushangates','westpark','dashuheight','monkeypark','foothills','dashu','dashuscene','shushan']
  .map(n=>fs.readFileSync(path.join(__dirname,'../web',n+'.js'),'utf8')).join('\n');
const park=vm.runInNewContext(source+';Shushan',{LiveRoom:{self:null},THREE:require('../web/three.js'),atob});
const summit=park.campus(-48,0)[1];
function read(q){
  // The game keeps the hall spacing but stretches the trail past the library.
  const d=q<=326?q-146:180+(q-326)*(length*scale-180)/(summit-326);
  const heights=[-36,-18,0,18,36].map(u=>sample(x+(dx*d+dy*u)/scale,y+(dy*d-dx*u)/scale));
  return {d,mean:heights.reduce((a,b)=>a+b)/heights.length,game:park.ground(...park.axis(0,q))};
}
const road=read(-33);
const stations=new Set([-72,-33,0,28,80,146,202,216,236,266,295,326,summit]);
for(let q=-70;q<1201;q+=10)stations.add(q);
console.log('game_axis_m,terrain_offset_from_tianwang_m,terrain_elevation_m,terrain_rise_m,game_rise_m');
for(const q of [...stations].sort((a,b)=>a-b)){
  const {d,mean,game}=read(q);
  console.log([q,d,mean,mean-road.mean,game-road.game].map(n=>n.toFixed(2)).join(','));
}
