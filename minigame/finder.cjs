// Bake only the transparent, non-interactive rubber surround from the web
// client's CSS and SVG. No game scene, labels, controls or photos are embedded.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),sharp=require('sharp');
(async()=>{
  const b=await chromium.launch({headless:true});
  try{
    const p=await b.newPage({viewport:{width:844,height:390},deviceScaleFactor:2});
    const read=f=>fs.readFileSync(path.join(__dirname,'../web/finder.'+f),'utf8');
    const html=read('js').match(/<svg class="fvHousing"[\s\S]*?<div class="fvScreen">/)[0];
    await p.setContent('<!doctype html><style>'+read('css')+'\n *{box-sizing:border-box} body{margin:0} #camera.aiming[data-finder=evf]{--field-h:100vh;--field-w:100vw;--fv-w:60vw;--fv-h:60vh}</style><div id="camera" class="aiming" data-finder="evf"><div id="finderHud">'+html+'</div></div></div></div>');
    const rect=await p.locator('.fvCup').boundingBox();
    if(Math.abs(rect.width-506.4)>1||Math.abs(rect.height-234)>1)throw Error('finder geometry changed '+JSON.stringify(rect));
    const png=await p.screenshot({omitBackground:true});
    await sharp(png).png({palette:true,colours:220,dither:0,effort:7}).toFile(path.join(__dirname,'src/eyecup.png'));
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
