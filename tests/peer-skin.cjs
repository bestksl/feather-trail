// XY_CAPTURE=work/skins node tests/isolated.cjs tests/peer-skin.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {once}=require('node:events'),{chromium}=require('playwright');
const {createServer}=require('../preview/server.cjs');
const out=process.env.XY_CAPTURE;
if(out)fs.mkdirSync(out,{recursive:true});

async function capture(p,name){
  if(!out)return;
  await p.screenshot({path:path.join(out,name+'.png')});
}
async function preview(p){
  const canvas=p.locator('#skinCanvas');
  await canvas.waitFor({state:'visible'});
  assert.deepEqual(await canvas.evaluate(c=>[c.width,c.height]),[520,500]);
  // Sample the composited canvas even if WebGL has discarded its drawing buffer.
  const png=await canvas.screenshot();
  const colors=await p.evaluate(async data=>{
    const img=new Image();
    img.src='data:image/png;base64,'+data;
    await img.decode();
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.drawImage(img,0,0,120,120);
    const pixels=ctx.getImageData(0,0,120,120).data,shades=new Set();
    for(let i=0;i<pixels.length;i+=4){
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      if(pixels[i+3]>100&&Math.max(r,g,b)-Math.min(r,g,b)>16)
        shades.add(((r>>4)<<8)|((g>>4)<<4)|(b>>4));
    }
    return shades.size;
  },png.toString('base64'));
  assert.ok(colors>15,'Expected a rendered color preview, got '+colors+' shades');
}
const selected=p=>p.locator('[data-skin][aria-pressed="true"]').getAttribute('data-skin');
async function choose(p,id){
  await p.click('[data-skin="'+id+'"]');
  assert.equal(await selected(p),id);
  assert.equal(await p.evaluate(()=>store.get('playerSkin','')),id);
}
async function photo(p,mode,index){
  if(mode==='solo')await p.selectOption('#photoPerson',{index});
  else await p.click('#photoLineup');
  return p.locator('#photoFrame').evaluate(async(img,mode)=>{
    await img.decode();
    if(img.dataset.mode!==mode||!img.src.startsWith('data:image/jpeg'))throw Error('Missing JPEG for '+mode);
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.drawImage(img,0,0,240,150);
    return Array.from(ctx.getImageData(0,0,240,150).data);
  },mode);
}
async function portraits(p,save){
  await p.click('#peerPhoto');
  await p.click('#photoSolo');
  const names=await p.locator('#photoPerson option').allTextContents();
  assert.equal(names.length,4);
  const me=names.findIndex(name=>name.includes('我'));
  const ally=names.findIndex((name,i)=>i!==me&&name.includes('蓝队'));
  assert.ok(me>=0&&ally>=0,'Expected the player and a blue teammate');
  const player=await photo(p,'solo',me);
  if(save)await capture(p,'skin-player');
  const teammate=await photo(p,'solo',ally);
  const lineup=await photo(p,'lineup');
  assert.equal(await p.getAttribute('#photoCount','data-count'),'4');
  if(save)await capture(p,'skin-lineup');
  await p.click('#back');
  await p.waitForSelector('#skinPick');
  return {player,teammate,lineup};
}
function changed(a,b){
  let count=0;
  for(let i=0;i<a.length;i+=4)
    if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>30)count++;
  return count;
}
(async()=>{
  const server=createServer(),browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true}),errors=[];
  try{
    server.listen(0);await once(server,'listening');
    const p=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'});
    p.setDefaultTimeout(16000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('websocket',ws=>errors.push('Unexpected WebSocket '+ws.url()));
    await p.goto('http://127.0.0.1:'+server.address().port+'/?season=summer');
    await p.click('#setupTeam');
    await p.click('#skinPick');
    await p.waitForSelector('[data-skin][aria-pressed="true"]');
    const ids=await p.locator('[data-skin]').evaluateAll(nodes=>nodes.map(b=>b.dataset.skin));
    assert.equal(ids.length,6);
    assert.equal(new Set(ids).size,6);
    ids.forEach(id=>assert.match(id,/^[a-z]+$/i));
    const initial=await selected(p);
    const alternatives=ids.filter(id=>id!==initial);
    for(const id of [alternatives[0],initial,...alternatives.slice(1)])await choose(p,id);
    const saved=alternatives.at(-1);
    await preview(p);
    await p.click('#skinDone');
    await p.waitForSelector('#peerDone');
    // A fresh document must restore the selection without a second confirmation.
    await p.reload();
    await p.click('#setupTeam');await p.click('#skinPick');
    assert.equal(await selected(p),saved);
    await p.click('#skinDone');
    await p.click('[data-squad="2v2"]');await p.click('#peerDone');
    await p.click('#enterSite');
    await p.waitForFunction(()=>ready&&cam.place===4&&PeerDemo.stats().players===3);
    await p.waitForLoadState('networkidle');
    await p.click('#peerBadge');
    // Stay in the paused menus to keep the scene, light and AI roster fixed.
    const before=await portraits(p,false);
    await p.click('#skinPick');
    assert.equal(await selected(p),saved);
    await choose(p,alternatives[0]);
    await preview(p);
    await capture(p,'skin-picker');
    await p.click('#skinDone');
    const after=await portraits(p,true);
    const delta=Object.fromEntries(Object.keys(before).map(k=>[k,changed(before[k],after[k])]));
    assert.ok(delta.player>100&&delta.lineup>20,'Skin missing from photos '+JSON.stringify(delta));
    assert.ok(delta.teammate<10,'Unexpected teammate change '+JSON.stringify(delta));
    assert.deepEqual(errors,[]);
    console.log('PASS six skins, preview, persistence, solo and group photos, unchanged teammate',delta);
  }finally{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(e=>{console.error(e);process.exitCode=1});
