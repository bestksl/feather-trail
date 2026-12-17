const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 try{
 const p=await browser.newPage({viewport:{width:1122,height:1683},deviceScaleFactor:2,offline:true});
 await p.goto(pathToFileURL(path.resolve(process.argv[2]||'art/publicity/poster.html')).href);
 await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:'work/out/poster.png'});
 await p.screenshot({path:'work/out/social.jpg',quality:94,scale:'css'});
 }finally{await browser.close()}
})();
