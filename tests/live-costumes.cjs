// node tests/isolated.cjs tests/live-costumes.cjs http://127.0.0.1:60777/
// Only an empty, disposable local room. Use real UI controls and JPEG downloads.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const base='http://127.0.0.1:60777/';
assert.equal(new URL(process.argv[2]).href,base,'Use the private test server on port 60777');
const out=path.resolve(process.env.XY_CAPTURE||path.join(__dirname,'../work/winter-squad'));
const players=[
  {name:'初雪',skin:'polar',body:'canon',optic:'640',white:true,long:true},
  {name:'朝霞',skin:'puffer',body:'nikon',optic:'zoom',white:false,long:true},
  {name:'绣眼',skin:'plush',body:'rx10',optic:'fixed',white:false,long:false}
];
const errors=[];
async function count(p){
  const response=await p.request.get(base+'live/status',{maxRedirects:0});
  assert.equal(response.status(),200);
  const status=await response.json();
  assert.equal(status.capacity,6);
  return status.count;
}
async function client(browser,i){
  const ctx=await browser.newContext({viewport:i?{width:960,height:540}:{width:1600,height:900},
    deviceScaleFactor:1,acceptDownloads:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin===new URL(base).origin||u.protocol==='data:')return r.continue();
    errors.push('Unexpected origin '+u.origin);return r.abort();
  });
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1:60777\/live$)/,ws=>{
    errors.push('Unexpected socket '+ws.url());return ws.close();
  });
  const p=await ctx.newPage();
  p.setDefaultTimeout(30000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',e=>{if(/Shader Error|CONTEXT_LOST|GL_INVALID/.test(e.text()))errors.push(e.text().slice(0,180))});
  assert.equal(await count(p),i,'Room must contain only our test clients');
  await p.goto(base,{waitUntil:'domcontentloaded'});
  const {name,skin}=players[i];
  await p.click('#enterSite');await p.click('[data-play=team]');await p.click('#skinPick');
  const choice=p.locator('[data-skin="'+skin+'"]');
  await choice.click();
  await p.click('[data-wrap="'+(i+1)+'"]');
  assert.equal(await choice.getAttribute('aria-pressed'),'true');
  assert.ok(await p.isHidden('#skinFallback'));
  await p.click('#skinDone');
  await p.click('#setupLive');await p.fill('#liveName',name);await p.click('[data-side="0"]');
  await p.click('#liveJoin');
  await p.waitForFunction(name=>ready&&cam.place===4&&LiveRoom.self?.name===name&&!dialog.open,name);
  assert.equal(await p.evaluate(()=>PeerDemo.skin),skin);
  return p;
}
async function equip(p,player){
  const {name,body,optic,skin,white,long}=player;
  await p.click('#kitBtn');await p.click('[data-body="'+body+'"]');
  await p.click('[data-optic="'+optic+'"]');await p.click('#kitSave');
  await p.waitForFunction(()=>!dialog.open&&$('gear').complete&&$('gear').naturalWidth>0);
  const actual=await p.evaluate(()=>({body:CameraKit.body.id,optic:CameraKit.optic.id,
    skin:PeerDemo.skin,...PeerDemo.equipment()}));
  assert.deepEqual([actual.body,actual.optic,actual.skin,actual.white,actual.long],[body,optic,skin,white,long]);
  assert.ok(Number.isInteger(actual.rig)&&actual.rig>0,'Missing camera profile for '+name);
  const wrap=long?players.findIndex(o=>o.name===name)+1:0;
  assert.equal(actual.wrap||0,wrap);
  return {name,skin,white,long,rig:actual.rig,wrap};
}
async function synchronized(p,expected){
  await p.waitForFunction(expected=>{
    const state=PeerDemo.stats(),others=PeerDemo.poses();
    if(state.simulated||state.room!==1||others.length!==2||LiveRoom.players.length!==3)return false;
    return expected.every(look=>{
      const matches=person=>person.team===0&&Object.keys(look).every(k=>look[k]===(k==='wrap'?person.wrap||0:person[k]));
      return LiveRoom.players.some(matches)&&(look.name===LiveRoom.self.name||others.some(matches));
    });
  },expected);
}
async function lineup(p){
  await p.click('#livePhoto');await p.click('#photoLineup');
  await p.locator('#photoFrame[data-mode=lineup]').evaluate(img=>img.decode());
  assert.equal(await p.getAttribute('#photoCount','data-count'),'3');
  assert.match(await p.innerText('#photoCount'),/蓝队 3/);
}
async function save(p,name){
  const frame=p.locator('#photoFrame');
  const [w,h,src]=await frame.evaluate(async img=>{
    await img.decode();return [img.naturalWidth,img.naturalHeight,img.src];
  });
  assert.ok(w>=2048&&h>=1152,'Expected the full desktop rendering');
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#photoSave')]);
  assert.match(download.suggestedFilename(),/\.jpg$/i);
  const file=path.join(out,name+'.jpg');
  await download.saveAs(file);
  const bytes=fs.readFileSync(file);
  assert.equal(bytes.readUIntBE(0,3),0xffd8ff);
  assert.equal('data:image/jpeg;base64,'+bytes.toString('base64')===src,true,'Saved file differs from preview');
  console.log(name,w+'x'+h,bytes.length+' bytes');
}
// The host stays in the menu, keeping the world and portrait camera fixed.
// The two guests change lenses independently. Their columns should change,
// while the host, on the left, should have the same equipment in both shots.
async function lensChanges(p,before){
  const delta=await p.locator('#photoFrame').evaluate(async(img,before)=>{
    const first=new Image();first.src=before;await first.decode();
    const canvas=document.createElement('canvas'),w=canvas.width=960,h=canvas.height=540;
    const g=canvas.getContext('2d',{willReadFrequently:true});
    function read(source){g.drawImage(source,0,0,w,h);return g.getImageData(0,0,w,h).data}
    const a=read(first),b=read(img),counts=[0,0,0];
    for(let y=150;y<370;y++)for(let x=240;x<720;x++){
      const k=(y*w+x)*4;
      if(Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2])>60)
        counts[Math.floor((x-240)/160)]++;
    }
    return counts;
  },before);
  console.log('Lineup pixels changed per player',delta);
  assert.ok(delta[1]>delta[0]+60&&delta[2]>delta[0]+60,'Both remote camera changes must be visible');
}
module.exports={client,equip,synchronized,players,errors,out,save};
if(process.argv[1]===__filename)(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,
    args:['--disable-background-networking']});
  const pages=[];
  try{
    for(const i of players.keys())pages.push(await client(browser,i));
    const host=pages[0],expected=[await equip(host,players[0])];
    for(const peer of pages.slice(1)){
      await peer.click('#liveBadge');await peer.click('#liveRoster [data-player="1"]');
    }
    await host.waitForFunction(()=>LiveRoom.players.length===3&&PeerDemo.stats().visible===2);
    await host.click('#liveBadge');await lineup(host);
    const before=await host.getAttribute('#photoFrame','src');
    await host.click('#back');
    for(const i of [1,2])expected.push(await equip(pages[i],players[i]));
    assert.equal(new Set(expected.map(p=>p.rig)).size,3);
    await Promise.all(pages.map(p=>synchronized(p,expected)));
    assert.equal(await count(host),3);
    await lineup(host);await lensChanges(host,before);
    await save(host,'winter-squad');
    await host.screenshot({path:path.join(out,'winter-squad-ui.png')});
    await host.click('#photoAction');
    const action=host.locator('#photoFrame[data-mode=action]');
    await action.evaluate(img=>img.decode());
    await save(host,'winter-action');
    assert.notDeepEqual(fs.readFileSync(path.join(out,'winter-squad.jpg')),fs.readFileSync(path.join(out,'winter-action.jpg')));
    await host.click('#photoSolo');
    const options=await host.locator('#photoPerson option').allTextContents();
    assert.equal(options.length,3);
    for(const {name,skin} of players){
      const index=options.findIndex(option=>option.includes(name));
      assert.ok(index>=0);await host.selectOption('#photoPerson',{index});
      await save(host,skin);
    }
    await host.click('#close');
    await host.waitForFunction(()=>!dialog.open&&PeerDemo.stats().visible===2&&$('toast').hidden&&$('observe').hidden);
    await host.screenshot({path:path.join(out,'winter-squad-field.png')});
    for(const p of pages){
      assert.equal(await p.evaluate(()=>photos.length),0,'Portrait must not change bird records');
      await p.click('#liveBadge');await p.click('#liveLeave');
    }
    await host.waitForFunction(async()=>!(await (await fetch('/live/status',{cache:'no-store'})).json()).count);
    assert.deepEqual(errors,[]);
    console.log('PASS three live clients, visible outfits and camera profiles, original JPEGs',expected);
  }catch(error){
    console.error(errors);
    for(const p of pages)console.error(await p.evaluate(()=>({roster:LiveRoom.players,poses:PeerDemo.poses(),stats:PeerDemo.stats()})).catch(()=>null));
    throw error;
  }finally{
    for(const ctx of browser.contexts())await ctx.close().catch(()=>{});
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
