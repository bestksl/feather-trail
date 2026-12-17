// Runtime texture variants. Originals are the unmodified game WebPs.
const sharp=require('sharp'),path=require('node:path');
(async()=>{
 for(const [name,width,q] of [['camera',1000,78],['flight0',1254,68]]){
   await sharp(path.join(process.argv[2],name+'.webp')).resize(width).webp({quality:q,alphaQuality:85}).toFile('web/assets/'+name+'.webp');
 }
})().catch(e=>{console.error(e);process.exitCode=1});
