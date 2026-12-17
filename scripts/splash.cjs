// Embed lightweight stand-ins in the HTTP document, so the first paint
// does not have to wait for the large scene textures or game engine.
const fs=require('fs'), sharp=require('sharp');
(async()=>{
 const encode=async(key,width)=>'data:image/webp;base64,'+(await sharp('web/assets/'+key+'.webp')
   .resize(width).webp({quality:53,alphaQuality:60,effort:5}).toBuffer()).toString('base64');
 const bg=await encode('woods-small',448),bird=await encode('flight0',380);
 const html=fs.readFileSync('web/index.html','utf8')
   .replace(/<div id="loadView"[^>]*>/,'<div id="loadView" style="background-image:url('+bg+')">')
   .replace(/<img id="loadBird"[^>]*>/,'<img id="loadBird" alt="" src="'+bird+'">');
 fs.writeFileSync('web/index.html',html);
})().catch(error=>{console.error(error);process.exitCode=1});
