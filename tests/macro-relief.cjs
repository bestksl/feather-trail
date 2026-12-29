// Reproduce an immediate draw while the off-thread leaf atlas is still
// painting, including the WebGL2 texture upload after the worker returns.
'use strict';
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
async function check(browser,background){
  const p=await browser.newPage({viewport:{width:480,height:270}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error/.test(m.text()))errors.push(m.text().slice(0,150))});
  try{
    await p.evaluate(on=>{
      window.painted=0;
      if(!on){window.Worker=undefined;return}
      const Native=Worker;
      window.Worker=class extends Native{
        constructor(...args){
          super(...args);
          this.addEventListener('message',()=>window.painted++);
        }
      };
    },background);
    for(const name of ['three','microflora'])
      await p.addScriptTag({path:path.join(__dirname,'../web/'+name+'.js')});
    const result=await p.evaluate(async()=>{
      const gl=new THREE.WebGLRenderer(),context=gl.getContext();
      const plant=Microflora.perch('leaf',44,123,()=>-235);
      const texture=plant.children[0].material.map,version=texture.version;
      const probe=()=>{
        gl.initTexture(texture);
        const {width,height}=texture.image;
        return [width,height,context.getError()];
      };
      const first=probe();
      if(typeof Worker!=='undefined'){
        const end=performance.now()+6000;
        while(texture.version===version&&performance.now()<end)
          await new Promise(requestAnimationFrame);
      }
      const next=probe();
      const more=Microflora.perch('pink',80,456,()=>-235).children[0].material.map;
      const pixel=texture.image.getContext('2d').getImageData(0,0,1024,1024).data;
      let dark=0,light=0;
      for(let i=0;i<pixel.length;i+=4){
        if(pixel[i]<120)dark++;
        if(pixel[i]>230)light++;
      }
      gl.dispose();
      return {first,next,painted,shared:texture.image===more.image,dark,light};
    });
    assert.deepEqual(result.first,[1024,1024,0]);
    assert.deepEqual(result.next,result.first);
    assert.equal(result.painted,Number(background));
    assert(result.shared&&result.dark>3000&&result.light>3000,JSON.stringify(result));
    assert.deepEqual(errors,[]);
    console.log('PASS',background?'worker transfer':'main thread fallback','first upload, textured leaves and shared source');
  }finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{await check(b,true);await check(b,false)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
