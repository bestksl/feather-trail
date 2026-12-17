// node scripts/offline.mjs work/backup-offline.html
// node tests/backup-offline.cjs work/backup-offline.html
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const doc=pathToFileURL(path.resolve(process.argv[2])).href;
const errors=[];

async function open(browser,phone){
  const ctx=await browser.newContext({offline:true,acceptDownloads:true,reducedMotion:'reduce',
    viewport:phone?{width:844,height:390}:{width:1366,height:768},isMobile:phone,hasTouch:phone});
  const p=await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror',error=>errors.push(String(error)));
  p.on('request',request=>{
    if(/^https?:/.test(request.url()))errors.push(request.url());
  });
  await p.goto(doc);
  await p.waitForSelector('#homeGuide:enabled');
  return p;
}
async function management(p){
  await p.click('#homeGuide');
  await p.click('#manageSave');
}
async function save(p,id){
  const [download]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
  return fs.readFileSync(await download.path());
}
async function upload(p,buffer){
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#importFile')]);
  await chooser.setFiles({name:'寻羽.json',mimeType:'application/json',buffer});
  await p.waitForSelector('#confirmRestore');
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  try{
    const p=await open(browser,false);
    await p.evaluate(async()=>{
      const canvas=document.createElement('canvas'),time=1700000000000;
      const src=canvas.toDataURL('image/jpeg');
      const place=birds[329].place;
      await db.put({id:String(time),bird:329,time,place,score:95,sharp:40,compose:30,size:25,src,thumb:src,
        body:'sony',optic:'863',mm:800,fstop:'F6.3',speed:'1/1250',iso:400,season:2});
    });
    await p.reload();
    await management(p);
    const light=await save(p,'#guideExport'),full=await save(p,'#fullExport');
    assert.equal(JSON.parse(full).photos.length,1);
    assert.equal(JSON.parse(light).journal[0].bird,329);
    await p.context().close();
    const dest=await open(browser,true);
    await management(dest);
    await upload(dest,full);
    await dest.tap('#cancelRestore');
    assert.equal(await dest.evaluate(()=>anyCount()),0);
    await upload(dest,light);
    await dest.tap('#confirmRestore');
    await dest.waitForSelector('#openRestored');
    assert.deepEqual(await dest.evaluate(()=>[journal[329].score,photos.length]),[95,0]);
    await dest.tap('#openRestored');await dest.tap('#manageSave');
    await upload(dest,full);
    await dest.tap('#confirmRestore');
    await dest.waitForSelector('#openRestored');
    await dest.reload();await dest.waitForSelector('#homeGuide:enabled');
    assert.deepEqual(await dest.evaluate(()=>[journal[329].score,photos.length,photos[0].optic]),[95,1,'863']);
    await dest.tap('#homeGuide');
    await dest.tap('[data-state=lit]');
    await dest.tap('[data-id="329"]');
    const naturalWidth=await dest.locator('.detailImg img').evaluate(async img=>{await img.decode();return img.naturalWidth});
    assert.equal(naturalWidth,300);
    assert.deepEqual(errors,[]);
    console.log('Offline desktop → mobile backup, cancellation, guide-only restore and full restore verified.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error,errors);process.exitCode=1});
