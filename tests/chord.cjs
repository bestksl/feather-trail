const {chromium}=require('playwright'), assert=require('node:assert/strict'),path=require('path')
;(async()=>{
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true})
try{
const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"}),err=[];
p.on('pageerror',e=>err.push(e.message));p.on('console',m=>{if(m.type()==='error')err.push(m.text())});
p.setDefaultTimeout(6600)
let c=p.mouse,r={button:'right'},l={button:'left'}
const url=new URL(process.argv[2]||require('node:url').pathToFileURL(path.join(__dirname,'../旷野之翼.html')));
url.searchParams.set('map','woods');
await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000})
await p.locator('#loading').waitFor({state:'hidden',timeout:45000})
await p.waitForTimeout(400)
await p.keyboard.press('m');await p.click('[data-scene="0"]');await p.click('#enterSite');await p.click('#startGame');await p.locator('#loading').waitFor({state:'hidden'})
const id=await p.evaluate(()=>group.find(b=>b.visible&&b.z>0&&Math.abs(b.x)<1).id);
const gaze=async()=>p.evaluate(id=>{const b=group.find(b=>b.id===id),e=b.eye;return {x:b.left+e[0]*b.sw,y:b.sy+e[1]*b.sh,cx:b.cx,cy:b.cy}},id)
const b=await gaze()
await c.move(b.cx,b.cy);await c.down(r);await p.waitForSelector('#focusState.locked');await c.down(l);await c.up(l);
await p.waitForFunction(()=>photos.length===1)
const s=await p.evaluate(()=>photos[0].score)
await c.move(b.cx+345,b.cy+75,{steps:6});await p.waitForTimeout(200)
assert.equal(await p.evaluate(()=>lock),null);assert.equal(await p.evaluate(()=>hold?.type),'right')
await p.waitForTimeout(260)
// Manual shooting outside bird focus saves a landscape, even in a right-button chord.
await c.down(l);await c.up(l);await p.waitForFunction(()=>!shooting&&photos.length===2)
assert.deepEqual(await p.evaluate(()=>[photos[0].bird,photos[0].trigger,hold?.type]),[null,'manual','right'])
await c.move(b.cx,b.cy,{steps:8});await p.waitForSelector('#focusState.locked')
await c.up(r)
await p.waitForTimeout(370)
const eye=await gaze()
await c.move(eye.x,eye.y);await c.down(r)
await p.waitForSelector('#focusState.locked');await p.waitForTimeout(120)
await c.down(l);await c.up(l);await p.waitForFunction(()=>photos.length===3);
await p.waitForTimeout(480)
await c.down(l);await c.up(l);await c.up(r)
await p.waitForFunction(()=>photos.length===4&&!travel)
const [n,score,camState]=await p.evaluate(()=>[photos.length,photos[0].score,!!hold||lock!=null])
console.log('body',s,'eye',score,'photos',n,'aiming',camState)
assert.equal(camState,false);assert.ok(score>s);assert.equal(n,4)
await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>photos.length===4)
assert.deepEqual(err,[])
console.log('Button chord, landscape, eye focus bonus, repeat capture, release and reload all passed.')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
