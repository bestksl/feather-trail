// Encode original menu art, foliage and distant lake. No remote assets at run time.
const sharp=require('sharp');
(async()=>{
 for(const [key,width,q] of [['bough',640,80],['blossom',640,80],['mountsky',2048,83],['shushan',1672,86],['night',1672,84],['coolridge',1672,83]]){
   const {size}=await sharp('art/'+key+'.png').resize({width,withoutEnlargement:true}).webp({quality:q,alphaQuality:76}).toFile('web/assets/'+key+'.webp');
   console.log(key,size)
 }
})();
