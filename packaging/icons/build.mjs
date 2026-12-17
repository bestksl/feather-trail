// Render the in-game mark for desktop launchers and Android. Run with Node + sharp.
import sharp from 'sharp';
import {readFileSync,writeFileSync} from 'node:fs';

const html=readFileSync(new URL('../../web/index.html',import.meta.url),'utf8');
const paths=html.match(/<svg viewBox="0 0 52 41"[^>]*>(.*?)<\/svg>/)[1];
const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 64 64">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="0.7" y2="1">
    <stop stop-color="#2e5542"/><stop offset="1" stop-color="#0c211c"/>
  </linearGradient></defs>
  <rect x="1" y="1" width="62" height="62" rx="14" fill="url(#bg)"/>
  <g transform="translate(8.5,14) scale(.9)">${paths}</g>
</svg>`);
const make=size=>sharp(svg).resize(size).png().toBuffer();
const save=(name,bytes)=>writeFileSync(new URL(name,import.meta.url),bytes);
save('icon.png',await make(1024));

// ICO directory followed by the PNG representation for each size.
const sizes=[16,24,32,48,64,128,256];
const header=Buffer.alloc(6+16*sizes.length);
header.writeUInt16LE(1,2);
header.writeUInt16LE(sizes.length,4);
const frames=[header];
let position=header.length;
for(const [i,size] of sizes.entries()){
  const png=await make(size),offset=6+i*16;
  header[offset]=header[offset+1]=size%256;
  header.writeUInt16LE(1,offset+4);
  header.writeUInt16LE(32,offset+6);
  header.writeUInt32LE(png.length,offset+8);
  header.writeUInt32LE(position,offset+12);
  frames.push(png);
  position+=png.length;
}
save('icon.ico',Buffer.concat(frames));

// Apple ICNS stores PNG frames in tagged blocks. Leave room around the Dock icon.
function chunk(type,data){
  const prefix=Buffer.alloc(8);
  prefix.write(type);
  prefix.writeUInt32BE(data.length+8,4);
  return Buffer.concat([prefix,data]);
}
const mac=[];
for(const [type,size] of Object.entries({icp4:16,icp5:32,icp6:64,ic07:128,ic08:256,ic09:512,ic10:1024})){
  const pad=Math.round(size*.08);
  const frame=await sharp(svg).resize(size-2*pad).extend({
    top:pad,bottom:pad,left:pad,right:pad,background:'#00000000'
  }).png().toBuffer();
  mac.push(chunk(type,frame));
}
save('icon.icns',chunk('icns',Buffer.concat(mac)));
