const sharp=require('sharp');
(async()=>{
 for(const [key,w,q] of [['woods',950,61],['soil',288,62],['trunk',384,67],['moss',288,62],['leaves',384,75]]){
   await sharp('web/assets/'+key+'.webp').resize(w).webp({quality:q}).toFile('web/assets/'+key+'-small.webp');
 }
})().catch(error=>{console.error(error);process.exitCode=1});
