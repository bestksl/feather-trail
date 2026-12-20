// Run on the built file or with python3 tests/loopback.py tests/seasons.cjs.
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')).href;
assert.match(url,/^(file:\/\/|http:\/\/127\.0\.0\.1:)/);
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try {
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[],requests=[];
  const shot=async id=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,id+'.jpg'),quality:94})};
  p.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text().slice(0,480))}});
  p.on('pageerror',err=>{errors.push(err.message);console.error(err)});
  p.on('request',r=>requests.push(new URL(r.url()).pathname));
  p.setDefaultTimeout(9500);await p.goto(url);await p.locator('#atlas').waitFor();
  assert.equal(await p.locator('#seasons button[aria-pressed=true]').getAttribute('data-season'),'random');
  assert.ok(!requests.some(n=>/grove.*gs|bough.webp|flight6.webp/.test(n)));
  await p.waitForSelector('#enterSite:enabled',{timeout:120000});
  await shot('seasons');
  for(const [index,key] of ['spring','summer','autumn','winter'].entries()){
    if(index)await p.click('#place');
    await p.click('[data-season="'+key+'"]');await p.click('#enterSite');await p.click('#startGame');
    // Secondary visitors may share a species with a resident. Count the primary keys.
    await p.waitForFunction(i=>ready&&cam.place===4&&cam.season===i&&group.filter(b=>b.id<30&&!b.guest&&b.key===b.id).length===(i<2?9:8),index);
    const data=await p.evaluate(()=>{
      const quality=$('scene').getContext('webgl2');
      return [quality.getError(),Shushan.stations.every(({x,z})=>World.clear(x,z)),...new Set(group.filter(b=>b.id<30&&!b.guest&&b.key===b.id).map(b=>b.id))];
    });
    assert.deepEqual(data.slice(0,2),[0,true]);assert.equal(data.length,index<2?11:10);
    const ids=data.slice(2);
    assert.equal(ids.includes(18),index<2);assert.equal(ids.includes(21),index<2);
    assert.equal(ids.includes(20),index>=2);
    await shot(key);
    await p.click('#place');await p.click('#moonlight');await p.click('#enterSite');await p.click('#startGame');
    await p.waitForFunction(i=>ready&&cam.place===5&&cam.season===i&&group.filter(b=>b.id<30&&!b.guest&&b.key===b.id).length===3,index);
    await shot(key+'-night');
    await p.click('#place');await p.click('#sunrise');await p.click('#enterSite');await p.click('#startGame');
    await p.waitForFunction(i=>ready&&cam.place===4&&cam.season===i,index);
    console.log(key,'day/night round trip passed');
  }
  await p.click('#place');await p.click('[data-season=random]');await p.click('#enterSite');await p.click('#startGame');
  await p.waitForFunction(()=>ready&&cam.season!==3);
  const before=await p.evaluate(()=>cam.season);
  await p.click('#place');await p.click('[data-season=winter]');await p.click('#returnSite');
  assert.equal(await p.evaluate(()=>cam.season),before);
  for(const [id,season] of [[20,3],[18,1],[20,3],[21,1]]){
    await p.click('#book');await p.fill('#findBird',String(id+1));await p.click('[data-id="'+id+'"]');await p.click('#follow');
    await p.waitForFunction(({id,season})=>ready&&target===id&&Wildlife.ids().includes(id)&&
      (id===20?cam.season>=2:cam.season<2),{id,season});
  }
  assert.deepEqual(errors,[]);
  await p.goto('about:blank');await p.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
