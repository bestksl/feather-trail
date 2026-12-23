// PLAYWRIGHT_BROWSERS_PATH=../browsers /usr/bin/python3 tests/loopback.py tests/peer-optics.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error/i.test(m.text()))errors.push(m.text().slice(0,160))});
    await p.goto(url.href);await p.locator('#enterSite').waitFor();
    const lobby=await p.evaluate(()=>PeerDemo.equipment());
    await p.click('[data-season=summer]');await p.click('#enterSite');await p.click('#startGame');
    await p.waitForFunction(()=>ready&&cam.place===4);
    assert.deepEqual(await p.evaluate(()=>PeerDemo.equipment()),lobby);
    const data=await p.evaluate(()=>{
      const all=Shelf.bodies.flatMap(body=>Shelf.lenses(body).map(optic=>
        ({body:body.id,optic:optic.id,...PeerDemo.equipment({body,optic})})));
      const names=[['canon','640'],['nikon','zoom'],['rx10','fixed'],['p1000','fixed']];
      const selection=names.map(([body,optic])=>all.find(s=>s.body===body&&s.optic===optic));
      const kit=selection.map(PeerBody.optics);
      const poses=selection.map((p,i)=>({...p,live:true,posed:false,pose:i,lift:1,
        x:0,z:0,yaw:0,pitch:0,team:i<2?0:1,skin:['polar','puffer','plush','dune'][i]}));
      const root=new THREE.Group(),group=PeerBody.create(root);
      const mesh=root.getObjectByName('Photographers');
      // Test the actual submitted mesh, including distinct front rim colours.
      function geometry(p,lod){
        const triangles=group.update([{...p,lod}],()=>0);
        const {attributes:{position,color},index,drawRange}=mesh.geometry;
        const {ring}=PeerBody.optics(p);
        const [r,g,b]=new THREE.Color(ring).toArray().map(x=>Math.round(x*255));
        let minZ=Infinity,hasRing=false;
        for(let i=0;i<drawRange.count;i++){
          const vertex=index.getX(i),offset=vertex*3;
          minZ=Math.min(minZ,position.getZ(vertex));
          if(color.array[offset]===r&&color.array[offset+1]===g&&color.array[offset+2]===b)hasRing=true;
        }
        return {triangles,length:-minZ,hasRing};
      }
      const checks=poses.map(p=>[0,1,2].map(lod=>geometry(p,lod)));
      const eight=Array.from({length:8},(_,i)=>({...poses[i%4],wrap:poses[i%4].long?i%3+1:0,pose:i,portrait:true,posed:true}));
      const stress=Wardrobe.skins.map(s=>group.update(eight.map(p=>({...p,skin:s.id})),()=>0));
      const bytes=JSON.stringify({type:'pose',white:true,long:true,rig:256}).length-
        JSON.stringify({type:'pose',white:true,long:true}).length;
      const compatible=PeerBody.optics({white:true,long:true}).L>PeerBody.optics({white:false,long:false}).L;
      const photo=World.portrait(eight.slice(0,4),'group');
      return {all,checks,kit,compatible,stress,bytes,photo};
    });
    assert.ok(data.compatible&&data.bytes<=10&&data.all.length>=180);
    assert.ok(data.all.every(p=>Number.isInteger(p.rig)&&p.rig>=1&&p.rig<=256));
    const [large,medium,short,bridge]=data.kit;
    assert.ok(large.L>medium.L&&medium.L>short.L&&large.R>medium.R&&medium.R>short.R);
    assert.ok(large.barrel!==medium.barrel&&short.barrel===medium.barrel);
    assert.equal(new Set(data.kit.map(g=>g.ring)).size,4);
    assert.equal(new Set(data.kit.map(g=>g.shape)).size,4);
    assert.ok(bridge.L>short.L);
    for(const [far,mid,near] of data.checks){
      assert.ok(far.triangles<mid.triangles&&mid.triangles<near.triangles);
      assert.ok(!far.hasRing&&mid.hasRing&&near.hasRing);
      assert.ok(Number.isFinite(near.length));
    }
    const [a,b,c]=data.checks.map(check=>check[2].length);
    assert.ok(a>b&&b>c);
    assert.ok(data.stress.every(n=>n>0));
    assert.match(data.photo,/^data:image\/jpeg;base64,/);
    if(process.env.XY_CAPTURE){
      fs.mkdirSync(process.env.XY_CAPTURE,{recursive:true});
      fs.writeFileSync(path.join(process.env.XY_CAPTURE,'peer-optics.jpg'),Buffer.from(data.photo.split(',')[1],'base64'));
    }
    assert.deepEqual(errors,[]);
    console.log('Kits',data.all.length,'pose overhead',data.bytes,'B, near/mid/far triangles',data.checks[0].map(c=>c.triangles).reverse());
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
